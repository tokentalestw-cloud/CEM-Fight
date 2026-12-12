import {authoredEnemyPose,enemyPoseImages} from "./enemy-pose41.mjs";
// Combat Engine 3.0 — Hybrid 2D Skeletal Rig (50-120ms Pose Blending) + Texture Atlas Keypose Animator
import {productionManifest} from "./production-manifest.mjs";
import {atlasManifest, animationManifest} from "./atlas-manifest.mjs";
import {choosePose, canonicalState} from "./clips.mjs";

const STATURE = {
  sheng: 1.05, xiang: 1.03, qi: 1.02, min: 1.01,
  hy: 0.99, fu: 0.96, chi: 0.90, yun: 0.90, xuan: 0.89, wei: 0.88
};

// Distinct idle & locomotion posture signatures for all 9 researchers + Boss HY
const STYLE_POSTURE = {
  fu:    {lean: 4.5,  bobAmp: 1.9, breathRate: 0.11, strideAmp: 23, runLean: 15},
  sheng: {lean: 2.5,  bobAmp: 1.2, breathRate: 0.07, strideAmp: 17, runLean: 12},
  xiang: {lean: 3.2,  bobAmp: 1.5, breathRate: 0.09, strideAmp: 24, runLean: 17},
  qi:    {lean: -1.5, bobAmp: 1.4, breathRate: 0.08, strideAmp: 18, runLean: 11},
  xuan:  {lean: 1.0,  bobAmp: 1.6, breathRate: 0.08, strideAmp: 19, runLean: 12},
  chi:   {lean: 1.8,  bobAmp: 1.5, breathRate: 0.09, strideAmp: 20, runLean: 13},
  min:   {lean: -1.0, bobAmp: 1.3, breathRate: 0.07, strideAmp: 18, runLean: 11},
  wei:   {lean: 6.5,  bobAmp: 2.0, breathRate: 0.13, strideAmp: 27, runLean: 21},
  yun:   {lean: 1.2,  bobAmp: 1.5, breathRate: 0.08, strideAmp: 19, runLean: 12},
  hy:    {lean: 1.5,  bobAmp: 1.4, breathRate: 0.08, strideAmp: 20, runLean: 13}
};

export function enemyPose(f,state,tick,striking=false){
 if(striking||state==="Knockdown"||state==="Defeat")return {width:1,height:1,lean:0};
 if(/^Hit|^GuardHit|^AirHit/.test(state))return {width:1.025,height:.97,lean:-8};
 if(f.move){
   const start=Math.max(1,f.move.start??1),end=Math.max(start+1,f.move.activeEnd??start+1);
   if(f.age<start){const t=Math.max(0,Math.min(1,f.age/start));return {width:1+.035*t,height:1-.05*t,lean:-8*t};}
   if(f.age<end)return {width:.98,height:1.03,lean:10};
   const t=Math.max(0,Math.min(1,(f.age-end)/Math.max(1,(f.move.end??end+12)-end)));
   return {width:1,height:1+.025*(1-t),lean:7*(1-t)};
 }
 if(state==="Walk"||state==="RunLoop"){
   const wave=Math.sin((f.walkPhase??0)*1.4);
   return {width:1-.015*Math.abs(wave),height:1+.025*Math.abs(wave),lean:state==="RunLoop"?8:4};
 }
 return {width:1,height:1+.012*Math.sin(tick*.085+(f.slot??0)*.8),lean:0};
}

function makeImage(src) {
  if (typeof Image === "undefined") {
    return {src, complete: true, naturalWidth: 1024, naturalHeight: 1024, decode: () => Promise.resolve()};
  }
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  return img;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpPose(out, a, b, t) {
  out.upper_body = lerp(a.upper_body, b.upper_body, t);
  out.head = lerp(a.head, b.head, t);
  out.front_leg = lerp(a.front_leg, b.front_leg, t);
  out.back_leg = lerp(a.back_leg, b.back_leg, t);
  out.pelvisX = lerp(a.pelvisX, b.pelvisX, t);
  out.pelvisY = lerp(a.pelvisY, b.pelvisY, t);
  return out;
}

function copyPose(dst, src) {
  dst.upper_body = src.upper_body;
  dst.head = src.head;
  dst.front_leg = src.front_leg;
  dst.back_leg = src.back_leg;
  dst.pelvisX = src.pelvisX;
  dst.pelvisY = src.pelvisY;
}

function emptyPose() {
  return {upper_body: 0, head: 0, front_leg: 0, back_leg: 0, pelvisX: 0, pelvisY: 0};
}

function waitForImage(img) {
  if (!img || (img.complete && img.naturalWidth > 0)) return Promise.resolve();
  return new Promise(resolve => {
    const done = () => {
      img.removeEventListener("load", onLoad);
      img.removeEventListener("error", onError);
      if (img.naturalWidth > 0 && typeof img.decode === "function") {
        img.decode().catch(() => {}).finally(resolve);
      } else {
        resolve();
      }
    };
    const onLoad = () => done();
    const onError = () => done();
    img.addEventListener("load", onLoad);
    img.addEventListener("error", onError);
    if (img.complete) done();
  });
}

export class AnimationController {
  constructor(id, enemyArtUrl = null, authoredEnemies=false) {
    this.id = id;
    this.authoredEnemyArt=authoredEnemies ? enemyArtUrl : null;
    this.atlas = atlasManifest[id] ?? atlasManifest.xiang;
    this.descriptor = animationManifest[id] ?? animationManifest.xiang;
    this.atlasImage = makeImage("/duel/art/" + this.atlas.image);
    this.idle = this.atlasImage; // Backward-compat handle for readiness check
    this.redrawFacingLeft=Boolean(enemyArtUrl?.includes("/redraw-"));
    this.enemyImage = enemyArtUrl ? makeImage("/duel/art/" + enemyArtUrl) : null;
    this.enemyStrike = enemyArtUrl && id === "strange_person" ? makeImage("/duel/art/enemy-strange-punch.webp") : null;
    this.fallbackIdle = enemyArtUrl ? null : makeImage("/duel/art/" + id + "_idle.png");
    this.fallbackAction = null;
    this.slotStates = new Map();
    this.productionImages = new Map();
  }

  productionImage(path) {
    if (!this.productionImages.has(path)) {
      this.productionImages.set(path,makeImage("/duel/art/"+path));
    }
    return this.productionImages.get(path);
  }

  preload() {
    const imgs = [this.atlasImage];
    if (this.enemyImage) imgs.push(this.enemyImage);
    if (this.enemyStrike) imgs.push(this.enemyStrike);
    for (const path of enemyPoseImages(this.authoredEnemyArt)) imgs.push(this.productionImage(path));
    if (this.fallbackIdle) imgs.push(this.fallbackIdle);
    const opening = productionManifest[this.id]?.Attack1;
    if (!this.enemyImage && opening) {
      for (const path of new Set(opening.frames.map(frame=>frame.image))) {
        imgs.push(this.productionImage(path));
      }
    }
    return Promise.all(imgs.map(waitForImage));
  }

  static async loadExternalDescriptor(id) {
    if (typeof fetch === "undefined") return null;
    const [atlasRes, animRes] = await Promise.all([
      fetch(`/duel/data/atlases/${id}.json`),
      fetch(`/duel/data/animations/${id}.json`)
    ]);
    if (!atlasRes.ok || !animRes.ok) return null;
    atlasManifest[id] = await atlasRes.json();
    animationManifest[id] = await animRes.json();
    return animationManifest[id];
  }

  stature(f) {
    return (f.visualScale ?? 1) * (STATURE[this.id] ?? 1);
  }

  slotState(slot = 0) {
    let st = this.slotStates.get(slot);
    if (!st) {
      st = {
        lastState: "Idle",
        fromPose: emptyPose(),
        currentPose: emptyPose(),
        targetPose: emptyPose(),
        blendElapsed: 1,
        blendDuration: 0.08,
        lastClipInfo: null
      };
      this.slotStates.set(slot, st);
    }
    return st;
  }

  evaluateTargetSkeletalPose(out, state, f, tick) {
    const sp = STYLE_POSTURE[this.id] ?? STYLE_POSTURE.xiang;
    const phase = (f.walkPhase ?? 0) * Math.PI * 0.5;
    const breath = Math.sin(tick * sp.breathRate + (f.slot ?? 0) * 1.3);

    out.pelvisX = 0;
    switch (state) {
      case "Idle":
        out.upper_body = sp.lean + breath * 1.8;
        out.head = -sp.lean * 0.35 + Math.cos(tick * sp.breathRate + (f.slot ?? 0)) * 1.4;
        out.front_leg = -2.5;
        out.back_leg = 2.5;
        out.pelvisY = breath * sp.bobAmp;
        break;
      case "Walk": {
        const s = Math.sin(phase);
        out.upper_body = sp.lean + 4.5 + Math.cos(phase * 2) * 1.6;
        out.head = -2.0;
        out.front_leg = s * sp.strideAmp * 0.72;
        out.back_leg = -s * sp.strideAmp * 0.72;
        out.pelvisY = -Math.abs(Math.cos(phase)) * 2.6 + 1.4;
        break;
      }
      case "RunStart":
        out.upper_body = sp.runLean + 3;
        out.head = -6;
        out.front_leg = -20;
        out.back_leg = 22;
        out.pelvisY = 5.5;
        break;
      case "RunLoop": {
        const s = Math.sin(phase * 1.25);
        out.upper_body = sp.runLean + Math.cos(phase * 2.5) * 2.2;
        out.head = -sp.runLean * 0.42;
        out.front_leg = s * sp.strideAmp;
        out.back_leg = -s * sp.strideAmp;
        out.pelvisY = -Math.abs(Math.cos(phase * 1.25)) * 3.8 + 3.2;
        break;
      }
      case "RunStop":
        out.upper_body = -8.5;
        out.head = 4.5;
        out.front_leg = -18;
        out.back_leg = 14;
        out.pelvisY = 4.5;
        break;
      case "Turn":
        out.upper_body = -6.0;
        out.head = 5.0;
        out.front_leg = 12;
        out.back_leg = -12;
        out.pelvisY = 3.5;
        break;
      case "JumpStart":
        out.upper_body = 11;
        out.head = -5;
        out.front_leg = 16;
        out.back_leg = -14;
        out.pelvisY = 7.0;
        break;
      case "JumpRise":
        out.upper_body = 5.5;
        out.head = -4;
        out.front_leg = -16;
        out.back_leg = 12;
        out.pelvisY = -2.0;
        break;
      case "JumpApex":
        out.upper_body = 1.5;
        out.head = 0;
        out.front_leg = -10;
        out.back_leg = 8;
        out.pelvisY = 0;
        break;
      case "JumpFall":
        out.upper_body = -4.5;
        out.head = 4.5;
        out.front_leg = 10;
        out.back_leg = -8;
        out.pelvisY = 1.5;
        break;
      case "Landing":
        out.upper_body = 10.5;
        out.head = -4.5;
        out.front_leg = -15;
        out.back_leg = 15;
        out.pelvisY = 6.5;
        break;
      case "GuardLoop":
        out.upper_body = this.id === "sheng" ? 7.5 : -5.0 + breath * 1.0;
        out.head = 3.5;
        out.front_leg = -11;
        out.back_leg = 13;
        out.pelvisY = 3.5;
        break;
      default:
        out.upper_body = 0;
        out.head = 0;
        out.front_leg = 0;
        out.back_leg = 0;
        out.pelvisY = 0;
        break;
    }
    return out;
  }

  resolve(f, dtSeconds = 1 / 60, tick = 0) {
    const info = choosePose(f, false);
    const st = this.slotState(f.slot ?? 0);
    if (info.state !== st.lastState) {
      copyPose(st.fromPose, st.currentPose);
      st.blendElapsed = 0;
      st.blendDuration = Math.max(0.05, Math.min(0.12, (info.blendMs || 75) / 1000));
      st.lastState = info.state;
    } else {
      st.blendElapsed = Math.min(st.blendDuration, st.blendElapsed + Math.max(0, dtSeconds));
    }

    if (info.mode === "skeletal") {
      this.evaluateTargetSkeletalPose(st.targetPose, info.state, f, tick);
      const t = st.blendDuration > 0 ? Math.min(1, st.blendElapsed / st.blendDuration) : 1;
      const smooth = t * t * (3 - 2 * t);
      lerpPose(st.currentPose, st.fromPose, st.targetPose, smooth);
      info.blendAlpha = Number(smooth.toFixed(2));
    } else {
      info.blendAlpha = 1;
    }
    st.lastClipInfo = info;
    return info;
  }

  debugInfo(f) {
    const st = this.slotState(f.slot ?? 0);
    return st.lastClipInfo ?? choosePose(f, false);
  }

  weaponWorldAnchor(f, x, y, z) {
    const info = this.debugInfo(f);
    const fr = info.authored ?? this.atlas.frames[info.pose]
      ?? (info.stage === "active" ? this.atlas.frames.action_main : this.atlas.frames.idle_0);
    const stature = this.stature(f);
    const worldH = (fr?.worldH ?? 166) * stature;
    const worldW = fr ? (fr.w / Math.max(1, fr.h)) * worldH : 72;
    const pivX = fr?.pivot?.[0] ?? 0.46;
    const pivY = fr?.pivot?.[1] ?? 0.99;
    const tipX = fr?.weaponTip?.[0] ?? 0.88;
    const tipY = fr?.weaponTip?.[1] ?? 0.42;
    return {
      x: x + f.face * ((tipX - pivX) * worldW),
      y,
      z: Math.max(8, z + (pivY - tipY) * worldH)
    };
  }

  emitCharacterQuads({
    f, x, y, z, scale, matrix, dtSeconds, tick,
    flash = 0, opacity = 1, tint = [1, 1, 1], outCommands
  }) {
    // Special NTHU fantasy enemy sprite support in Solo Campaign
    if (this.enemyImage) {
      if (!this.enemyImage.complete || !this.enemyImage.naturalWidth) return null;
      const stature = f.visualScale ?? 1;
      const state = canonicalState(f.state);
      const stepBob = (state === "Walk" || state === "RunLoop") ? Math.abs(Math.sin((f.walkPhase ?? 0) * 1.4)) * 3.2 : 0;
      const pose=authoredEnemyPose(this.authoredEnemyArt,state,f.age,f.move);
      const poseImage=pose && this.productionImage(pose.image);
      const authored=poseImage?.complete && poseImage.naturalWidth>0;
      const worldH = (authored ? 148*pose.height : state === "Knockdown" || state === "Defeat" ? 88 : 148) * stature;
      const striking = this.enemyStrike?.complete && this.enemyStrike.naturalWidth &&
        f.moveKey === "Attack1" && f.move && f.age >= f.move.start && f.age < f.move.activeEnd + 4;
      const art = authored ? poseImage : striking ? this.enemyStrike : this.enemyImage;
      const worldW = (art.naturalWidth / Math.max(1, art.naturalHeight)) * worldH;
      const artFace=this.redrawFacingLeft&&!authored?-f.face:f.face;
      const left = x - artFace * worldW * (authored ? pose.pivot : striking ? 0.42 : 0.48);
      const right = left + artFace * worldW;
      const top = y - z - stepBob - worldH;
      const bottom = y - z - stepBob;
      // Give single-image enemies readable anticipation, recovery and impact poses,
      // using the same foot-anchored quad path in both chapters. Authored strike art wins.
      const motion=enemyPose(f,state,tick,striking || authored);
      const sx0 = (left+(worldW*(1-motion.width)*.5)*artFace) * scale + matrix.e;
      const sx1 = sx0+artFace*worldW*motion.width*scale;
      const sy1 = bottom * scale + matrix.f;
      const sy0 = sy1-worldH*motion.height*scale;
      const lean=f.face*motion.lean*stature*scale;
      outCommands.push({
        image: art,
        srcRect: null,
        quad: [sx0+lean, sy0, sx1+lean, sy0, sx0, sy1, sx1, sy1],
        opacity,
        flash,
        tint
      });
      return {pose: authored ? pose.image.split("/").at(-1) : "enemy", mode: "frames", frameIndex: 0, frameCount: 1};
    }

    const info = this.resolve(f, dtSeconds, tick);
    const stature = this.stature(f);
    const authored = info.authored;
    const productionImage = authored && this.productionImage(authored.image);
    const productionReady = productionImage?.complete && productionImage.naturalWidth > 0;
    const img = productionReady ? productionImage : this.atlasImage;
    if (!img.complete || !img.naturalWidth) {
      const useAction = Boolean(f.move) && info.stage === "active";
      if (useAction && this.fallbackIdle && !this.fallbackAction) {
        this.fallbackAction = makeImage("/duel/art/" + this.id + "_action.png");
      }
      const fb = (useAction && this.fallbackAction?.complete && this.fallbackAction.naturalWidth)
        ? this.fallbackAction
        : (this.fallbackIdle?.complete && this.fallbackIdle.naturalWidth ? this.fallbackIdle : null);
      if (!fb) return null;
      const baseFr = (useAction ? this.atlas.frames.action_main : this.atlas.frames.idle_0) ?? this.atlas.frames.idle_0;
      const worldH = (baseFr?.worldH ?? 166) * stature;
      const worldW = (fb.naturalWidth / Math.max(1, fb.naturalHeight)) * worldH;
      const pivX = baseFr?.pivot?.[0] ?? 0.46;
      const pivY = baseFr?.pivot?.[1] ?? 0.99;
      const left = x - f.face * worldW * pivX;
      const right = left + f.face * worldW;
      const bottom = y - z + worldH * (1 - pivY);
      const top = bottom - worldH;
      const sx0 = left * scale + matrix.e, sx1 = right * scale + matrix.e;
      const sy0 = top * scale + matrix.f, sy1 = bottom * scale + matrix.f;
      outCommands.push({
        image: fb,
        srcRect: null,
        quad: [sx0, sy0, sx1, sy0, sx0, sy1, sx1, sy1],
        opacity,
        flash,
        tint
      });
      return info;
    }

    if (info.mode === "skeletal" && this.atlas.parts?.upper_body) {
      const pose = this.slotState(f.slot ?? 0).currentPose;
      const parts = this.atlas.parts;
      const fx = x + f.face * pose.pelvisX * stature;
      const fy = y - z + pose.pelvisY * stature;

      const torsoRad = (pose.upper_body * Math.PI) / 180;
      const cosT = Math.cos(torsoRad), sinT = Math.sin(torsoRad);
      const waistBX = parts.upper_body.bindWorld[0] * stature;
      const waistBY = parts.upper_body.bindWorld[1] * stature;

      for (const boneName of ["back_leg", "front_leg", "upper_body", "head"]) {
        const part = parts[boneName];
        if (!part) continue;
        let bx = part.bindWorld[0] * stature;
        let by = part.bindWorld[1] * stature;
        let deg = pose[boneName] ?? 0;
        if (boneName === "head") {
          const rx = bx - waistBX, ry = by - waistBY;
          bx = waistBX + rx * cosT - ry * sinT;
          by = waistBY + rx * sinT + ry * cosT;
          deg += pose.upper_body * 0.55;
        }
        const jx = fx + f.face * bx;
        const jy = fy + by;
        const pw = part.worldSize[0] * stature;
        const ph = part.worldSize[1] * stature;
        const lx0 = -part.jointLocal[0] * pw;
        const lx1 = lx0 + pw;
        const ly0 = -part.jointLocal[1] * ph;
        const ly1 = ly0 + ph;

        const rad = (deg * Math.PI) / 180;
        const c = Math.cos(rad), s = Math.sin(rad);
        const corner = (lx, ly) => {
          const rx = lx * c - ly * s;
          const ry = lx * s + ly * c;
          return [
            (jx + f.face * rx) * scale + matrix.e,
            (jy + ry) * scale + matrix.f
          ];
        };
        const [x0, y0] = corner(lx0, ly0);
        const [x1, y1] = corner(lx1, ly0);
        const [x2, y2] = corner(lx0, ly1);
        const [x3, y3] = corner(lx1, ly1);
        outCommands.push({
          image: img,
          srcRect: part,
          quad: [x0, y0, x1, y1, x2, y2, x3, y3],
          opacity,
          flash,
          tint
        });
      }
      return info;
    }

    // Crisp authored/articulated keypose frame from Texture Atlas
    const fr = productionReady ? authored : this.atlas.frames[info.pose]
      ?? (info.stage === "active" ? this.atlas.frames.action_main : this.atlas.frames.idle_0);
    const worldH = fr.worldH * stature;
    const worldW = (fr.w / Math.max(1, fr.h)) * worldH;
    const left = x - f.face * worldW * fr.pivot[0];
    const right = left + f.face * worldW;
    const bottom = y - z + worldH * (1 - fr.pivot[1]);
    const top = bottom - worldH;

    const sx0 = left * scale + matrix.e;
    const sx1 = right * scale + matrix.e;
    const sy0 = top * scale + matrix.f;
    const sy1 = bottom * scale + matrix.f;

    outCommands.push({
      image: img,
      srcRect: fr,
      quad: [sx0, sy0, sx1, sy0, sx0, sy1, sx1, sy1],
      opacity,
      flash,
      tint
    });
    return info;
  }
}
