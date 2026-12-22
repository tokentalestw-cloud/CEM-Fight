import {features} from '../astra/likeness.mjs';
import {loadResearcher} from '../astra/blender.mjs';
import {slotTint} from '../astra/visibility.mjs';
import {forwardInput} from '../astra/forward.mjs';
import {World} from "../astra/world.mjs";
import {depthPreview,preloadCanopy,canopyPass,castPose} from "./depth.mjs";
import {preloadHarmonyMotion} from "./visual-motion41.mjs";
import {StageRim} from "./stage-rim.mjs";
import {setSceneMaterial,sceneArt,projectileBehindActor,sceneDepthOpacity} from "./scene-art.mjs";
import {drawFabFloor,drawFabMeetingWorld,drawFabHud} from "./fab-boss-art.mjs";
import {drawSquadCard,drawPlayerHUD,drawEnemyHUD,drawBossHUD} from "./hud-renderer.mjs";
import {stageHarmony,drawHarmonyBackdrop,legacyBackdropGrade,drawHarmonyCanopy} from "./visual-harmony.mjs";
import {usesFinalArt,finalCast,finalMark} from "./r07-r09-production-art.mjs";
import {preloadR06Art,r06CastCue} from "./r06-production-art.mjs";
import {preloadR02Art,r02Charge,r02Floor,r02Wall} from "./r02-production-art.mjs";
import {preloadR01Art,r01DashTrail} from "./r01-production-art.mjs";
import {awaitingR03Blade,preloadR03Art} from "./r03-production-art.mjs";
import {preloadR04Art,r04Wall} from "./r04-production-art.mjs";
import {preloadR05Art,emitR05Decoy} from "./r05-production-art.mjs";
import {skillMotion,skillPolish} from "./skill-motion.mjs";
import {drawPilotCast,drawPilotTelegraph} from "./skill-pilot-art.mjs";
import {drawPlantDecoy,drawSkillBind} from "./slice-art.mjs";
import {EncounterPresentation} from "./encounter-presentation.mjs";
import {StageAtmosphere, drawBossEntrance} from "./environment.mjs";
import {preloadCinematic} from "./cinematic.mjs";
import {observeControlVisibility} from "./control-visibility.mjs";
// Combat Engine 3.0 — Interpolated WebGL/Canvas2D Renderer, Per-Researcher Audio & Debug Overlay
import {StageLight,sampleActorLight} from "./stage-light.mjs";
import {AnimationController} from "./animator.mjs";
import {SpriteBatch} from "./gpu-sprites.mjs";
import {profiles} from "./moves.mjs";
import {hitbox, hurtbox, pushbox, projectileHitbox, phase, bounds, ultimateProtection} from "./engine.mjs";
import {EffectManager, CHAR_VFX_THEMES} from "./vfx.mjs";
import {CH2_ASSET_MANIFEST, CH2_ENEMIES, CH2_BOSS_ZEPHYR_X, CH2_STAGE_MAP, isChapter2Stage, Chapter2AssetManager} from "./chapter2-data.mjs";
import {drawChapter2StageBack, drawChapter2StageForeground, drawChapter2Telegraphs, drawChapter2EnemyVisual} from "./chapter2-stage.mjs";

export {AnimationController, EffectManager};

function sprite(url) {
  if (typeof Image === "undefined") {
    return {src: url, complete: true, naturalWidth: 1280, naturalHeight: 720, decode: () => Promise.resolve()};
  }
  const image = new Image();
  image.decoding = "async";
  image.src = "/duel/art/" + url;
  return image;
}

export {AudioManager} from "./audio.mjs";

function drawBevelBar(ctx, x, y, value, color, width, height = 8) {
  const bevel = (size) => {
    if (size <= 0) return;
    ctx.beginPath();
    ctx.moveTo(x + 6, y);
    ctx.lineTo(x + size + 6, y);
    ctx.lineTo(x + size, y + height);
    ctx.lineTo(x, y + height);
    ctx.closePath();
    ctx.fill();
  };
  ctx.fillStyle = "#0d1d30";
  bevel(width);
  ctx.fillStyle = color;
  bevel((Math.max(0, Math.min(100, value)) * width) / 100);
}

function drawDebugVolume(ctx, box, color) {
  if (!box) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  const w = box[1] - box[0];
  const h = box[5] - box[4];
  ctx.strokeRect(box[0], box[2] - box[5], w, h);
  ctx.globalAlpha = 0.55;
  ctx.strokeRect(box[0], box[3] - box[5], w, h);
  ctx.globalAlpha = 1;
}

const mapAliases = {rift:"lawn",corridor:"materials",reactor:"delta"};
const mapKeys = new Set(["lawn","cafeteria","library","plum","materials","delta"]);
const hitFlashStates = new Set(["HitLight", "HitHeavy", "Launch", "AirHit", "GuardBreak"]);

export class CameraController {
  constructor(canvas) {
    this.canvas = canvas;
    this.updateControlVisibility=observeControlVisibility(canvas,depthPreview);
    this.ctx = canvas.getContext("2d");
    this.maps = {};
    this.portraits = {};
    this.quality = 2;
    this.hitFlashEnabled = !globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    this.viewport = {width: canvas.clientWidth || 960, height: canvas.clientHeight || 500};
    this.damageBars = new Map();
    this.stageLight = new StageLight();
    this.environment = new StageAtmosphere();
    this.encounter = new EncounterPresentation();
    this.x = 480;
    this.y = 297;
    this.zoom = 1;
    this.characterHeight = 0.30;

    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(([entry]) => {
        if (entry.contentRect.width > 0 && entry.contentRect.height > 0) {
          this.viewport = entry.contentRect;
          this.resize();
        }
      }).observe(canvas);
    }

    this.animations = {};
    this.gpuCanvas = document.createElement("canvas");
    this.overlay = document.createElement("canvas");
    this.gpuCanvas.className = "world-layer";
    this.overlay.className = "world-layer";
    for (const layer of [this.gpuCanvas, this.overlay]) layer.setAttribute("aria-hidden", "true");
    canvas.after(this.gpuCanvas, this.overlay);

    const params=new URLSearchParams(location.search);
    this.stagePresentation=params.get("stagePresentation")!=="off";
    this.harmony41=params.get("visualHarmony")==="41" || depthPreview;
    // Public solo routes get the finished Chapter 2 treatment. Preserve a QA rollback.
    this.visualHarmony=params.get("visualHarmony");
    const renderer=params.get("renderer");
    if(params.get("staticBackground")==="1"){
      this.staticBackground=document.createElement("canvas");
    }
    if(depthPreview&&!this.visualHarmony&&!renderer&&!params.has('cosmetics')&&params.get('view')!=='2d'){
      try{this.astra=new World(this.gpuCanvas);}
      catch(error){console.warn("WebGL 2 unavailable, restoring classic view",error);}
    }
    this.gpu = this.astra || renderer === "canvas2d" ? null : new SpriteBatch(this.gpuCanvas, {force: renderer === "webgl"});
    this.resolutionScale = 1;
    this.frameBudget = 0;
    this.samples = 0;
    this.goodWindows = 0;
    this.foreground = this.overlay.getContext("2d");

    // Reusable zero-GC render scratch arrays & frame-time ring buffer
    this._renderOrder = [];
    this._commands = [];
    this._details = [];
    this._tips = new Map();
    this._frameTimes = new Float32Array(60);
    this._ftIndex = 0;
    this._ftSum = 0;
    this._ftScratch = new Float32Array(this._frameTimes.length);
    this._ftCount = 0;
    this.fps = 60;
    this.frameTimeMs = 16.7;
    this.p95FrameMs = 16.7;
  }

  resize() {
    if (this.canvas.clientWidth > 0 && this.canvas.clientHeight > 0) {
      this.viewport = {width: this.canvas.clientWidth, height: this.canvas.clientHeight};
    }
    const {width, height} = this.viewport;
    if (!width || !height) return;
    const density = Math.min(
      devicePixelRatio || 1,
      this.quality,
      Math.sqrt((this.quality>2 ? 3_000_000 : 2_600_000) / Math.max(1,width*height))
    ) * (this.astra?1:this.resolutionScale);
    const pixelWidth = Math.max(1, Math.round(width * density));
    const pixelHeight = Math.max(1, Math.round(height * density));
    if (pixelWidth === this.canvas.width && pixelHeight === this.canvas.height && this.overlay.width === pixelWidth) return;
    this.canvas.width = pixelWidth;
    this.canvas.height = pixelHeight;
    for (const layer of [this.gpuCanvas, this.overlay]) {
      if(this.astra&&layer===this.gpuCanvas)continue;
      layer.width = pixelWidth;
      layer.height = pixelHeight;
    }
  }

  animation(id, enemyArt = null) {
    const key = enemyArt ? `${id}:${enemyArt}` : id;
    return (this.animations[key] ??= new AnimationController(id, enemyArt, this.harmony41));
  }

  fighterAnimation(fighter, portrait=false) {
    const asset=fighter.enemyArt ?? (fighter.id==="hy" && (portrait || fighter.state==="Idle") ? "@hy" : null);
    const path = this.harmony?.enemies[asset];
    if (path) {
      const painted = this.animation(fighter.id, path);
      if (painted.enemyImage.complete && painted.enemyImage.naturalWidth) return painted;
    }
    return this.animation(fighter.id, fighter.enemyArt);
  }

  prepare(players) {
    if(this.astra)return [];
    for(const fighter of players)preloadCinematic(fighter.id);
    const keys = players.map(p => (p.enemyArt ? `${p.id}:${p.enemyArt}` : p.id)).sort().join(",");
    if (keys !== this.lineup) {
      this.gpu?.clearAtlas();
      this.lineup = keys;
      const animKeys = Object.keys(this.animations);
      if (animKeys.length > 18) {
        const keep = new Set(players.map(p => (p.enemyArt ? `${p.id}:${p.enemyArt}` : p.id)));
        for(const fighter of players){const path=this.harmony?.enemies[fighter.enemyArt];if(path)keep.add(`${fighter.id}:${path}`);}
        for (const k of animKeys) {
          if (!keep.has(k)) delete this.animations[k];
        }
      }
    }
    return players.map(f => this.animation(f.id, f.enemyArt).atlasImage);
  }

  background(stage) {
    if(/^ch4_stage0[1-6]$/.test(stage))return this.maps[stage]??=sprite('arenas/'+stage+'.webp');
    if(/^ch3_stage0[1-6]$/.test(stage))return this.maps[stage]??=sprite('miaoli/'+stage+'.webp');
    if (isChapter2Stage(stage)) {
      this.ch2Assets ??= new Chapter2AssetManager();
      const rel = CH2_ASSET_MANIFEST.backgrounds[stage]?.main;
      return rel ? this.ch2Assets.loadImage(rel) : null;
    }
    const requested = mapAliases[stage] ?? stage;
    const map = mapKeys.has(requested) ? requested : "lawn";
    return (this.maps[map] ??= sprite(`nthu-${map}.jpg`));
  }

  sceneMaterial(stage) {
    return stageHarmony(stage, this.harmony41 || this.visualHarmony === "1" || (this.visualHarmony !== "0" && isChapter2Stage(stage)),this.harmony41);
  }

  preloadLineup(players, stage) {
    if(this.astra){
      this.astra.reset();
      const loads=[];
      for(const f of players){
        if(f.enemyArt||!Object.hasOwn(features,f.id))continue;
        loads.push(this.astra.specials.load(f.id));
        if(!this.astra.live.cast.classic)loads.push(loadResearcher(f.id));
        const portrait=this.portraits[f.id]??=sprite(f.id+'_portrait.png');
        loads.push(portrait.decode());
      }
      return Promise.allSettled(loads);
    }
    const harmonyMotion = this.harmony41 ? preloadHarmonyMotion() : null;
    if(players.some(f=>f.id==="xuan"))preloadR05Art();
    if(players.some(f=>f.id==="qi"))preloadR04Art();
    if(players.some(f=>f.id==="xiang"))preloadR03Art();
    if(players.some(f=>f.id==="fu"))preloadR01Art();
    if(players.some(f=>f.id==="sheng"))preloadR02Art();
    if(players.some(f=>f.id==="chi"))preloadR06Art();
    const finalCaster=players.find(f=>f.id==="min"||f.id==="wei"||f.id==="yun");
    if(finalCaster)usesFinalArt(finalCaster.id);
    this.prepare(players);
    const lineup = players.map(f => this.animation(f.id, f.enemyArt).preload());
    if(depthPreview && stage==="lawn")lineup.push(preloadCanopy());
    if (harmonyMotion) lineup.push(harmonyMotion);
    const harmony = this.sceneMaterial(stage);
    if (stage) lineup.push(this.background(stage).decode().catch(()=>{}));
    if (harmony?.backdrop) {
      lineup.push((this.maps[harmony.backdrop] ??= sprite(harmony.backdrop)).decode().catch(()=>{}));
    }
    if (harmony?.foreground) {
      lineup.push((this.maps[harmony.foreground] ??= sprite(harmony.foreground)).decode().catch(()=>{}));
    }
    const queued = new Set();
    const preloadEnemy = (id, path) => {
      if (!path || queued.has(id + ":" + path)) return;
      queued.add(id + ":" + path);
      const animation = this.animation(id, path);
      if (this.harmony41) {lineup.push(animation.preload()); return;}
      const image = animation.enemyImage;
      if (image?.decode) lineup.push(image.decode().catch(() => {}));
    };
    for (const fighter of players) {
      preloadEnemy(fighter.id, harmony?.enemies[fighter.enemyArt ?? (fighter.id==="hy"?"@hy":null)]);
    }
    // Decode later-wave sprites before the fight, not on the first frame of their entrance.
    const chapter = isChapter2Stage(stage) ? CH2_STAGE_MAP[stage] : null;
    for (const wave of chapter?.waves ?? []) for (const [id] of wave.enemies) {
      const art = CH2_ENEMIES[id]?.assetRef;
      if (!art) continue;
      const source = art + ".webp";
      preloadEnemy(id, harmony?.enemies[source] ?? source);
    }
    return Promise.all(lineup);
  }

  setQuality(value) {
    if (this.quality === value) return;
    this.quality = value;
    this.resolutionScale = 1;
    this.frameBudget = 0;
    this.samples = 0;
    this.goodWindows = 0;
    this.resize();
  }

  observeFrame(seconds) {
    if (seconds <= 0 || seconds > 0.25) return;
    const ms = seconds * 1000;
    this._ftSum += ms - this._frameTimes[this._ftIndex];
    this._frameTimes[this._ftIndex] = ms;
    this._ftIndex = (this._ftIndex + 1) % this._frameTimes.length;
    if (this._ftCount < this._frameTimes.length) this._ftCount++;
    this.frameTimeMs = this._ftSum / this._ftCount;
    this.fps = Math.min(144, Math.round(1000 / Math.max(1, this.frameTimeMs)));

    this.frameBudget += seconds;
    if (++this.samples < 45) return;
    const ordered = this._ftScratch.subarray(0,this._ftCount);
    ordered.set(this._frameTimes.subarray(0,this._ftCount));
    ordered.sort();
    this.p95FrameMs=ordered[Math.ceil(ordered.length*.95)-1];
    const avg = this.frameBudget / this.samples;
    if (avg >= 1/58) this.goodWindows = 0;
    this.frameBudget = 0;
    this.samples = 0;
    if (avg > 1 / 50 && this.resolutionScale > 0.75) {
      this.goodWindows = 0;
      this.resolutionScale = Math.max(0.75, +(this.resolutionScale - 0.12).toFixed(2));
      this.resize();
    } else if (avg < 1 / 58 && this.resolutionScale < 1 && ++this.goodWindows >= 3) {
      this.goodWindows = 0;
      this.resolutionScale = Math.min(1, +(this.resolutionScale + 0.08).toFixed(2));
      this.resize();
    }
  }

  readInput(input,slot,debug){
    const cmd=input.read();
    return this.astra && !debug && !this.astra.renderer.getContext().isContextLost()
      ? forwardInput(cmd,slot) : cmd;
  }

  draw(game, previous, alpha, delta, debug, effects) {
    let ctx = this.ctx;
    const w = this.canvas.width, h = this.canvas.height;
    const [a] = game.players;
    const hudScope=game.mode+"|"+game.map+"|"+(game.soloWaveIndex??0);
    if(this.hudScope!==hudScope||game.tick<(this.hudTick??0))this.damageBars.clear();
    this.hudScope=hudScope;this.hudTick=game.tick;
    if(this.astra&&!debug&&!this.astra.renderer.getContext().isContextLost()){
      if(this.canvas.dataset.renderer!=='three')ctx.clearRect(0,0,w,h);
      if(this.gpuCanvas.hidden)this.gpuCanvas.hidden=false;
      this.harmony=this.sceneMaterial(game.map);
      const hud=this.foreground;
      hud.clearRect(0,0,w,h);
      this.astra.quality=this.quality;
      this.astra.resolutionScale=this.resolutionScale;
      this.astra.live.cast.flashEnabled=this.hitFlashEnabled&&!this.astra.reduced;
      if(effects.shakeEnabled===false)this.astra.shake=0;
      if(!this.hitFlashEnabled)this.astra.flash.intensity=0;
      this.astra.draw(game,previous,alpha,delta,hud,w,h,this.updateControlVisibility);
      this.updateControlVisibility();
      hud.save();
      hud.scale(w/960,w/960);
      if(!this.astra.vista)this._drawHud(hud,game,delta,effects.reducedMotion,true);
      drawFabHud(hud,game);
      hud.restore();
      if(this.canvas.dataset.renderer!=="three")this.canvas.dataset.renderer="three";
      return;
    }
    ctx.save();
    ctx.clearRect(0,0,w,h);
    const focusFighter = game.players[game.focusSlot ?? 0] ?? a;
    const base = Math.max(w / 960, h / 500);

    // Compute camera framing without allocating filter arrays (always include focus player!)
    let minX = focusFighter.x, maxX = focusFighter.x, minY = focusFighter.y, maxY = focusFighter.y, aliveCount = 0;
    for (let i = 0; i < game.players.length; i++) {
      const p = game.players[i];
      if (p !== focusFighter && p.hp <= 0 && game.players.length > 1) continue;
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      minY = Math.min(minY,p.y); maxY = Math.max(maxY,p.y);
      aliveCount++;
    }
    if (!aliveCount) {
      minX = focusFighter.x; maxX = focusFighter.x; minY = maxY = focusFighter.y; aliveCount = 1;
    }
    const followX = (minX + maxX) * 0.5;
    const followY = (minY + maxY) * .5;
    const spread = Math.max(0, maxX - minX);
    const damping = 1 - Math.exp(-delta * 9);

    // Lower visual density after frame-budget pressure, without changing the simulation tick.
    effects.quality = this.resolutionScale < .85 ? Math.min(this.quality,1.5) : this.quality;
    const highlight = effects.focal?.life ?? 0;
    const desiredZoom = Math.min(1.12, 1 + Math.max(0, 1 - spread / 490) * 0.10 + highlight * 0.16);
    // Guarantee wide fighter separation in 1v1 / Training never crops the player off-screen on 16:9 / 16:10 / 4:3 viewports
    const requiredWorldW = Math.max(520, spread + 210);
    const maxFitZoom = (w / requiredWorldW) / base;
    const targetZoom = Math.min(desiredZoom, maxFitZoom, h/base/(maxY-minY+280));
    this.zoom += (targetZoom - this.zoom) * damping;
    const scale = base * this.zoom;
    const clampCam = (v, lo, hi) => (lo > hi ? (lo + hi) * 0.5 : Math.max(lo, Math.min(hi, v)));
    const focalX = aliveCount === 2 && highlight ? followX + (effects.focal.x - followX) * highlight * 0.45 : followX;
    let nextCamX = clampCam(this.x + (focalX - this.x) * damping, bounds.minX, bounds.maxX);
    // Ironclad invariant: keep the controlled player comfortably inside the horizontal viewport!
    const halfViewW = w / 2 / scale;
    const marginX = Math.min(68, halfViewW * 0.35);
    if (focusFighter.x < nextCamX - halfViewW + marginX) {
      nextCamX = focusFighter.x + halfViewW - marginX;
    } else if (focusFighter.x > nextCamX + halfViewW - marginX) {
      nextCamX = focusFighter.x - halfViewW + marginX;
    }
    this.x = clampCam(nextCamX, bounds.minX, bounds.maxX);
    this.y = clampCam(this.y + (followY - 76 - this.y) * damping, focusFighter.y + 60 - h/2/scale, focusFighter.y - 170 + h/2/scale);
    const charScale = (this.characterHeight * h) / base / 166 * (2 / 3);

    const shakeAmt = effects.shakeEnabled ? effects.shake : 0;
    ctx.translate(w / 2, h / 2);
    ctx.scale(scale, scale);
    ctx.translate(
      -this.x + Math.cos(game.tick * 1.65) * shakeAmt,
      -this.y + Math.sin(game.tick * 1.15) * shakeAmt * 0.49
    );

    // Stage background
    const back = this.background(game.map);
    const harmony = this.sceneMaterial(game.map);
    const replacement = harmony?.backdrop && (this.maps[harmony.backdrop] ??= sprite(harmony.backdrop));
    const harmonyImage = replacement?.complete && replacement.naturalWidth ? replacement : back;
    const painted = Boolean(harmony && harmonyImage?.complete && harmonyImage.naturalWidth);
    if (this.harmony !== (painted ? harmony : null)) {
      this.harmony = painted ? harmony : null;
      const arena = this.canvas.parentElement;
      arena?.classList.toggle("visual-harmony", painted);
      if (painted) {
        arena?.style.setProperty("--stage-panel", harmony.panel);
        arena?.style.setProperty("--stage-trim", harmony.trim);
      } else {
        arena?.style.removeProperty("--stage-panel");
        arena?.style.removeProperty("--stage-trim");
      }
    }
    effects.stageMaterials = this.harmony;
    setSceneMaterial(ctx,this.harmony);
    setSceneMaterial(this.foreground,this.harmony);
    // Restrained sprite-only ambient grading; never tint HUD or attack telegraphs.
    const ambientRGB = painted ? [1,3,5].map(i => parseInt(harmony.light.slice(i,i+2),16)/255) : null;
    const ambientTint = ambientRGB?.map(v => .91 + .09*v);
    const ambientFilter = ambientRGB ? `sepia(${ambientRGB[0]>ambientRGB[2] ? .10 : .04}) saturate(.96) brightness(.98)` : null;
    const reduceStage = this.stagePresentation && effects.reducedMotion;
    const ambientTick = reduceStage ? 0 : game.tick;
    const legacyGrade = painted && !replacement ? legacyBackdropGrade(game.map) : null;
    if (!legacyGrade && this.legacyHarmonyImage && this.legacyHarmonyLayer) {
      this.legacyHarmonyLayer.width=1; this.legacyHarmonyLayer.height=1;
      this.legacyHarmonyImage=null; this.legacyHarmonyGrade=null;
    }
    if (legacyGrade && back?.complete && back.naturalWidth) {
      const layer = this.legacyHarmonyLayer ??= document.createElement("canvas");
      if(layer.width!==w || layer.height!==h || this.legacyHarmonyImage!==back || this.legacyHarmonyGrade!==legacyGrade){
        layer.width=w; layer.height=h;
        const paint=layer.getContext("2d");
        const cover=Math.max(w/back.naturalWidth,h/back.naturalHeight);
        paint.save();
        if("filter" in paint) paint.filter=legacyGrade;
        paint.drawImage(back,(w-back.naturalWidth*cover)/2,(h-back.naturalHeight*cover)/2,back.naturalWidth*cover,back.naturalHeight*cover);
        paint.restore();
        this.legacyHarmonyImage=back; this.legacyHarmonyGrade=legacyGrade;
      }
      ctx.save();ctx.resetTransform();ctx.drawImage(layer,0,0);ctx.restore();
      this.staticBackgroundImage=null;
    } else if (painted && replacement === harmonyImage) {
      const backdropCamera = reduceStage ? 480 : this.x;
      const layer=this.staticBackground;
      if (layer) {
        // A cached painted scene must follow the same parallax as the direct path.
        if (this.staticBackgroundImage!==harmonyImage || layer.width!==w || layer.height!==h ||
            this.backdropCamera!==backdropCamera) {
          if(layer.width!==w)layer.width=w;
          if(layer.height!==h)layer.height=h;
          const paint=layer.getContext("2d");
          paint.clearRect(0,0,w,h);
          drawHarmonyBackdrop(paint,harmonyImage,w,h,backdropCamera);
          this.backdropCamera=backdropCamera;
          this.staticBackgroundImage=harmonyImage;
        }
        ctx.save();
        ctx.resetTransform();
        ctx.drawImage(layer,0,0);
        ctx.restore();
      } else {
        drawHarmonyBackdrop(ctx, harmonyImage, w, h, backdropCamera);
      }
    } else if (!drawChapter2StageBack(ctx, game.map, back, w, h, this.x, ambientTick, this.quality, game)) {
      if (back?.complete && back.naturalWidth) {
        const cover = Math.max(w / back.naturalWidth, h / back.naturalHeight);
        const fitted=[(w-back.naturalWidth*cover)/2,(h-back.naturalHeight*cover)/2,
          back.naturalWidth*cover,back.naturalHeight*cover];
        const layer=this.staticBackground;
        ctx.save();
        ctx.resetTransform();
        if(layer){
          if(layer.width!==w||layer.height!==h||this.staticBackgroundImage!==back){
            layer.width=w;
            layer.height=h;
            layer.getContext("2d").drawImage(back,...fitted);
            this.staticBackgroundImage=back;
          }
          // Keep the photograph in the same blend target as screen-mode ambient lighting.
          ctx.drawImage(layer,0,0);
        }else ctx.drawImage(back,...fitted);
        ctx.restore();
      }else this.staticBackgroundImage=null;
    }else this.staticBackgroundImage=null;

    const decorated = this.stagePresentation && (painted || this.environment.back(ctx, game.map, w, h, this.x, ambientTick, effects.quality, reduceStage));
    const matrix = ctx.getTransform();
    const leaves=depthPreview && painted && game.map==="lawn" && effects.quality>1;
    if(leaves)canopyPass(ctx,w,h,reduceStage?480:this.x,ambientTick,true);
    effects.drawCinematicBackdrop(ctx,w,h,matrix);
    if (!painted) this.stageLight.ambient(ctx, ambientTick, decorated ? 1 : this.quality);
    if (decorated && !painted) drawChapter2StageForeground(ctx, game.map, w, h, ambientTick, effects.quality, game);
    const chapterEncounter = decorated && game.chapter===2 && game.mode==="solo";
    if (chapterEncounter) {
      this.encounter.follow(game);
      if (!painted) this.environment.floor(ctx,game.map,bounds);
    }
    if (painted) this.stageLight.skillLight(ctx, effects);
    effects.drawFloor(ctx);
    if(painted)this.stageLight.skillGrounding(ctx,game,effects,harmony);
    const behindProjectiles=new Set();
    for(const p of game.projectiles){
      if(awaitingR03Blade(p)||projectileBehindActor(p,game.players)){
        behindProjectiles.add(p);
        ctx.save();ctx.globalAlpha*=painted?sceneDepthOpacity(p.y):1;
        effects.projectile(ctx,p);ctx.restore();
      }
    }
    for (const f of game.players)drawPilotTelegraph(ctx,f,effects.reducedMotion || effects.quality<=1,"behind");
    drawChapter2Telegraphs(ctx, game, game.tick, {steady:reduceStage, cues:chapterEncounter});
    drawFabFloor(ctx,game);

    const order = this._renderOrder;
    const commands = this._commands;
    const details = this._details;
    order.length = 0;
    commands.length = 0;
    details.length = 0;

    for (let i = 0; i < game.players.length; i++) order.push(game.players[i]);
    for (let i = 0; i < game.props.length; i++) order.push(game.props[i]);
    order.sort((u, v) => u.y - v.y);

    // Emit pooled tinted silhouette afterimages behind fighters
    const afters = effects.pools.afterimages.active;
    for (let i = 0; i < afters.length; i++) {
      const af = afters[i];
      const anim = this.animation(af.id);
      const candidate = af.authored && anim.productionImages.get(af.authored.image);
      const useAuthored = candidate?.complete && candidate.naturalWidth > 0;
      const img = useAuthored ? candidate : anim.atlasImage;
      if (!img.complete || !img.naturalWidth) continue;
      const fr = useAuthored ? af.authored : (anim.atlas.frames[af.frame] ?? anim.atlas.frames.idle_0);
      const wh = fr.worldH * charScale;
      const ww = (fr.w / Math.max(1, fr.h)) * wh;
      const left = af.x - af.face * ww * fr.pivot[0];
      const right = left + af.face * ww;
      const bottom = af.y - af.z + wh * (1 - fr.pivot[1]);
      const top = bottom - wh;
      const fade = Math.max(0, 1 - af.age / af.life) * af.alpha;
      commands.push({
        image: img,
        srcRect: fr,
        quad: [
          left * scale + matrix.e, top * scale + matrix.f,
          right * scale + matrix.e, top * scale + matrix.f,
          left * scale + matrix.e, bottom * scale + matrix.f,
          right * scale + matrix.e, bottom * scale + matrix.f
        ],
        opacity: fade,
        flash: 0.25,
        tint: af.tint
      });
    }

    // Dynamic ground contact shadows & character quads
    for (let i = 0; i < order.length; i++) {
      const f = order[i];
      if (f.slot === undefined) {
        if (f.hp > 0) {
          if(f.decoy){
            if (painted) this.stageLight.paintedContact(ctx,f.x,f.y,0,.65,harmony,false);
            else this.stageLight.contact(ctx,f.x,f.y,0);
            if(emitR05Decoy(ctx,f,game.tick,scale,matrix,commands)){
              details.push({prop:f});
            }else drawPlantDecoy(ctx,f,game.tick);
          }
          else this.stageLight.prop(ctx,f,painted ? harmony : null);
        }
        continue;
      }
      const old = previous?.[f.slot] ?? f;
      const safeAlpha = Number.isFinite(alpha) ? alpha : 1;
      const ix = Number.isFinite(old?.x) ? old.x + (f.x - old.x) * safeAlpha : f.x;
      const iy = Number.isFinite(old?.y) ? old.y + (f.y - old.y) * safeAlpha : f.y;
      const iz = Number.isFinite(old?.z) ? old.z + (f.z - old.z) * safeAlpha : f.z;

      if (f===focusFighter || (depthPreview && f.hp>0)) {
        const spriteHeight=166*charScale*scale;
        this.updateControlVisibility((ix*scale+matrix.e)/w,((iy-iz)*scale+matrix.f)/h,spriteHeight*.38/w,spriteHeight/h);
      }
      if (painted) this.stageLight.paintedContact(ctx, ix, iy, iz, charScale * (f.visualScale ?? 1), harmony, f.slot === 0);
      else this.stageLight.contact(ctx, ix, iy, iz, f.slot === 0);
      if (chapterEncounter) this.encounter.arrival(ctx,game,f,ix,iy,reduceStage);

      const anim = this.fighterAnimation(f);
      const hitFlash = this.hitFlashEnabled && f.freeze > 0 && hitFlashStates.has(f.state);
      const flash = !f.bindKind && f.immobilizedUntil > game.tick ? .39 : hitFlash ? .42 : 0;
      const opacity = f.hp === 0 && f.enemyArt ? 0.35 : 1;

      if (f.state === "Dodge" || (f.move?.drive ?? 0) > 480) {
        anim.emitCharacterQuads({
          f,
          x: ix - f.face * 18,
          y: iy,
          z: iz,
          scale: scale * charScale,
          matrix: {e: matrix.e + ix * scale * (1 - charScale), f: matrix.f + (iy - iz) * scale * (1 - charScale)},
          dtSeconds: 0,
          tick: game.tick,
          flash: 0.2,
          opacity: 0.24,
          tint: CHAR_VFX_THEMES[f.id]?.tint ?? [0.4, 0.8, 1.0],
          outCommands: commands
        });
      }

      // Chapter 2 regular enemies use their 18 distinct visual designs (hot-swappable to external sprites)
      if (CH2_ENEMIES[f.id] && !f.enemyArt) {
        drawChapter2EnemyVisual(ctx, f, ix, iy, iz, charScale, game.tick);
        details.push({f, x: ix, y: iy, z: iz, clipInfo: null, drewSprite: true});
        continue;
      }

      // Emit crisp scaled quads anchored at interpolated world (ix, iy, iz)
      const beforeLen = commands.length;
      const reviewCommand=this.reviewSprite?.(f,anim,ix,iy,iz,scale,matrix,opacity,charScale,game.players);
      // Resolve metadata once. Only build atlas geometry if the rig cannot draw this pose.
      const clipInfo = reviewCommand ? anim.resolve(f,delta,game.tick) : anim.emitCharacterQuads({
        f,
        x: ix,
        y: iy,
        z: iz,
        scale,
        matrix,
        dtSeconds: delta,
        tick: game.tick,
        flash,
        opacity,
        tint: [0.97, 1.0, 1.03],
        outCommands: commands
      });
      if(reviewCommand){
        reviewCommand.flash = hitFlash ? .42 : 0;
        commands.push(reviewCommand);
      }
      // Both chapters use the same alpha-safe painted enemy source, independent of quality.
      if(f.enemyArt)for(let j=beforeLen;j<commands.length;j++)commands[j].image=sceneArt(ctx,commands[j].image,"enemy");
      if (ambientTint && effects.quality > 1) {
        const local = !effects.reducedMotion && f.hp>0
          ? sampleActorLight(effects.pools.shockwaves.active,ix,iy,iz) : null;
        const tint = local ? ambientTint.map((v,i)=>Math.min(1.12,v+local.rgb[i]*local.strength)) : ambientTint;
        const filter = local ? ambientFilter + ` brightness(${(1+local.strength*.6).toFixed(3)})` : ambientFilter;
        for (let j=beforeLen;j<commands.length;j++) {
          const command=commands[j];
          command.tint=command.tint ? command.tint.map((v,i)=>v*tint[i]) : tint;
          command.ambientFilter=filter;
        }
      }
      // Apply characterHeight viewport normalizer around screen foot anchor
      if (Math.abs(charScale - 1) > 0.001 && commands.length > beforeLen) {
        const anchorSX = ix * scale + matrix.e;
        const anchorSY = (iy - iz) * scale + matrix.f;
        for (let qIdx = beforeLen; qIdx < commands.length; qIdx++) {
          const q = commands[qIdx].quad;
          for (let k = 0; k < 8; k += 2) {
            q[k] = anchorSX + (q[k] - anchorSX) * charScale;
            q[k + 1] = anchorSY + (q[k + 1] - anchorSY) * charScale;
          }
        }
      }

      if (painted && harmony.polish && effects.quality>=2 && !effects.reducedMotion &&
          !f.enemyArt && f.id!=="hy" && f.hp>0 && commands.length>beforeLen) {
        if(depthPreview && commands[beforeLen].transient){
          commands[beforeLen].foot={y:iy*matrix.d+matrix.f,z:iz};
        }
        commands[beforeLen].rimPriority=f===focusFighter ? 2 : 1;
      }
      const authored = clipInfo?.authored;
      if (authored?.weaponTip && clipInfo.stage === "active" && commands.length > beforeLen &&
          commands[beforeLen].srcRect === authored) {
        const q=commands[beforeLen].quad;
        const [u,v]=authored.weaponTip;
        const tip={x:(q[0]+u*(q[2]-q[0])-matrix.e)/scale,
          y:(q[1]+v*(q[5]-q[1])-matrix.f)/scale,
          frame:authored.frame,move:f.moveKey,age:f.age,face:f.face};
        const last=this._tips.get(f.slot);
        if(last && last.frame!==tip.frame && last.move===tip.move && last.age<tip.age && last.face===tip.face) {
          effects.attachTrail(f.id,iy,f.face,last,tip);
        }
        this._tips.set(f.slot,tip);
      } else {
        this._tips.delete(f.slot);
      }
      r01DashTrail(ctx,f,ix,iy,iz,effects.reducedMotion || effects.quality<=1);
      r02Floor(ctx,f,ix,iy,game.tick,effects.reducedMotion || effects.quality<=1);
      finalMark(ctx,f,ix,iy,game.tick,effects.reducedMotion || effects.quality<=1);
      const bindJoints=reviewCommand?.bindJoints;
      if(skillPolish && skillMotion && f.hp>0 && f.immobilizedUntil>game.tick &&
          (f.bindKind==="roots" || f.bindKind==="crystal" || f.bindArt==="magnet-hand")){
        ctx.save();
        ctx.translate(ix,iy-iz);
        drawSkillBind(ctx,f.bindKind,bindJoints,f.face,f.immobilizedUntil-game.tick,effects.reducedMotion || effects.quality<=1,f.age,true,f.bindArt,game.tick-(f.bindArtStart||game.tick));
        ctx.restore();
      }
      details.push({f, x: ix, y: iy, z: iz, clipInfo, bindJoints, castAnchor:reviewCommand?.castAnchor, drewSprite: commands.length > beforeLen});
    }
    ctx.restore();

    if(depthPreview){
      this.updateControlVisibility();
      for(const c of commands)if(c.foot)castPose(ctx,c);
    }

    // A mutable review canvas cannot go through the static WebGL texture cache.
    const transientReview=this.reviewSprite && commands.some(command=>command.transient);
    const accelerated = !transientReview && (this.gpu?.draw(commands) ?? false);
    this.gpuCanvas.hidden = !accelerated;
    const targetRenderer = accelerated ? "webgl" : "canvas2d";
    if (this.canvas.dataset.renderer !== targetRenderer) this.canvas.dataset.renderer = targetRenderer;
    const batches = String(accelerated ? this.gpu.batches : 0);
    if (this.canvas.dataset.batches !== batches) this.canvas.dataset.batches = batches;

    ctx = this.foreground;
    ctx.clearRect(0, 0, w, h);

    // Canvas2D fallback supporting sub-rect atlases & rotated bone quads
    if (!accelerated) {
      let flashBudget = effects.quality > 1 ? 2 : 0;
      for (let i = 0; i < commands.length; i++) {
        const c = commands[i];
        const img = c.image;
        if (!img?.complete || !img.naturalWidth) continue;
        const sr = c.srcRect ?? {x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight};
        const q = c.quad;
        ctx.save();
        ctx.globalAlpha = c.opacity ?? 1;
        if (flashBudget > 0 && c.flash >= .42 && "filter" in ctx) {
          ctx.filter = "brightness(1.26)";
          flashBudget--;
        }
        else if (effects.quality > 1 && !c.transient && game.mode !== "versus" && c.ambientFilter && "filter" in ctx) {
          ctx.filter = c.ambientFilter;
        }
        // Affine transform mapping (0,0)->(q0,q1), (sw,0)->(q2,q3), (0,sh)->(q4,q5)
        ctx.setTransform(
          (q[2] - q[0]) / Math.max(1, sr.w),
          (q[3] - q[1]) / Math.max(1, sr.w),
          (q[4] - q[0]) / Math.max(1, sr.h),
          (q[5] - q[1]) / Math.max(1, sr.h),
          q[0],
          q[1]
        );
        ctx.drawImage(img, sr.x, sr.y, sr.w, sr.h, 0, 0, sr.w, sr.h);
        ctx.restore();
      }
    }

    if (painted && harmony.polish && effects.quality>=2) {
      // At most two actors receive the extra pass. The controlled fighter comes first.
      let budget=2;
      for (let priority=2;priority>=1 && budget>0;priority--) {
        for (const command of commands) {
          if (command.rimPriority!==priority || !command.image?.complete || !command.image.naturalWidth) continue;
          (this.stageRim ??= new StageRim()).draw(ctx,command,harmony);
          if (--budget===0) break;
        }
      }
    }

    // World-space overlays (character guard aura for R07 Min tome glyphs, solo enemy bars, projectiles, VFX, Debug boxes)
    ctx.save();
    ctx.setTransform(matrix);

    for (let i = 0; i < details.length; i++) {
      if(details[i].prop){const p=details[i].prop;ctx.fillStyle="#152615";ctx.fillRect(p.x-15,p.y-9,30,4);ctx.fillStyle="#a8df77";ctx.fillRect(p.x-15,p.y-9,30*Math.max(0,Math.min(1,p.hp/p.maxHp)),4);continue;}
      const {f, x, y, z, clipInfo, bindJoints, castAnchor, drewSprite} = details[i];

      // Zero-latency silhouette fallback if neither atlas nor PNG fallback has decoded yet on frame 0
      if (!drewSprite) {
        const accent = profiles[f.id]?.color ?? "#6abaff";
        const sh = 148 * charScale;
        ctx.save();
        ctx.translate(x, y - z);
        ctx.globalAlpha = 0.86;
        ctx.fillStyle = "#0e2238";
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, -sh * 0.84, sh * 0.11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.roundRect(-sh * 0.14, -sh * 0.71, sh * 0.28, sh * 0.44, 8);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-sh * 0.08, -sh * 0.27);
        ctx.lineTo(-sh * 0.11, 0);
        ctx.moveTo(sh * 0.08, -sh * 0.27);
        ctx.lineTo(sh * 0.11, 0);
        ctx.stroke();
        ctx.restore();
      }

      if(ultimateProtection(f,null,null,game)){
        ctx.save();ctx.strokeStyle=harmony?.light??"#eac889";ctx.globalAlpha=.62;ctx.lineWidth=1.5;
        ctx.beginPath();ctx.ellipse(x,y-z+2,37*charScale,9*charScale,0,0,Math.PI*2);ctx.stroke();
        ctx.font="700 10px system-ui";ctx.textAlign="center";ctx.fillStyle=harmony?.light??"#eac889";ctx.fillText("霸體",x,y-z-175*charScale);ctx.restore();
      }
      // R07 Min psychic tome glyph barrier on Guard (explicitly NO physical shield or round bubble!)
      if (f.id === "min" && (f.state === "GuardStart" || f.state === "GuardLoop" || f.state === "GuardHit")) {
        ctx.save();
        ctx.translate(x + f.face * 26, y - z - 74);
        ctx.strokeStyle = "#56f0f8";
        ctx.globalAlpha = 0.72;
        ctx.lineWidth = 2;
        ctx.strokeRect(-8, -22, 16, 44);
        ctx.strokeRect(-4, -16, 8, 32);
        ctx.restore();
      }

      if (["qi","sheng"].includes(f.id) && f.shieldUntil>game.tick) {
        ctx.save();
        ctx.translate(x,y-z);
        const quiet=effects.reducedMotion || effects.quality<=1;
        const decorated=f.id==="qi"?r04Wall(ctx,f,game.tick,quiet):r02Wall(ctx,f,game.tick,quiet);
        if(!decorated){
          ctx.strokeStyle=f.id==="sheng"?"#dbe3a8ca":"#c9b6ffbc";
          ctx.fillStyle=f.id==="sheng"?"#6776505d":"#856cd43b";
          ctx.lineWidth=2;
          ctx.beginPath();
          ctx.moveTo(-45,-25);ctx.lineTo(-45,-105);ctx.lineTo(0,-133);
          ctx.lineTo(45,-105);ctx.lineTo(45,-25);ctx.lineTo(0,-8);
          ctx.closePath();ctx.fill();ctx.stroke();
        }
        ctx.restore();
      }
      if(f.id==="sheng")r02Charge(ctx,f,x,y,z,castAnchor,effects.reducedMotion || effects.quality<=1);
      finalCast(ctx,f,x,y,z,castAnchor,effects.reducedMotion || effects.quality<=1);
      r06CastCue(ctx,f,x,y,z,castAnchor,effects.reducedMotion || effects.quality<=1);
      drawPilotCast(ctx,f,x,y,z,effects.reducedMotion || effects.quality<=1,castAnchor);
      if (f.hp>0 && f.immobilizedUntil > game.tick) {
        ctx.save();
        ctx.translate(x, y - z);
        if(f.bindKind)drawSkillBind(ctx,f.bindKind,bindJoints,f.face,f.immobilizedUntil-game.tick,effects.reducedMotion || effects.quality<=1,f.age,false,f.bindArt,game.tick-(f.bindArtStart||game.tick));
        else {
          const ice = ctx.createLinearGradient(0, 0, 0, -128);
          ice.addColorStop(0, "#2098d6b0");
          ice.addColorStop(.67, "#9decff35");
          ice.addColorStop(1, "#ecffffaa");
          ctx.fillStyle = ice;
          ctx.strokeStyle = "#a5f2ffe0";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(-37,-5);ctx.lineTo(-31,-67);ctx.lineTo(-16,-119);
          ctx.lineTo(13,-125);ctx.lineTo(34,-80);ctx.lineTo(42,-13);
          ctx.lineTo(23,0);ctx.lineTo(-15,2);ctx.closePath();
          ctx.fill();ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-31,-67);ctx.lineTo(-7,-78);ctx.lineTo(-15,2);
          ctx.moveTo(-7,-78);ctx.lineTo(13,-125);
          ctx.moveTo(-7,-78);ctx.lineTo(25,-44);ctx.lineTo(42,-13);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (f.id === "bike_admin" && f.moveKey === "skill1" && f.move && f.age < f.move.start) {
        const windingUp = f.age >= 24;
        effects.bicycle(ctx, x + f.face * 48, y - z - (windingUp ? 92 : 29), f.face, windingUp ? -.24 : 0);
        ctx.fillStyle = "#ffd497";
        ctx.font = "bold 14px system-ui";ctx.textAlign = "center";
        ctx.fillText(windingUp ? "舉起腳踏車！" : "喀嚓！上鎖中", x, y - z - 175);
        ctx.textAlign = "start";
      }
      if (f.aiStyle === "hy_support" && f.move && f.age < f.move.start) {
        ctx.fillStyle = profiles[f.id].color;
        ctx.font = "bold 13px system-ui";
        ctx.textAlign = "center";
        ctx.fillText(f.id === "tr" ? "Industry 冷凍" : "大聲呵斥", x, y - z - 184);
        ctx.textAlign = "start";
      }

      // Compact enemy plates track real health and use stable identities.
      if (game.mode === "solo" && f.slot > 0 && f.hp > 0) {
        const by = y - z - (f.enemyArt ? Math.max(45, 148 * f.visualScale * charScale + 11) : 166 * charScale + 12);
        drawEnemyHUD(ctx,f,x,by,delta,this.damageBars,"enemy:"+f.slot+":"+f.id);
      }

      if (debug) {
        if (debug.hurt) drawDebugVolume(ctx, hurtbox(f), f.invul > 0 ? "#ffd95e" : "#5ce6ff");
        if (debug.push) drawDebugVolume(ctx, pushbox(f), "#8cff8a");
        if (debug.hit) drawDebugVolume(ctx, hitbox(f), "#ff6b57");
        // Foot anchor crosshair
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x - 5, y); ctx.lineTo(x + 5, y);
        ctx.moveTo(x, y - 4); ctx.lineTo(x, y + 4);
        ctx.stroke();

        ctx.font = "700 11px monospace";
        ctx.fillStyle = "#ffffff";
        const cName = clipInfo ? `${clipInfo.pose}[${(clipInfo.frameIndex ?? 0) + 1}/${clipInfo.frameCount ?? 1}]` : f.state;
        ctx.fillText(`${f.state} · ${cName}`, x - 58, y - z - 168);
      }
    }

    for (let i = 0; i < game.projectiles.length; i++) {
      const p = game.projectiles[i];
      if(!behindProjectiles.has(p)){ctx.save();ctx.globalAlpha*=painted?sceneDepthOpacity(p.y):1;effects.projectile(ctx,p);ctx.restore();}
      if (debug?.projectile) drawDebugVolume(ctx, projectileHitbox(p), "#e597ff");
    }

    effects.draw(ctx,delta,game.players);
    drawFabMeetingWorld(ctx,game);
    ctx.restore();

    if (!decorated && !painted) drawChapter2StageForeground(ctx, game.map, w, h, ambientTick, this.quality, game);
    if (decorated && !painted) this.environment.foreground(ctx, game.map, w, h);
    if (painted && harmony.foreground && effects.quality>1) {
      const canopy=this.maps[harmony.foreground] ??= sprite(harmony.foreground);
      if (canopy.complete && canopy.naturalWidth) drawHarmonyCanopy(ctx,canopy,w,h,reduceStage?480:this.x);
    }
    if(leaves)canopyPass(ctx,w,h,reduceStage?480:this.x,ambientTick,false);
    effects.drawCinematicTitle(ctx,w,h);

    // Screen-space HUD & Debug Telemetry Overlay
    ctx.save();
    ctx.scale(w / 960, w / 960);
    this._drawHud(ctx, game, delta, reduceStage);
    drawFabHud(ctx,game);
    if (debug) {
      this._drawDebugOverlay(ctx, game, details[0]?.clipInfo, effects, accelerated);
    }
    ctx.restore();
  }

  _drawHud(ctx, game, delta, reduceStage, forward=false) {
    const [a] = game.players;
    const time = (game.tick / 60) | 0;
    this.hudUnit=game.mode==="versus"?1:60;

    if (game.mode === "solo") {
      const aliveEnemies = game.players.slice(1).filter(e => e.hp > 0);
      const portraitWidth = this.harmony ? 174 : 248;
      this._drawFighterCard(ctx, a, 24, portraitWidth, delta, `${profiles[a.id].name} · 你`);
      const leadEnemy = game.isBossStage ? game.players[1] : aliveEnemies[0] ?? game.players[1];

      // Chapter 2 Wave Counter (Stages 2-1 to 2-5) — positioned cleanly below top room bar
      if (game.chapter >= 2 && !game.isBossStage && game.soloWaveCount > 1) {
        ctx.fillStyle = this.harmony?.panel ?? "rgba(6, 18, 34, 0.86)";
        const waveY = forward ? 76 : this.harmony ? 70 : 44;
        ctx.save();
        if(forward)ctx.translate(-328,0);
        ctx.fillRect(352, waveY, 256, 26);
        ctx.strokeStyle = this.harmony?.trim ?? "rgba(116, 224, 255, 0.55)";
        ctx.lineWidth = 1.2;
        ctx.strokeRect(352, waveY, 256, 26);
        ctx.fillStyle = this.harmony ? "#f5ecda" : "#c8f2ff";
        ctx.textAlign = "center";
        ctx.font = "800 12px system-ui";
        ctx.fillText(`WAVE ${(game.soloWaveIndex ?? 0) + 1}/${game.soloWaveCount} · ${game.waveLabel || ""}`, 480, waveY + 17, 236);
        ctx.restore();
        ctx.textAlign = "start";
      }

      // Chapter 2 Final Boss Zephyr-X Dedicated Wide 3-Phase Boss Bar (zero overlap with top room bar)
      if (game.chapter === 2 && game.isBossStage && leadEnemy) {
        const pIdx = Math.max(0, Math.min(2, (game.bossPhase ?? 1) - 1));
        const pInfo = CH2_BOSS_ZEPHYR_X.phases[pIdx];
        drawBossHUD(ctx,leadEnemy,game,delta,this.damageBars,"boss:"+leadEnemy.id,pInfo.nameZh,forward);

        if (this.stagePresentation && game.bossIntroTicks===0) this.encounter.banner(ctx,game,reduceStage);
        if (this.stagePresentation && game.bossIntroTicks > 0) {
          drawBossEntrance(ctx, CH2_BOSS_ZEPHYR_X.name, game.bossIntroTicks, CH2_BOSS_ZEPHYR_X.introTicks, reduceStage);
        } else if (game.bossIntroTicks > 0) {
          ctx.fillStyle = "rgba(8, 6, 18, 0.76)";
          ctx.fillRect(140, 148, 680, 94);
          ctx.strokeStyle = "#f2c96b";
          ctx.lineWidth = 2;
          ctx.strokeRect(140, 148, 680, 94);
          ctx.textAlign = "center";
          ctx.fillStyle = "#ffe28a";
          ctx.font = "900 26px system-ui";
          ctx.fillText(CH2_BOSS_ZEPHYR_X.name + " 親自督線", 480, 188);
          ctx.fillStyle = "#bceeff";
          ctx.font = "700 14px system-ui";
          ctx.fillText("末班生產會議 · 按空白鍵或點擊「跳過演出」立即開戰", 480, 218);
          ctx.textAlign = "start";
        }
      } else {
        if (a.immobilizedUntil > game.tick) {
          ctx.fillStyle = "#c5f6ff";ctx.font = "800 17px system-ui";
          ctx.fillText(`${a.bindKind==="roots"?"根系束縛":a.bindKind==="crystal"?"結晶束縛":"❄ Industry 冷凍"} · ${((a.immobilizedUntil-game.tick)/60).toFixed(1)} s`, 341, 100);
        }
        if (game.hyAlliesCalled) {
          ctx.font = "bold 12px system-ui";
          ctx.fillStyle = "#d9edff";
          ctx.fillText(game.players.slice(2).map(p => `${p.displayName} ${p.hp > 0 ? Math.ceil(p.hp) + " HP" : "已擊退"}`).join("　·　"), 659, 98);
        }
        if(game.isBossStage && leadEnemy){
          drawBossHUD(ctx,leadEnemy,game,delta,this.damageBars,"boss:"+leadEnemy.id,game.hyAlliesCalled?"增援階段":"首領戰",forward);
        } else if (leadEnemy) {
          const cardTitle = game.isBossStage
            ? `★ ${leadEnemy.displayName ?? "最終 Boss · HY"}`
            : `${leadEnemy.displayName ?? profiles[leadEnemy.id].name}（剩 ${aliveEnemies.length}）`;
          this._drawFighterCard(ctx, leadEnemy, this.harmony ? 729 : 646, portraitWidth, delta, cardTitle);
        }
      }

      if (game.stageAscensionTicks > 0) {
        ctx.fillStyle = "rgba(8, 16, 36, 0.78)";
        ctx.fillRect(160, 160, 640, 74);
        ctx.textAlign = "center";
        ctx.fillStyle = "#7cf2ff";
        ctx.font = "900 24px system-ui";
        ctx.fillText("⚡ 晶核失控！浮空要塞正升上風城天穹！", 480, 206);
        ctx.textAlign = "start";
      }
      if (game.bossDefeated && game.chapter===2) {
        ctx.fillStyle = "rgba(10, 22, 36, 0.76)";
        ctx.fillRect(150, 178, 660, 82);
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffe596";
        ctx.font = "900 24px system-ui";
        ctx.fillText("✦ 天晶風皇已擊破 · 竹塹風暴消散 ✦", 480, 214);
        ctx.fillStyle = "#d6f6ff";
        ctx.font = "700 14px system-ui";
        ctx.fillText("第二章「風城異變・竹塹之戰」通關！已解鎖第三章「苗栗桐雪」。", 480, 242);
        ctx.textAlign = "start";
      }
    } else {
      const compact = game.players.length > 2;
      ctx.fillStyle = "#061324e8";
      ctx.fillRect(441, 7, 78, 29);
      ctx.fillStyle = "#b6e7ff";
      ctx.textAlign = "center";
      ctx.font = "700 18px monospace";
      ctx.fillText(`${Math.floor(time / 60)}:${String(time % 60).padStart(2, "0")}`, 480, 27);
      ctx.textAlign = "start";

      for (let index = 0; index < game.players.length; index++) {
        const f = game.players[index];
        const x = compact ? [15, 230, 522, 738][index] : index ? 648 : 30;
        const wide = compact ? 146 : 248;
        const side = game.mode === "teams" ? ` · ${f.team ? "B" : "A"}` : "";
        const label = (index === 1 && game.mode === "training" && game.opponent === "dummy"
          ? "靜止木樁"
          : (f.displayName ?? profiles[f.id].name)) + side;
        if(compact&&forward){
          const portrait=this.portraits[f.id]??=sprite(f.id+'_portrait.png');
          drawSquadCard(ctx,f,portrait,x,label,index===(game.focusSlot??0),slotTint(f.slot),delta,this.damageBars,game.tick);
          continue;
        }
        this._drawFighterCard(ctx, f, x, wide, delta, label, compact, index === (game.focusSlot ?? 0));
      }
    }

    if (game.comboNotice) {
      ctx.font = "bold 15px system-ui";
      ctx.fillStyle = "#abbcdc";
      ctx.fillText("連擊結束", 36, 135);
    }
    if (a.combo > 1) {
      ctx.fillStyle = "#ffd18a";
      ctx.font = "800 28px system-ui";
      ctx.fillText(`${a.combo} HIT`, 36, 140);
      if (game.displayDamage) {
        ctx.font = "bold 14px system-ui";
        ctx.fillText(`${game.displayDamage} 累積傷害`, 38, 160);
      }
    }
    if (a.state === "Victory" || a.state === "Defeat") {
      ctx.font = "800 36px system-ui";
      ctx.fillStyle = a.state === "Victory" ? "#ffe0a3" : "#ff8e88";
      ctx.textAlign = "center";
      ctx.fillText(a.state === "Victory" ? "作戰勝利" : "作戰敗北", 480, 155);
      ctx.textAlign = "start";
    }
  }

  _drawFighterCard(ctx, f, x, wide, delta, label, compact = false, local = f.slot === 0) {
    const portrait = f.enemyArt || (f.id==="hy" && this.harmony41)
      ? this.fighterAnimation(f,true).enemyImage ?? (this.portraits[f.id] ??= sprite(f.id + "_portrait.png"))
      : (profiles[f.id] && !profiles[f.id].encounterOnly
        ? (this.portraits[f.id] ??= sprite(f.id + "_portrait.png")) : null);
    drawPlayerHUD(ctx,f,profiles[f.id],portrait,x,wide,delta,label,compact,local,x>480,this.hudTick??0,this.hudUnit??60,this.damageBars,"card:"+f.slot+":"+f.id);
  }

  _drawDebugOverlay(ctx, game, p1Clip, effects, accelerated) {
    const f = game.players[0];
    const bufItems = [];
    for (const [k, t] of f.queued) bufItems.push(`${k}:${t}f`);

    ctx.save();
    ctx.fillStyle = "#040c18de";
    ctx.strokeStyle = "#3ba8ff88";
    ctx.lineWidth = 1;
    ctx.fillRect(16, 88, 356, 108);
    ctx.strokeRect(16, 88, 356, 108);

    ctx.fillStyle = "#8ce6ff";
    ctx.font = "700 11px monospace";
    ctx.fillText(
      `ENGINE 3.0 DEBUG ｜ ${this.fps} FPS ｜ ${this.frameTimeMs.toFixed(1)}ms (max ${this.p95FrameMs.toFixed(1)}ms) ｜ ${accelerated ? `WebGL(${this.gpu.batches})` : "Canvas2D"}`,
      24,
      104
    );
    ctx.fillStyle = "#eef7ff";
    ctx.fillText(
      `State: ${f.state} (${phase(f)}) #${f.age}f ｜ Freeze:${f.freeze} Invul:${f.invul}`,
      24,
      121
    );
    ctx.fillText(
      `Anim : ${p1Clip?.pose ?? "idle_0"} [${(p1Clip?.frameIndex ?? 0) + 1}/${p1Clip?.frameCount ?? 1}] mode=${p1Clip?.mode ?? "frames"} blend=${p1Clip?.blendAlpha ?? 1}`,
      24,
      138
    );
    ctx.fillText(
      `Pos  : X=${f.x.toFixed(1)} Y=${f.y.toFixed(1)} Z=${f.z.toFixed(1)} ｜ Vel=(${Math.round(f.vx)},${Math.round(f.vy)},${Math.round(f.vz)})`,
      24,
      155
    );
    ctx.fillStyle = "#ffd98e";
    ctx.fillText(
      `Buffer(${game.inputBufferTicks}f): [${bufItems.join(", ") || "empty"}]`,
      24,
      172
    );
    ctx.fillStyle = "#a8f5b8";
    ctx.fillText(
      `VFX Pools Active: ${effects.activeCount} (Particles:${effects.pools.particles.count} Trails:${effects.pools.ribbons.count} Ghost:${effects.pools.afterimages.count})`,
      24,
      188
    );
    ctx.restore();
  }
}
