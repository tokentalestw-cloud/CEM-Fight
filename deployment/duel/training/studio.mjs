import {locations} from '../astra/locations.mjs';
import {showModel} from "../astra/showcase.mjs";
import {depthPreview,largeHeads,pilotFor} from "./depth.mjs";
import {faceTile} from "./portrait.mjs";
import {productionManifest} from "./production-manifest.mjs";
import {configureTouchLayout} from "./control-layout.mjs";
import {createImpactHaptics} from "./impact.mjs";
import {createTouchSkillDisplay} from "./touch-skills.mjs";
import {GameLoop, FixedClock, phase} from "./engine.mjs";
import {profiles} from "./moves.mjs";
import {visuals} from "./animation-data.mjs";
import {InputManager} from "./input.mjs";
import {AudioManager, CameraController, EffectManager} from "./render.mjs";

const $ = id => document.getElementById(id);

// Keep viewport locked: prevent browser scroll/pinch-zoom outside scrollable drawers
const scrollable = target => target instanceof Element && target.closest("#alpha-setup,.lab-settings");
document.addEventListener("touchmove", event => {
  if (event.touches.length > 1 || !scrollable(event.target)) event.preventDefault();
}, {passive: false});
for (const type of ["gesturestart", "gesturechange"]) {
  document.addEventListener(type, event => event.preventDefault(), {passive: false});
}
addEventListener("scroll", () => { if (scrollX || scrollY) scrollTo(0, 0); });

const buttons = [...document.querySelectorAll("[data-action]")];
const updateTouchSkills = createTouchSkillDisplay($("touch"));
const skillIcons = {
  fire: ["◉", "∿", "✹"], impact: ["◆", "⌄", "✹"], metal: ["➤", "⟰", "⟡"], crystal: ["◇", "⬡", "❖"],
  plant: ["❧", "✿", "♧"], magnet: ["⟜", "⊕", "⟲"], memory: ["▣", "◫", "⟳"],
  electric: ["ϟ", "↯", "⟐"], molecule: ["⟗", "⊙", "⬢"]
};
const debugBoxes = ["hit", "hurt", "push", "projectile"];
const telemetry = $("lab-telemetry");
const input = new InputManager($("stick"), buttons);
const audio = new AudioManager();
const impactHaptics=createImpactHaptics();
const camera = new CameraController($("canvas"));
const clock = new FixedClock();

const snapshotCoords = (game, out) => {
  out.length = game.players.length;
  for (let i = 0; i < game.players.length; i++) {
    const p = game.players[i];
    if (!out[i]) out[i] = {x: p.x, y: p.y, z: p.z};
    else { out[i].x = p.x; out[i].y = p.y; out[i].z = p.z; }
    out[i].walkPhase = p.walkPhase; out[i].age = p.age; out[i].state = p.state;
  }
  return out;
};

const alphaMode = location.pathname.replace(/\/$/, "") === "/alpha";
const playable = id => Object.hasOwn(profiles, id) && !profiles[id].isBoss && !profiles[id].encounterOnly;
const roster = Object.keys(profiles).filter(playable).sort((a, b) => visuals[a].number.localeCompare(visuals[b].number));
for (const id of roster) {
  const prefix = profiles[id].isBoss ? "BOSS " : visuals[id].number + " ";
  $("character").append(new Option(prefix + profiles[id].name, id));
}

const urlParams = new URLSearchParams(location.search);
const rigCharacter=roster.find(id=>urlParams.get(visuals[id].number.toLowerCase()+"rig")==="1")??"xiang";
const rigSandbox=location.pathname.replace(/\/$/,"")==="/training" &&
  urlParams.get(visuals[rigCharacter].number.toLowerCase()+"rig")==="1";
const mastery = !alphaMode && (urlParams.has("mastery")||rigSandbox);
let updateRig;
const masterySource=$("mastery-source"), masteryRate=$("mastery-rate");
let masteryTime=0, stepPending=false, attackPending=false;
if(mastery){
  $("mastery").hidden=false;
  const installed=productionManifest[rigCharacter]?.Attack1;
  masterySource.querySelector('[value="production"]').disabled=!installed;
  masterySource.value=installed?"production":"legacy";
  $("mastery-status").textContent=installed ? "Attack1 新版已安裝" : "等待新版 Attack1 PNG";
  $("mastery-attack").onclick=()=>{attackPending=true;};
  $("mastery-step").onclick=()=>{ masteryRate.value="0"; stepPending=true; };
}
const initialP1 = mastery ? rigCharacter : playable(urlParams.get("p1")) ? urlParams.get("p1") : "xiang";
$("character").value = initialP1;

let game, effects, previous = [], previousTime = 0, stats, config = {}, paused = false, loading = false, started = false;
let selection = initialP1, mode = "versus", stage = "mode", stamp = 0, previewToken = 0;

function syncImpactPreferences() {
  if (effects && $("shake")) effects.shakeEnabled = $("shake").checked;
  if ($("hit-flash")) {
    camera.hitFlashEnabled = $("hit-flash").checked;
    if (effects) effects.flashEnabled = camera.hitFlashEnabled;
  }
}

document.addEventListener("visibilitychange",()=>{if(document.hidden)audio.music(false);});

let previewPainter,previewLoaded;
async function previewWardrobe(lineup){
  if(game.players!==lineup)return;
  const fighters=lineup.filter(f=>!f.enemyArt && (largeHeads || pilotFor(f.id)));
  for(const f of fighters)f.cosmetics??={};
  previewPainter??=import("../rig-review/duel-skins.mjs").then(m=>m.setupDuelSkins(camera));
  const paint=await previewPainter;
  if(game.players===lineup)await paint(fighters);
}

if(camera.astra&&!alphaMode){
  const maps=$("map-select"),sceneButton=document.createElement("button");
  sceneButton.id="vista";
  $("battle").append(sceneButton);
  for(const [map,[name]] of Object.entries(locations)){
    if(!Array.from(maps.options).some(o=>o.value===map))maps.add(new Option(name,map));
  }
  const initial=urlParams.get("map");
  if(Object.hasOwn(locations,initial))maps.value=initial;
  const switcher=document.createElement("nav"),name=document.createElement("strong");
  switcher.id="locations";
  switcher.setAttribute("aria-label","切換俯瞰場景");
  const cycle=(delta,label,arrow)=>{
    const button=document.createElement("button");
    button.type="button";button.textContent=arrow;button.setAttribute("aria-label",label);
    button.onclick=()=>{
      maps.selectedIndex=(maps.selectedIndex+delta+maps.length)%maps.length;
      maps.dispatchEvent(new Event("change"));button.blur();
    };
    return button;
  };
  switcher.append(cycle(-1,"上一個場地","‹"),name,cycle(1,"下一個場地","›"));
  $("battle").append(switcher);
  let debugBefore=false;
  const setVista=value=>{
    if(value&&!paused)debugBefore=$("debug").checked;
    if(!value&&paused)$("debug").checked=debugBefore;
    camera.astra.vista=paused=value;
    name.textContent=locations[maps.value][0];
    sceneButton.textContent=paused?"進入戰鬥  ›":"俯瞰場地";
    document.body.classList.toggle("vista",paused);
    if(paused){$("debug").checked=false;document.querySelector(".lab-settings").open=false;}
    input.clear();
  };
  sceneButton.onclick=()=>{setVista(!paused);sceneButton.blur();};
  maps.addEventListener("change",()=>setVista(paused));
  setVista(urlParams.get("vista")==="1");
}

function reset() {
  input.clear();
  const chosen = $("character").value;
  const oppMode = $("opponent").value;
  const p2 = urlParams.get("p2");
  const baseCfg = !alphaMode && playable(p2) ? {...config, lineup: [chosen, p2]} : config;
  game = new GameLoop(chosen, baseCfg);
  game.map = alphaMode ? (config.map ?? "lawn") : ($("map-select")?.value ?? "lawn");
  camera.resize();
  previewLoaded=camera.preloadLineup(game.players, game.map);
  if(!camera.astra && depthPreview && !rigSandbox && !mastery){
    previewLoaded=Promise.all([previewLoaded,previewWardrobe(game.players).catch(()=>{})]);
  }
  game.opponent = oppMode;
  camera.damageBars.clear();
  effects = new EffectManager();
  syncImpactPreferences();
  stats = {damage: 0, maxCombo: 0, move: null, skill: 0, inputs: [], comboEnd: -1000};
  snapshotCoords(game, previous);
  window.__cemEngine3 = {game, camera, effects, input, reset};
}

for (const id of ["character", "opponent"]) {
  $(id).addEventListener("change",()=>{
    $(id).blur();
    if(id==="character"&&rigSandbox&&playable($(id).value)&&$(id).value!==rigCharacter){
      const next=new URL(location.href);
      for(const character of roster)next.searchParams.delete(visuals[character].number.toLowerCase()+"rig");
      next.searchParams.set(visuals[$(id).value].number.toLowerCase()+"rig","1");
      location.assign(next);
      return;
    }
    if(!alphaMode)reset();
  });
}
$("map-select")?.addEventListener("change", () => {
  $("map-select").blur();
  if (game && !alphaMode) game.map = $("map-select").value;
});
for (const id of ["health", "energy", "shake", "debug", ...debugBoxes.map(key => "show-" + key)]) {
  $(id)?.addEventListener("change", () => {
    $(id).blur();
    syncImpactPreferences();
  });
}
$("reset").onclick = () => { $("reset").blur(); if (!alphaMode) reset(); };

const preferences = ["quality", "sound", "haptics", "music", "joystick", "shake", "hit-flash"];
for (const id of preferences) {
  const control = $(id);
  if (!control) continue;
  const checkbox = control.type === "checkbox";
  try {
    const saved = localStorage.getItem("cem.alpha." + id);
    if (saved === null && ["shake","hit-flash"].includes(id) && matchMedia("(prefers-reduced-motion: reduce)").matches) control.checked = false;
    if (saved !== null) {
      if (checkbox) control.checked = saved === "true";
      else control.value = saved;
    }
  } catch {}
  control.addEventListener("change", () => {
    try { localStorage.setItem("cem.alpha." + id, checkbox ? control.checked : control.value); } catch {}
    syncImpactPreferences();
  });
}

const joystick = () => {
  input.floating = $("joystick").value === "float";
  $("stick-zone").classList.toggle("floating", input.floating);
};
$("joystick").addEventListener("change", joystick);
joystick();

const quality = () => camera.setQuality(+$("quality").value);

$("quality").addEventListener("change", quality);
quality();
configureTouchLayout($("touch"),$("settings"));

addEventListener("pointerdown", () => audio.unlock(), {once: true});
addEventListener("keydown", () => audio.unlock(), {once: true});

function panel(message, {resume = false, retry = false, exit = false} = {}) {
  $("match-message").textContent = message;
  $("match-panel").hidden = !message;
  $("match-stats").hidden = !retry;
  if (retry) {
    const seconds = Math.floor(game.tick / 60);
    const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    $("match-stats").textContent = `用時 ${time} · 造成傷害 ${stats.damage} · 最大連擊 ${stats.maxCombo}`;
  }
  $("resume").hidden = !resume;
  $("retry").hidden = !retry;
  $("exit-match").hidden = !exit;
}

function navigate(next) {
  stage = next;
  previewToken++;
  $("setup-title").textContent = {mode: "選擇對戰模式", roster: "選擇研究員", map: "選擇場地"}[next];
  $("alpha-modes").hidden = next !== "mode";
  $("alpha-roster").hidden = next !== "roster";
  $("alpha-maps").hidden = next !== "map";
  $("setup-back").hidden = next === "mode";
}

function showProfile(id) {
  selection = id;
  const p = profiles[id], area = $("alpha-profile");
  const difficulty = {fu: "中", sheng: "易", xiang: "中", qi: "難", xuan: "中", chi: "難", min: "難", wei: "中", yun: "難"}[id];
  area.replaceChildren();
  const preview = document.createElement("figure"), art = document.createElement("img"), caption = document.createElement("figcaption");
  art.src = "/duel/art/" + id + "_idle.png";
  art.alt = p.name + "全身原畫";
  caption.textContent = visuals[id].number + "  /  " + p.role;
  preview.append(art, caption);
  preview.className = "alpha-figure";
  area.append(preview);
  if(camera.astra)showModel(art,id);

  const bars = document.createElement("div");
  bars.className = "alpha-stats";
  for (const [label, value, max] of [["生命", p.hp, 600], ["能量", p.mp, 150], ["移速", p.speed, 320]]) {
    const row = document.createElement("label"), meter = document.createElement("meter");
    meter.max = max; meter.value = value;
    row.append(label + " " + value, meter);
    bars.append(row);
  }
  const title = document.createElement("h3");
  title.textContent = p.name + " · " + p.role;
  area.append(title);
  const metaP = document.createElement("p");
  metaP.textContent = `難度 ${difficulty} · 重量 ${p.mass}`;
  area.append(metaP, bars);

  const list = document.createElement("ul");
  p.labels.forEach((label, i) => {
    const li = document.createElement("li"), button = document.createElement("button");
    const key = ["skill1", "skill2", "awaken"][i], m = p.moves[key];
    button.type = "button";
    button.textContent = (skillIcons[m.tag]?.[i] ?? "✦") + " " + label;
    button.setAttribute("aria-label", "預覽" + label);
    button.onclick = () => {
      if(camera.astra)showModel(art,id,key);
      const ticket = ++previewToken;
      art.src = id === "xiang" ? `/duel/art/train-xiang-skill${i + 1}-strike.webp` : `/duel/art/${id}_action.png`;
      setTimeout(() => {
        if (ticket === previewToken && selection === id) art.src = `/duel/art/${id}_idle.png`;
      }, 650);
    };
    li.append(button, document.createTextNode(" " + p.skills[i]));
    list.append(li);
  });
  const passive = document.createElement("li");
  passive.textContent = p.passive[1] + " — " + p.passive[2];
  list.append(passive);
  area.append(list);
  area.style.setProperty("--accent", p.color);
  for (const button of $("alpha-cards").children) {
    button.setAttribute("aria-pressed", String(button.dataset.id === id));
  }
}

function begin() {
  const others = roster.filter(id => id !== selection);
  config = {
    mode,
    level: $("difficulty").value,
    map: config.map ?? "lawn",
    lineup: [selection, ...others.slice(0, mode === "versus" ? 1 : 3)]
  };
  $("character").value = selection;
  started = true; paused = false; loading = true;
  $("alpha-setup").hidden = true;
  $("battle").hidden = false;
  $("pause").hidden = false;
  $("arena-title").textContent = "Alpha 對戰";
  document.body.classList.add("alpha-live");
  reset();
  panel("正在預載戰鬥素材…");
  const ticket = ++stamp;
  previewLoaded.then(() => {
    if (ticket !== stamp) return;
    loading = false;
    panel("");
  });
}

if (alphaMode) {
  document.title = "CEM Fight｜Alpha 對戰";
  document.body.classList.add("alpha-mode");
  document.querySelector(".lab-settings summary").textContent = "遊戲設定";
  document.querySelector(".lab-settings section").setAttribute("aria-label", "遊戲設定");
  $("character").hidden = true;
  $("battle").hidden = true;
  $("alpha-setup").hidden = false;
  $("arena-title").textContent = "CEM Fight Alpha";
  for (const id of roster) {
    const b = document.createElement("button"), img = faceTile(id,profiles[id].color);
    b.dataset.id = id;
    const caption = document.createElement("span"), number = document.createElement("small");
    number.textContent = visuals[id].number;
    caption.append(number, profiles[id].name);
    b.style.setProperty("--accent", profiles[id].color);
    b.append(img, caption);
    b.onclick = () => showProfile(id);
    $("alpha-cards").append(b);
  }
  showProfile(selection);
  navigate("mode");
  document.querySelectorAll("[data-mode]").forEach(b => (b.onclick = () => { mode = b.dataset.mode; navigate("roster"); }));
  document.querySelectorAll("[data-map]").forEach(b => (b.onclick = () => { config.map = b.dataset.map; begin(); }));
  $("select-map").onclick = () => navigate("map");
  $("setup-back").onclick = () => navigate(stage === "map" ? "roster" : "mode");
  $("pause").onclick = () => {
    if (!started || loading || game.result !== null) return;
    paused = true;
    input.clear();
    $("pause").blur();
    document.body.classList.add("alpha-paused");
    panel("已暫停", {resume: true, exit: true});
  };
  $("resume").onclick = () => {
    $("resume").blur();
    paused = false;
    document.body.classList.remove("alpha-paused");
    document.querySelector(".lab-settings").open = false;
    panel("");
  };
  $("retry").onclick = begin;
  $("exit-match").onclick = () => {
    stamp++; started = false; paused = false;
    input.clear();
    $("battle").hidden = true; $("pause").hidden = true;
    document.body.classList.remove("alpha-paused");
    document.querySelector(".lab-settings").open = false;
    document.body.classList.remove("alpha-live");
    $("alpha-setup").hidden = false;
    navigate("mode");
  };
}
reset();
if(rigSandbox){
  if(urlParams.get("pilotMotion")==="1") $("rig-enable").checked=true;
  $("rig-sandbox").hidden=false;
  $("rig-sandbox").querySelector("legend").textContent=visuals[rigCharacter].number+" 動作沙盒";
  $("rig-apply").textContent="重置並試招";
  import("../rig-review/sandbox.mjs").then(({setupSandbox})=>setupSandbox({
    camera,character:rigCharacter,getGame:()=>game,reset,queueAttack:()=>{attackPending=true;},
    controls:{toggle:$("rig-enable"),compare:$("rig-compare"),view:$("rig-views"),status:$("rig-status"),
      scenario:$("rig-scenario"),apply:$("rig-apply"),opponent:$("opponent"),health:$("health"),
      wardrobe:{skin:$("rig-skin"),weapon:$("rig-weapon"),accessory:$("rig-accessory"),status:$("rig-skin-status")}}
  })).then(update=>{updateRig=update;}).catch(()=>{$("rig-status").textContent="原型載入失敗，使用原版";});
}

function render(now) {
  const active = !document.body.classList.contains("portrait-blocked") && !document.hidden && (!alphaMode || started);
  audio.music(active && !paused && !loading && game.result === null && $("music").checked);

  const step = () => {
    if (!active || paused || loading || (alphaMode && game.result !== null)) return;
    snapshotCoords(game, previous);
    game.freeHealth = !alphaMode && $("health").checked;
    game.freeEnergy = !alphaMode && $("energy").checked;
    const command = camera.readInput(input,0,$("debug").checked);
    if(mastery && attackPending){
      command.pressed.add("attack");
      attackPending=false;
    }
    if (command.pressed.size) {
      for (const act of command.pressed) stats.inputs.push(act);
      if (stats.inputs.length > 8) stats.inputs.splice(0, stats.inputs.length - 8);
    }
    if(mastery)game.players[0].legacyAnimation=masterySource.value==="legacy";
    const events = game.step(command);
    const f = game.players[0];
    const move = f.move ? f.moveKey : null;
    if (move !== stats.move && ["skill1", "skill2", "awaken"].includes(move)) stats.skill = 0;
    stats.move = move;
    stats.maxCombo = Math.max(stats.maxCombo, f.combo);

    for (let i = 0; i < events.length; i++) {
      const event = events[i];
      if (event.kind === "combo-end" && event.sourceSlot === 0) stats.comboEnd = game.tick;
      if (event.sourceSlot === f.slot && event.amount) {
        stats.damage += event.amount;
        if (["skill1", "skill2", "awaken"].includes(event.move)) stats.skill += event.amount;
      }
    }
    if(camera.astra) camera.astra.events(events,game.players);
    else effects.add(events, game.players);
    audio.muted = !$("sound").checked;
    audio.play(events);
    impactHaptics(events,f.slot,$("haptics").checked);
    if (alphaMode && game.result !== null) {
      panel(game.result === -1 ? "平手" : game.result === f.team ? "作戰勝利" : "作戰失敗", {retry: true, exit: true});
    }
  };
  let alpha;
  if(mastery){
    masteryTime+=previousTime?Math.min(100,now-previousTime)*Number(masteryRate.value):0;
    alpha=clock.advance(masteryTime,step);
    if(stepPending){stepPending=false;step();alpha=1;}
    game.players[0].legacyAnimation=masterySource.value==="legacy";
    if(masteryRate.value==="0")alpha=1;
  }else alpha=clock.advance(now,step,camera.astra?.rate);

  const f = game.players[0];
  updateTouchSkills(profiles[f.id], f.cooldown, f.energy, 60,f,game.tick);

  const debug = $("debug").checked;
  const options = debug ? {
    hit: $("show-hit").checked,
    hurt: $("show-hurt").checked,
    push: $("show-push").checked,
    projectile: $("show-projectile").checked
  } : null;
  telemetry.hidden = true;
  if ($("debug-options").hidden === debug) $("debug-options").hidden = !debug;

  if (debug) {
    const canvas = $("canvas");
    canvas.dataset.state = f.state;
    canvas.dataset.x = String(Math.round(f.x));
    canvas.dataset.z = String(Math.round(f.z));
    canvas.dataset.combo = String(f.combo);
    canvas.dataset.tick = String(game.tick);
  }

  game.displayDamage = stats.damage;
  game.comboNotice = game.tick - stats.comboEnd < 45;

  if (active) {
    const elapsed = previousTime ? (now - previousTime) / 1000 : 1 / 60;
    if (!loading && !paused) camera.observeFrame(elapsed);
    camera.draw(game, previous, alpha, Math.min(0.05, Math.max(0.001, elapsed)), options, effects);
    updateRig?.(f);
    if(mastery){
      const clip=camera.animation(f.id,f.enemyArt).debugInfo(f);
      const availability=rigSandbox ? "沙盒試斬 · " : productionManifest.xiang?.Attack1 ? "" : "等待新版 PNG · ";
      const text=`${availability}${clip.state} · ${clip.stage} · ${clip.frameIndex+1}/${clip.frameCount}`;
      if($("mastery-status").textContent!==text)$("mastery-status").textContent=text;
    }
  }
  previousTime = now;
  requestAnimationFrame(render);
}
requestAnimationFrame(render);
