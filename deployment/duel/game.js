import {campusDialogue} from "./training/campus-dialogue.mjs";
import {poseAge} from './astra/impact.mjs';
import {showModel} from "./astra/showcase.mjs";
import {largeHeads} from "./training/depth.mjs";
import {faceTile} from "./training/portrait.mjs";
import {createBattleStats,recordBattleEvents} from "./training/battle-results.mjs";
import {renderBattleResult} from "./training/battle-results-view.mjs";
import {predictedOffset,smoothPosition} from "./training/network-motion.mjs";
import {wardrobePreferenceKey} from "./rig-review/skins.mjs";
import {configureTouchLayout} from "./training/control-layout.mjs";
import {createImpactHaptics} from "./training/impact.mjs";
import {createTouchSkillDisplay} from "./training/touch-skills.mjs";
// CEM Fight — Combat Engine 3.0 Unified Solo Campaign & Online Room-Code Duel Client
// Drives Solo Campaign directly on the 60Hz client-side Combat Engine 3.0,
// and renders Online Room-Code Duels through the same CameraController, Skeletal/Atlas Animator & 4-Stage VFX System
// with automatic WebSocket disconnect recovery (rejoin token).

import {GameLoop, FixedClock, bounds} from "./training/engine.mjs";
import {profiles as kitProfiles, soloWaveRoster} from "./training/moves.mjs";
import {visuals} from "./training/animation-data.mjs";
import {InputManager} from "./training/input.mjs";
import {AudioManager, CameraController, EffectManager} from "./training/render.mjs";
import {CH2_STAGES, CHAPTER2_META} from "./training/chapter2-data.mjs";
import {TAICHUNG} from './training/taichung.mjs';
import {MIAOLI} from "./training/miaoli.mjs";
import {isTaichungUnlocked,clearTaichung,isMiaoliUnlocked,clearMiaoli,loadCampaignProgress, markChapter1Cleared, markChapter1StageCleared, isChapter1StageUnlocked, markChapter2StageCleared, isChapter2StageUnlocked, isBetaDebugEnabled} from "./training/chapter2-progress.mjs";
import {Chapter2MusicEngine} from "./training/chapter2-audio.mjs";

const $ = id => document.getElementById(id);
const inMatch = () => !$("room")?.hidden;

// Lock viewport against browser pan/zoom during combat
document.addEventListener("touchmove", event => {
  if ((inMatch() && !event.target.closest?.("#battle-result")) || event.touches.length > 1) event.preventDefault();
}, {passive: false});
for (const type of ["gesturestart", "gesturechange"]) {
  document.addEventListener(type, event => event.preventDefault(), {passive: false});
}
addEventListener("scroll", () => { if (inMatch() && (scrollX || scrollY)) scrollTo(0, 0); });

const solo = location.pathname.replace(/\/$/, "") === "/solo";
const betaDebug = isBetaDebugEnabled();
const urlParams = new URLSearchParams(location.search);
const stageFromUrl=Math.max(0,Math.min(5,Math.trunc(urlParams.get("stage"))||0));
const selectedStages=Array(5).fill(stageFromUrl);
let selectedChapter=[2,3,4].includes(Number(urlParams.get("chapter")))?Number(urlParams.get("chapter")):1;
function unlocked(i,p){
  switch(selectedChapter){
    case 1:return isChapter1StageUnlocked(i,p);
    case 2:return isChapter2StageUnlocked(i,p,betaDebug);
    case 3:return isMiaoliUnlocked(i,p);
    case 4:return isTaichungUnlocked(i,p);
  }
}
let campaignProgress = loadCampaignProgress();
let campaignStep="character", confirmedFighter=null;
const ch2Music = new Chapter2MusicEngine();

function renderCampaignSelector() {
  if (!solo||campaignStep!=="stage") return;
  campaignProgress=loadCampaignProgress();
  const ch1=selectedChapter===1,ml=selectedChapter===3,tc=selectedChapter===4;
  const allowed=i=>unlocked(i,campaignProgress);
  let selected=selectedStages[selectedChapter];
  if(!allowed(selected))selected=0;
  $("campaign-panel").hidden=false;
  for(const i of [1,2,3,4]){
    const tab=$("tab-ch"+i);
    tab.classList.toggle("active",i===selectedChapter);
    tab.setAttribute("aria-selected",String(i===selectedChapter));
    $("ch"+i+"-pane").hidden=i!==selectedChapter;
  }
  $("create").disabled=!allowed(0);
  if($("create").disabled)$("create").textContent=tc?"通關第三章後開放":"通關第二章後開放";
  $("tc-hint").textContent="擊敗桐雪石虎王後開放台中篇";
  $("ch4-progress-badge").textContent="進度 "+campaignProgress.ch4ClearedStages.length+"/6";
  $("ml-hint").textContent="擊敗第二章天晶總裁，解鎖苗栗篇";
  $("ch3-progress-badge").textContent="進度 "+campaignProgress.ch3ClearedStages.length+"/6";
  $("ch2-beta-debug").hidden=!betaDebug;
  $("heading").textContent="單人闖關 · 第"+" 一二三四"[selectedChapter]+"章";
  document.title="CEM FIGHT｜"+$("heading").textContent;
  $("status").textContent="左右滑動瀏覽關卡，選擇已解鎖關卡出擊。";
  const ch1Cleared=campaignProgress.ch1Cleared?6:campaignProgress.ch1ClearedStages.length;
  $("ch1-progress-badge").textContent="進度 "+ch1Cleared+"/6";
  $("ch2-progress-badge").textContent="進度 "+campaignProgress.ch2ClearedStages.length+"/6";
  const stages=tc?TAICHUNG:ml?MIAOLI:ch1?soloWaveRoster.map((st,i)=>({index:i,id:st.stage,code:"1-"+(i+1),nameZh:st.stageTitle,nameEn:i===5?"Final Boss · HY":"清華校園",isBoss:i===5})):CH2_STAGES;
  const grid=$("ch"+selectedChapter+"-stage-grid");
  grid.replaceChildren();
  function selectStage(index){
    if(!allowed(index))return;
    selected=index;
    selectedStages[selectedChapter]=index;
    for(const card of grid.children){
      const active=Number(card.dataset.stageIndex)===index;
      card.classList.toggle("selected",active);
      card.setAttribute("aria-pressed",String(active));
    }
    if(ml||tc)$(ml?"ml-hint":"tc-hint").textContent=stages[index].nameEn+" · "+stages[index].introText;
    $("create").textContent="進入 "+stages[index].code+" "+stages[index].nameZh;
  }
  for(const stage of stages){
    const unlocked=allowed(stage.index);
    const cleared=ch1?(campaignProgress.ch1Cleared||campaignProgress.ch1ClearedStages.includes(stage.index)):campaignProgress["ch"+selectedChapter+"ClearedStages"].includes(stage.id);
    const card=document.createElement("button");
    card.type="button";card.className="ch2-card"+(stage.isBoss?" boss":"");
    card.disabled=!unlocked;card.dataset.stageIndex=String(stage.index);
    const badge=!unlocked?"未解鎖":cleared?"✓ 已通關":stage.isBoss?"★ BOSS":"可挑戰";
    card.innerHTML=`<img src="/duel/art/arenas/${stage.id}.webp" alt="" loading="lazy"><span class="ch2-badge ${!unlocked?"locked":cleared?"clear":stage.isBoss?"boss":""}">${badge}</span><div class="ch2-card-body"><div class="ch2-card-title">${stage.code} ${stage.nameZh}</div><div class="ch2-card-meta">${stage.nameEn}</div></div>`;
    card.onclick=()=>selectStage(stage.index);
    grid.append(card);
  }
  selectStage(selected);
  for(const button of grid.parentElement.querySelectorAll("[data-scroll]"))button.onclick=()=>grid.scrollBy({left:Number(button.dataset.scroll)*Math.max(150,grid.clientWidth*.75),behavior:"smooth"});
  requestAnimationFrame(()=>{const card=grid.children[selected];if(card&&!grid.closest("[hidden]"))grid.scrollLeft=Math.max(0,card.offsetLeft-grid.children[0].offsetLeft);});
}

if (solo) {
  document.body.classList.add("solo-campaign");
  $("join-row").hidden = true;
  $("stage-row").hidden = true;
  $("copy").hidden = true;
  $("tab-ch4").onclick=()=>{selectedChapter=4;renderCampaignSelector();};
  $("tab-ch1").onclick = () => { selectedChapter = 1; renderCampaignSelector(); };
  $("tab-ch3").onclick=()=>{selectedChapter=3;renderCampaignSelector();};
  $("tab-ch2").onclick = () => { selectedChapter = 2; renderCampaignSelector(); };
}

// Populate researcher selector in canonical R01..R09 order
const rosterIds = Object.keys(kitProfiles)
  .filter(id => !kitProfiles[id].isBoss && !kitProfiles[id].encounterOnly)
  .sort((a, b) => visuals[a].number.localeCompare(visuals[b].number));
for (const id of rosterIds) {
  $("fighter").append(new Option(`${visuals[id].number} ${kitProfiles[id].name} — ${kitProfiles[id].role}`, id));
}
$("fighter").value = "xiang";
if(solo){
  const picker=$("campaign-fighters");
  $("fighter").hidden=true;$("fighter-label").hidden=true;
  function syncFighter(){
    const id=$("fighter").value,p=kitProfiles[id];
    if(!rosterIds.includes(id))return;
    for(const button of picker.querySelectorAll("button")){
      const selected=button.dataset.fighter===id;
      const tile=button.querySelector(".researcher-face");
      if(tile){tile.style.visibility="";if(selected)showModel(tile,id);}
      button.classList.toggle("selected",selected);button.setAttribute("aria-pressed",String(selected));
    }
    $("campaign-character-detail").textContent=p.name+" · "+p.role+" ｜ HP "+p.hp+" · 氣 "+p.mp+" ｜ "+p.labels.join(" / ");
    $("campaign-confirm").disabled=false;
    $("campaign-confirm").textContent="確認 "+p.name+"・選擇關卡 ›";
  }
  for(const id of rosterIds){
    const button=document.createElement("button");
    button.type="button";button.dataset.fighter=id;
    const img=faceTile(id,kitProfiles[id].color);
    button.style.setProperty("--tone",kitProfiles[id].color);button.dataset.number=visuals[id].number;
    const label=document.createElement("strong");label.textContent=kitProfiles[id].name;
    const role=document.createElement("small");role.textContent=kitProfiles[id].role;
    button.append(img,label,role);
    button.addEventListener("click",()=>{$("fighter").value=id;$("fighter").dispatchEvent(new Event("change",{bubbles:true}));});
    picker.append(button);
  }
  $("fighter").addEventListener("change",syncFighter);
  function showCharacters(){
    campaignStep="character";confirmedFighter=null;
    $("lobby").dataset.campaignStep="character";
    $("campaign-character").hidden=false;$("campaign-confirm").hidden=false;
    $("campaign-panel").hidden=true;$("create").hidden=true;
    $("heading").textContent="單人闖關 · 選擇角色";
    $("status").textContent="步驟 1 / 2 · 選擇研究員後確認，接著選擇關卡。";
    syncFighter();
  }
  $("campaign-confirm").onclick=()=>{
    const id=$("fighter").value;if(!rosterIds.includes(id))return;
    confirmedFighter=id;campaignStep="stage";
    $("lobby").dataset.campaignStep="stage";
    $("campaign-character").hidden=true;$("campaign-confirm").hidden=true;
    $("create").hidden=false;
    $("campaign-selected-name").textContent="出戰： "+kitProfiles[id].name+" · "+kitProfiles[id].role;
    renderCampaignSelector();
  };
  $("campaign-back").onclick=showCharacters;
  showCharacters();
}

if (!solo) {
const identity=document.createElement("aside");
identity.className="lobby-identity";
$("lobby").prepend(identity);
function previewResearcher(){
  const id=$("fighter").value, profile=kitProfiles[id];
  identity.style.setProperty("--tone",profile.color);
  const tag=document.createElement("strong");
  tag.textContent=visuals[id].number+"  /  "+profile.name;
  identity.replaceChildren(faceTile(id,profile.color),tag);
  showModel(identity.firstElementChild,id);
}
$("fighter").addEventListener("change",previewResearcher);
previewResearcher();
}

const actionButtons = [...document.querySelectorAll("#touch [data-action]")];
const updateTouchSkills = createTouchSkillDisplay($("touch"));
const input = new InputManager($("stick"), actionButtons);
configureTouchLayout($("touch"));
try {input.floating=localStorage.getItem("cem.alpha.joystick")==="float";}catch{}
$("stick-zone").classList.toggle("floating",input.floating);
const audio = new AudioManager();
const impactHaptics=createImpactHaptics();
let hapticsEnabled=true, musicEnabled=true;
try { hapticsEnabled=localStorage.getItem("cem.alpha.haptics") !== "false"; musicEnabled=localStorage.getItem("cem.alpha.music") !== "false"; } catch {}
const camera = new CameraController($("arena"));
let effects = new EffectManager();
const clock = new FixedClock();
const dialogue=solo?campusDialogue($("campus-talk"),kitProfiles,closing=>{
  input.clear();
  // Do not reset the accumulator inside a fixed step that opens the next scene.
  if(closing){
    clock.previous=null;
    clock.accumulator=0;
  }
}):null;

try {
  const savedJoystick = localStorage.getItem("cem.alpha.joystick");
  input.floating = savedJoystick === "float";
  $("stick-zone").classList.toggle("floating", input.floating);
  const savedQuality = localStorage.getItem("cem.alpha.quality");
  if (savedQuality) camera.setQuality(+savedQuality);
  const savedFlash = localStorage.getItem("cem.alpha.hit-flash");
  if (savedFlash !== null) camera.hitFlashEnabled = effects.flashEnabled = savedFlash === "true";
  const savedShake = localStorage.getItem("cem.alpha.shake");
  if (savedShake !== null) effects.shakeEnabled = savedShake === "true";
} catch {}

addEventListener("pointerdown", () => audio.unlock(), {once: true});
addEventListener("keydown", () => audio.unlock(), {once: true});

let debugEnabled = false;
addEventListener("keydown", e => {
  if (e.code === "F3") {
    e.preventDefault();
    debugEnabled = !debugEnabled;
  } else if ((e.code === "Space" || e.code === "Enter") && soloActive && soloGame?.bossIntroTicks > 0) {
    e.preventDefault();
    soloGame.skipBossIntro();
  }
});

function updateSkillButtons(charId, cooldownSecMap, currentEnergy, fighter=null, tick=0) {
  updateTouchSkills(kitProfiles[charId] ?? kitProfiles.xiang, cooldownSecMap, currentEnergy,1,fighter,tick);
}

// ============================================================================
// 1. SOLO CAMPAIGN MODE — Powered Directly by Client-Side 60Hz Combat Engine 3.0
// ============================================================================
let soloGame = null;
let soloPrev = [];
let soloActive = false;
let battleStats=createBattleStats(), countedDefeats=new WeakSet(), settlement=null, duelStartTick=null;

function resetSettlement(){
  settlement=null;battleStats=createBattleStats();duelStartTick=null;
  $("battle-result").hidden=true;
}
function showSettlement(outcome,hero,context,{next=false,duel=false}={}){
  if(settlement)return;
  settlement={next,duel};input.clear();
  const root=$("battle-result");
  renderBattleResult(root,{outcome,hero,context,name:kitProfiles[hero?.id]?.name,stats:battleStats,duel});
  const nextButton=$("result-continue");
  const retryButton=$("result-retry");
  nextButton.hidden=!next;
  retryButton.hidden=duel;
  $("touch").hidden=true;
  root.hidden=false;
  (next?nextButton:duel?$("result-exit"):retryButton).focus({preventScroll:true});
}
$("result-continue").onclick=()=>{
  if(!settlement?.next)return;
  resetSettlement();input.clear();$("touch").hidden=false;
};
$("result-retry").onclick=()=>{if(soloGame)startSoloCampaign(soloGame.soloStageIndex);};
$("result-exit").onclick=()=>{if(solo)leaveSoloCampaign();else leaveDuelRoom();};

function snapCoords(players, out) {
  out.length = players.length;
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (!out[i]) out[i] = {x: p.x, y: p.y, z: p.z};
    else { out[i].x = p.x; out[i].y = p.y; out[i].z = p.z; }
    out[i].walkPhase = p.walkPhase; out[i].age = p.age; out[i].state = p.state;
  }
}

async function startSoloCampaign(overrideStageIndex = null) {
  input.clear();
  ch2Music.stop();
  if(campaignStep!=="stage"||!confirmedFighter)return;
  const heroId = confirmedFighter;
  const stageIdx=overrideStageIndex??selectedStages[selectedChapter];
  if(!unlocked(stageIdx,loadCampaignProgress()))return;
  soloActive=false; resetSettlement(); countedDefeats=new WeakSet();
  const debugPhaseVal = betaDebug && $("ch2-debug-phase")?.value ? Number($("ch2-debug-phase").value) : null;
  const campaign = new GameLoop(heroId, {
    mode: "solo",
    level: "normal",
    chapter: selectedChapter,
    stageIndex: stageIdx,
    allowChapter1StageSelect: selectedChapter===1,
    debugBossPhase: debugPhaseVal
  });
  soloGame = campaign;
  effects = new EffectManager();
  effects.flashEnabled = camera.hitFlashEnabled;
  try {
    const savedShake = localStorage.getItem("cem.alpha.shake");
    if (savedShake !== null) effects.shakeEnabled = savedShake === "true";
  } catch {}
  camera.damageBars.clear();
  $("lobby").hidden = true;
  $("room").hidden = false;
  $("touch").hidden = false;
  $("keys").hidden = false;
  $("retry-stage").hidden = true;
  $("skip-intro").hidden = !(campaign.bossIntroTicks > 0);
  const totalStages = campaign.campaignStages.length;
  $("roomCode").textContent = `${campaign.soloStageIndex + 1}/${totalStages} ${soloGame.stageTitle}`;
  $("status").textContent = soloGame.chapter >= 2
    ? (soloGame.stageIntroText || "")
    : (soloGame.isBossStage ? "⚠ 第一章最終首領「HY」登場！" : "");
  setTimeout(() => { if (soloActive && soloGame === campaign && soloGame?.result === null) $("status").textContent = ""; }, 2600);
  camera.resize();
  dialogue.show(campaign,true);
  await Promise.all([
    camera.preloadLineup(campaign.players, campaign.map),
    !camera.astra && camera.harmony41 ? preparePreviewOutfit(campaign.players[0]) : Promise.resolve()
  ]);
  if (soloGame !== campaign) return;
  snapCoords(campaign.players, soloPrev);
  soloActive = true;
  dialogue.loaded();
  window.__cemEngine3 = {game: soloGame, camera, effects, input};
}

let previewPainter;
async function preparePreviewOutfit(fighter) {
  try {
    const key=wardrobePreferenceKey(fighter.id);
    if(!key)return;
    let saved;
    try{saved=JSON.parse(localStorage.getItem(key));}catch{}
    fighter.cosmetics=saved && typeof saved==="object" ? saved : {};
    previewPainter ??= import("./rig-review/duel-skins.mjs").then(({setupDuelSkins})=>setupDuelSkins(camera));
    const update=await previewPainter;
    await update([fighter]);
  } catch {
    // The original atlas continues to render if cosmetic assets cannot load.
  }
}

function leaveSoloCampaign() {
  dialogue.close();
  resetSettlement();
  input.clear();
  audio.music(false);
  ch2Music.stop();
  soloActive = false;
  soloGame = null;
  $("room").hidden = true;
  $("touch").hidden = true;
  $("keys").hidden = true;
  $("skip-intro").hidden = true;
  $("retry-stage").hidden = true;
  $("lobby").hidden = false;
  renderCampaignSelector();
}

$("skip-intro").onclick = () => {
  if (soloGame?.bossIntroTicks > 0) soloGame.skipBossIntro();
};
$("retry-stage").onclick = () => {
  if (soloGame) startSoloCampaign(soloGame.soloStageIndex);
};

// ============================================================================
// 2. ONLINE DUEL MODE — Room-Code WebSocket + Auto Reconnect + Engine 3.0 Renderer
// ============================================================================
let socket = null;
let netSession = null; // {code, slot, token, character, stageKey}
let reconnecting = false, reconnectAttempts = 0;
let netGameView = null;
let netPrev = [];
let displayPositions=[], lastDuelCommand=null;
let lastNetSendAt = 0, lastSnapshotAt=0, snapshotInterval=1000/60;
const networkStats = {rtt:null, snapshotGap:null, bufferedBytes:0, deferredInputs:0};
let probeSequence=0, pendingProbe=null, lastProbeAt=0;
function resetNetworkStats() {
  Object.assign(networkStats,{rtt:null,snapshotGap:null,bufferedBytes:0,deferredInputs:0});
  displayPositions=[]; lastDuelCommand=null;
  pendingProbe=null; lastProbeAt=0; lastNetSendAt=0; lastSnapshotAt=0; snapshotInterval=1000/60;
  const badge=$("netQuality");
  if(badge){badge.hidden=true;badge.textContent="";}
}
function updateNetworkBadge() {
  const badge=$("netQuality");
  if(!badge)return;
  badge.hidden=false;
  badge.textContent=networkStats.rtt===null?"Ping —":`Ping ${Math.round(networkStats.rtt)} ms`;
  badge.title=`快照間隔 ${Math.round(networkStats.snapshotGap??0)} ms · 待送 ${networkStats.bufferedBytes} B`;
}
if(!solo)window.__cemNetwork=networkStats;

function mapServerFighterToEngine(sf, slot, prevF, tick) {
  const id = kitProfiles[sf.character] ? sf.character : "xiang";
  const speed = Math.abs(sf.vx ?? 0);
  let state = "Idle";
  let move = null;
  let moveKey = null;
  let age = prevF ? prevF.age + 1 : 0;

  if (sf.hp <= 0) {
    state = "Defeat";
  } else if (sf.hit) {
    state = sf.z > 6 ? "Launch" : "HitHeavy";
  } else if (sf.skill) {
    moveKey = sf.skill;
    state = {skill1: "Skill1", skill2: "Skill2", awaken: "Skill3"}[sf.skill] ?? "Skill1";
    move = kitProfiles[id].moves[moveKey];
  } else if (sf.attack) {
    const chainStep = ((sf.combo ?? 1) - 1) % 3;
    moveKey = ["Attack1", "Attack2", "Attack3"][Math.max(0, chainStep)];
    state = moveKey;
    move = kitProfiles[id].moves[moveKey];
  } else if (sf.dash) {
    state = "Dodge";
  } else if (sf.guard) {
    state = "GuardLoop";
  } else if (sf.z > 4) {
    state = (sf.vz ?? 0) >= 0 ? "JumpRise" : "JumpFall";
  } else if (sf.moving || speed > 18) {
    state = speed > 240 ? "RunLoop" : "Walk";
  }

  if (sf.combatState) {
    state=sf.combatState;
    age=sf.combatAge;
    moveKey=sf.moveKey;
    move=kitProfiles[id].moves[moveKey] ?? null;
  }

  if (!sf.combatState && (!prevF || prevF.state !== state)) {
    age = move ? move.start : 0;
  }

  const walkPhase = sf.walkPhase ?? ((prevF?.walkPhase ?? 0) + (sf.moving ? 0.24 : 0));
  return {
    id,
    displayName: kitProfiles[id]?.name ?? id,
    enemyArt: null,
    visualScale: 1,
    slot,
    team: slot,
    x: sf.x,
    y: sf.y,
    z: sf.z ?? 0,
    vx: sf.vx ?? 0,
    vy: sf.vy ?? 0,
    vz: sf.vz ?? 0,
    face: sf.facing ?? (slot === 0 ? 1 : -1),
    hp: sf.hp,
    maxHp: sf.maxHp ?? kitProfiles[id].hp,
    guard: sf.guardValue ?? (sf.guard ? 85 : 100),
    energy: sf.energy ?? 100,
    maxEnergy: sf.maxEnergy ?? 100,
    state,
    age,
    move,
    moveKey,
    freeze: sf.freeze ?? 0,
    invul: sf.invul ?? (sf.dash ? 6 : 0),
    immobilizedUntil: sf.immobilizedUntil ?? 0,
    bindKind: sf.bindKind ?? null,
    bindArt: sf.bindArt ?? null,
    bindArtStart: sf.bindArtStart ?? 0,
    shieldUntil: sf.shieldUntil ?? 0,
    shieldArt: sf.shieldArt ?? null,
    defenseWeakUntil: sf.defenseWeakUntil ?? 0,
    queued: new Map(),
    combo: sf.combo ?? 0,
    cooldown: sf.cooldowns ?? {skill1: 0, skill2: 0, awaken: 0},
    walkPhase
  };
}

const cosmeticSandbox = !solo && new URLSearchParams(location.search).get("cosmetics") === "1";
let cosmeticPainter, lastAppearance=[];
const defaultOutfit=Object.freeze({});

function renderDuelCosmetics(fighters) {
  if ((!cosmeticSandbox && !largeHeads) || !fighters.some(fighter => fighter.cosmetics)) return;
  // Server snapshots repeat player appearance far more often than it changes.
  if(lastAppearance.length===fighters.length && fighters.every((f,i)=>{
    const prev=lastAppearance[i],a=prev.outfit,b=f.cosmetics;
    return prev.slot===f.slot && prev.id===f.id && !!a===!!b &&
      a?.skin===b?.skin && a?.weapon===b?.weapon && a?.accessory===b?.accessory;
  }))return;
  lastAppearance=fighters.map(f=>({id:f.id,slot:f.slot,outfit:f.cosmetics}));
  cosmeticPainter ??= import("./rig-review/duel-skins.mjs").then(({setupDuelSkins}) => setupDuelSkins(camera));
  cosmeticPainter.then(update => update(fighters)).catch(() => {});
}

function connectDuelSocket(initialPayload) {
  lastAppearance=[];
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  const ws = new WebSocket(`${proto}//${location.host}/duel/ws`);
  socket = ws;
  resetNetworkStats();

  ws.addEventListener("open", () => {
    let cosmetics;
    const preferenceKey=wardrobePreferenceKey(initialPayload.character);
    if (cosmeticSandbox && preferenceKey) {
      try { cosmetics = JSON.parse(localStorage.getItem(preferenceKey)); } catch {}
    }
    ws.send(JSON.stringify({...initialPayload, cosmetics}));
  });

  ws.addEventListener("message", ev => {
    if (socket !== ws) return;
    let msg;
    try { msg = JSON.parse(ev.data); } catch { return; }

    if (msg.type === "pong") {
      if(pendingProbe && msg.id===pendingProbe.id){
        const rtt=performance.now()-pendingProbe.at;
        networkStats.rtt=networkStats.rtt===null?rtt:networkStats.rtt*.7+rtt*.3;
        pendingProbe=null;updateNetworkBadge();
      }
      return;
    }
    if (msg.type === "error") {
      $("status").textContent = msg.message || "連線發生錯誤";
      if (reconnecting) {
        reconnecting = false;
        leaveDuelRoom(msg.message || "無法恢復連線");
      }
      return;
    }

    if (msg.type === "room") {
      reconnecting = false; reconnectAttempts = 0;
      input.clear();
      const charId = kitProfiles[$("fighter").value] ? $("fighter").value : "xiang";
      netSession = {
        code: msg.code,
        slot: msg.slot,
        token: msg.token ?? netSession?.token ?? "",
        character: charId,
        stageKey: msg.stageKey ?? "lawn"
      };
      $("lobby").hidden = true;
      $("room").hidden = false;
      $("touch").hidden = false;
      $("keys").hidden = false;
      $("roomCode").textContent = `房號 ${msg.code}`;
      $("status").textContent = msg.rejoined
        ? "已成功恢復連線！"
        : msg.slot === 0 ? `等待對手加入房號 ${msg.code}…` : "對戰開始！";
      camera.resize();
      if (!netGameView) {
        const previewFighter = mapServerFighterToEngine({
          character: charId,
          x: msg.slot === 0 ? 330 : 630,
          y: 398,
          z: 0,
          vx: 0,
          facing: msg.slot === 0 ? 1 : -1,
          hp: kitProfiles[charId].hp,
          maxHp: kitProfiles[charId].hp,
          energy: 100,
          maxEnergy: 100
        }, 0, null, 1);
        netGameView = {
          mode: "versus",
          waitingForPeer: true,
          focusSlot: netSession.slot,
          map: netSession.stageKey,
          tick: 1,
          players: [previewFighter],
          props: [],
          projectiles: [],
          inputBufferTicks: 8
        };
        snapCoords(netGameView.players, netPrev);
        camera.preloadLineup(netGameView.players);
        updateSkillButtons(charId, previewFighter.cooldown, previewFighter.energy);
        window.__cemEngine3 = {game: netGameView, camera, effects, input, netSession};
      }
      return;
    }

    if (msg.type === "reconnecting") {
      $("status").textContent = "對手網路波動，正在等待重連…";
      return;
    }

    if (msg.type === "left") {
      if(settlement?.duel)return;
      $("status").textContent = "對手已離開房間。";
      leaveDuelRoom("對手已離開房間。");
      return;
    }

    if (msg.type === "state") {
      const now=performance.now(), gap=now-lastSnapshotAt;
      if (lastSnapshotAt && gap>0) networkStats.snapshotGap=networkStats.snapshotGap===null?gap:networkStats.snapshotGap*.8+gap*.2;
      if (lastSnapshotAt && gap>4 && gap<80) snapshotInterval=snapshotInterval*.8+gap*.2;
      lastSnapshotAt=now;
      const wasWaiting = Boolean(netGameView?.waitingForPeer);
      const tick = msg.tick ?? (netGameView?.tick ?? 0) + 1;
      if (netGameView && !wasWaiting) snapCoords(netGameView.players, netPrev);
      const prevPlayers = (!wasWaiting && netGameView?.players) ? netGameView.players : [];
      const mapped = msg.fighters.map((sf, idx) => mapServerFighterToEngine(sf, idx, prevPlayers[idx], tick));
      if(!settlement){duelStartTick??=tick; battleStats.ticks=Math.max(battleStats.ticks,tick-duelStartTick);recordBattleEvents(battleStats,msg.events,netSession?.slot??0);}

      for (const [slot, fighter] of mapped.entries()) fighter.cosmetics = msg.cosmetics?.[slot] ?? (largeHeads ? defaultOutfit : null);
      if(!camera.astra)renderDuelCosmetics(mapped);

      // Emit Engine 3.0 VFX & Audio for server combat events
      if (Array.isArray(msg.events) && msg.events.length) {
        const vfxEvents = [];
        for (const se of msg.events) {
          if (msg.sharedCore) {vfxEvents.push(se);continue;}
          const owner = mapped[se.slot ?? 0] ?? mapped[0];
          if (se.kind === "hit" || se.kind === "block" || se.kind === "guard") {
            vfxEvents.push({
              kind: se.kind==="guard" ? "block" : se.kind,
              x: se.x ?? owner.x,
              y: se.y ?? owner.y,
              z: (se.z ?? 0) + 65,
              amount: se.dmg ?? 0,
              id: owner.id,
              source: owner.id,
              sourceSlot: se.slot ?? 0,
              power: se.heavy ? 6 : 3,
              targetSlot: se.target,
              move: se.move,
              face: owner.face
            });
          } else if (se.kind === "skill" || se.kind === "slash") {
            vfxEvents.push({
              kind: "slash",
              x: se.x ?? (owner.x + owner.face * 55),
              y: se.y ?? owner.y,
              z: (se.z ?? 0) + 65,
              id: owner.id,
              sourceSlot: se.slot ?? 0,
              power: 6,
              move: se.move,
              range: se.move === "awaken" ? 245 : undefined,
              originX: owner.x,
              face: owner.face
            });
          }
        }
        if (vfxEvents.length) {
          if(camera.astra)camera.astra.events(vfxEvents,mapped);
          else effects.add(vfxEvents, mapped);
          audio.play(vfxEvents);
          impactHaptics(vfxEvents,netSession?.slot ?? 0,hapticsEnabled);
        }
      }

      if (msg.winner !== null && msg.winner !== undefined) {
        mapped.forEach((f, idx) => {
          f.state = idx === msg.winner ? "Victory" : "Defeat";
        });
        $("status").textContent = msg.winner === (netSession?.slot ?? 0) ? "作戰勝利！" : "作戰敗北！";
      } else {
        $("status").textContent = msg.peerPaused ? "等待對手重連…" : "";
      }

      netGameView = {
        mode: "versus",
        sharedCore: Boolean(msg.sharedCore),
        waitingForPeer: false,
        peerPaused: Boolean(msg.peerPaused),
        focusSlot: netSession?.slot ?? 0,
        map: msg.stageKey ?? netSession?.stageKey ?? "lawn",
        tick,
        players: mapped,
        props: msg.sharedCore ? (msg.props ?? []) : [],
        projectiles: msg.sharedCore ? msg.projectiles : [],
        inputBufferTicks: 8
      };
      if (wasWaiting || netPrev.length !== mapped.length) {
        snapCoords(mapped, netPrev);
        camera.preloadLineup(mapped);
      } else {
        camera.prepare(mapped);
      }

      const me = mapped[netSession?.slot ?? 0] ?? mapped[0];
      if (me) {
        updateSkillButtons(me.id, me.cooldown, me.energy,me,tick);
      }
      window.__cemEngine3 = {game: netGameView, camera, effects, input, netSession};
      if(msg.winner!==null&&msg.winner!==undefined)showSettlement(msg.winner===-1?"draw":msg.winner===netSession?.slot?"win":"loss",me,"雙人連線對戰",{duel:true});
    }
  });

  ws.addEventListener("close", () => {
    if (socket !== ws) return;
    input.clear();
    socket = null;
    resetNetworkStats();
    // Automatic disconnect recovery if match is still active!
    if (netSession?.code && netSession?.token && !inMatchEnded()) {
      if (reconnectAttempts >= 5) {leaveDuelRoom("連線未能恢復，請重新建立或加入房間。");return;}
      const session=netSession;
      reconnecting = true;
      reconnectAttempts++;
      $("status").textContent = "連線中斷，正在自動重連…";
      setTimeout(() => {
        if (reconnecting && netSession===session && !socket) {
          connectDuelSocket({type:"rejoin",code:session.code,token:session.token});
        }
      },reconnectAttempts===1 ? 350 : Math.min(2200,500*reconnectAttempts));
    } else if (!netSession) {
      $("status").textContent = "無法連上對戰服務，請再試一次。";
    }
  });
}

function inMatchEnded() {
  if (!netGameView) return false;
  return netGameView.players.some(p => p.state === "Victory" || p.state === "Defeat");
}

function leaveDuelRoom(statusMsg = "兩位玩家共用同一個四位數房號。") {
  resetSettlement();
  input.clear();audio.music(false);
  reconnecting = false; reconnectAttempts = 0;
  netSession = null;
  netGameView = null;
  resetNetworkStats();
  netPrev.length = 0;
  cosmeticPainter?.then(update=>update([])).catch(()=>{});
  if (socket) {
    const ws = socket;
    socket = null;
    try { ws.send(JSON.stringify({type: "leave"})); } catch {}
    try { ws.close(); } catch {}
  }
  $("room").hidden = true;
  $("touch").hidden = true;
  $("keys").hidden = true;
  $("lobby").hidden = false;
  $("status").textContent = statusMsg;
}

function resetDuelEffects() {
  resetSettlement();
  const shakeEnabled = effects.shakeEnabled;
  effects = new EffectManager();
  effects.shakeEnabled = shakeEnabled;
  effects.flashEnabled = camera.hitFlashEnabled;
}

// UI Button Bindings
$("create").addEventListener("click", () => {
  audio.unlock();
  if (solo) {
    startSoloCampaign();
  } else {
    resetDuelEffects();
    camera.damageBars.clear();
    connectDuelSocket({
      type: "create",
      character: $("fighter").value || "xiang",
      stage: $("stage")?.value || "lawn"
    });
  }
});

$("join")?.addEventListener("click", () => {
  audio.unlock();
  const code = ($("code")?.value || "").trim();
  if (!/^[0-9]{4}$/.test(code)) {
    $("status").textContent = "請輸入四位數房號";
    return;
  }
  resetDuelEffects();
  camera.damageBars.clear();
  connectDuelSocket({
    type: "join",
    character: $("fighter").value || "xiang",
    code
  });
});

$("copy")?.addEventListener("click", async () => {
  if (!netSession?.code) return;
  const inviteUrl = `${location.origin}/duel/?code=${netSession.code}`;
  try {
    await navigator.clipboard.writeText(inviteUrl);
    $("status").textContent = `已複製邀請連結（房號 ${netSession.code}）`;
  } catch {
    $("status").textContent = `邀請房號：${netSession.code}`;
  }
});

$("leave").addEventListener("click", () => {
  if (solo) leaveSoloCampaign();
  else leaveDuelRoom();
});

// Auto-fill ?code=XXXX on /duel/
const presetCode = new URLSearchParams(location.search).get("code");
if (!solo && presetCode && /^[0-9]{4}$/.test(presetCode) && $("code")) {
  $("code").value = presetCode;
}

// Unified 60Hz Simulation + Interpolated Render Loop
let prevFrameMs = 0;
const musicToggle=$("battle-music");
const syncMusicToggle=()=>{
  musicToggle.textContent=musicEnabled?"♫":"♪";
  musicToggle.setAttribute("aria-pressed",String(musicEnabled));
};
musicToggle.addEventListener("click",()=>{
  musicEnabled=!musicEnabled;
  try {localStorage.setItem("cem.alpha.music",String(musicEnabled));} catch {}
  syncMusicToggle();musicToggle.blur();
  if(musicEnabled)audio.unlock();else { audio.music(false); ch2Music.stop(); }
});
syncMusicToggle();
document.addEventListener("visibilitychange",()=>{
  if(document.hidden){ audio.music(false); ch2Music.stop(); }
});

// Input sampling no longer waits for requestAnimationFrame. Both callbacks
// still share the browser main thread; this is not a worker or rollback system.
function sendDuelInput() {
  if(!netSession || !inMatch() || inMatchEnded() || document.hidden || socket?.readyState!==WebSocket.OPEN)return;
  const now=performance.now();
  networkStats.bufferedBytes=socket.bufferedAmount;
  if(socket.bufferedAmount>1024){networkStats.deferredInputs++;return;}
  if(now-lastNetSendAt<14)return;
  lastNetSendAt=now;
      const cmd = camera.readInput(input,netSession.slot,debugEnabled);
      // Match local engine edge-triggered skill input: holding a key must not spend more energy automatically.
      const skill = ["skill1", "skill2", "awaken"].find(k => cmd.pressed.has(k)) ?? null;
      const packet={
        type: "input",
        x: Math.max(-1, Math.min(1, cmd.x)),
        y: Math.max(-1, Math.min(1, cmd.y)),
        run: Boolean(cmd.held.run),
        heavy: Boolean(cmd.held.heavy),
        heavyTap: cmd.pressed.has("heavy"),
        attack: Boolean(cmd.held.attack),
        attackTap: cmd.pressed.has("attack") || (!netGameView?.sharedCore && cmd.pressed.has("heavy")),
        guard: Boolean(cmd.held.guard),
        dash: Boolean(cmd.pressed.has("dash")),
        jump: Boolean(cmd.pressed.has("jump")),
        skill
      };
      lastDuelCommand=packet;
      socket.send(JSON.stringify(packet));

  if(now-lastProbeAt>=1000 && (!pendingProbe || now-pendingProbe.at>3000)){
    lastProbeAt=now;pendingProbe={id:++probeSequence,at:now};
    socket.send(JSON.stringify({type:"ping",id:pendingProbe.id}));
    updateNetworkBadge();
  }
}
if(!solo)setInterval(sendDuelInput,16);

function renderDuel(now,dt,debugOpts) {
  const game=netGameView;
  if(urlParams.get("netMotion")==="0"){
    camera.draw(game,netPrev,Math.min(1,.28+(now-lastSnapshotAt)/snapshotInterval),dt,debugOpts,effects);
    return;
  }
  const age=now-lastSnapshotAt;
  const active=game.sharedCore && !game.waitingForPeer && !game.peerPaused &&
    socket?.readyState===WebSocket.OPEN && !document.hidden && !inMatchEnded();
  if(!active || age>100 || displayPositions.length!==game.players.length)displayPositions=[];
  const players=game.players.map(f=>{
    const local=f.slot===netSession?.slot;
    const lead=local?predictedOffset(f,lastDuelCommand,kitProfiles[f.id],{active:active&&now-lastNetSendAt<65,age,tick:game.tick,rtt:networkStats.rtt}):{x:0,y:0};
    const target={x:Math.max(bounds.minX,Math.min(bounds.maxX,f.x+lead.x)),y:Math.max(bounds.minY,Math.min(bounds.maxY,f.y+lead.y)),z:f.z};
    if(!lead.x&&!lead.y){target.x=f.x;target.y=f.y;}
    const position=smoothPosition(displayPositions[f.slot],target,dt,local);
    displayPositions[f.slot]=position;
    // Sample the animation between server packets, but never extrapolate a
    // new strike or advance through authoritative hit stop.
    const prev=netPrev[f.slot];
    if(!active || !camera.astra || !prev || f.freeze || prev.state!==f.state)return {...f,...position};
    const fraction=Math.max(0,Math.min(1,.28+age/snapshotInterval));
    const phase=prev.walkPhase+(f.walkPhase-prev.walkPhase)*fraction;
    const frame=poseAge(f,prev,fraction);
    return {...f,...position,walkPhase:phase,age:frame};
  });
  // Only the camera receives these positions. Authoritative HP, skills and simulation stay unchanged.
  camera.draw({...game,players},null,1,dt,debugOpts,effects);
}

function frameLoop(now) {
  const elapsed = prevFrameMs ? (now - prevFrameMs) / 1000 : 1 / 60;
  const dt = Math.min(0.05,Math.max(0.001,elapsed));
  prevFrameMs = now;
  const debugOpts = debugEnabled ? {hit: true, hurt: true, push: true, projectile: true} : null;

  const canPlayMusic = musicEnabled && !document.hidden && !document.body.classList.contains("portrait-blocked") &&
    (solo ? !!(soloActive && soloGame?.result === null && !settlement) : !!(inMatch() && netGameView && !netGameView.waitingForPeer && !inMatchEnded()));
  if (solo && soloGame?.chapter === 2) {
    audio.music(false);
    if (canPlayMusic) {
      const stageCfg = CH2_STAGES[soloGame.soloStageIndex] ?? CH2_STAGES[0];
      ch2Music.start(audio, stageCfg.audioTheme, soloGame.bossPhase ?? 1);
    } else {
      ch2Music.stop();
    }
  } else {
    ch2Music.stop();
    audio.music(canPlayMusic);
  }

  if (dialogue?.active) {
    requestAnimationFrame(frameLoop);
    return;
  }
  if (solo && soloActive && soloGame) {
    const alpha = clock.advance(now, () => {
      if(settlement||dialogue.active)return;
      const previousStage=soloGame.soloStageIndex;
      snapCoords(soloGame.players, soloPrev);
      const cmd = camera.readInput(input,0,debugEnabled);
      const events = soloGame.step(cmd);
      if(soloGame.soloStageIndex!==previousStage && soloGame.chapter===1){
        snapCoords(soloGame.players,soloPrev);
        camera.astra?.reset();
        dialogue.show(soloGame);
      }
      battleStats.ticks++;recordBattleEvents(battleStats,events);
      for(const foe of soloGame.players.slice(1))if(foe.hp<=0&&!countedDefeats.has(foe)){countedDefeats.add(foe);battleStats.defeated++;}
      if(camera.astra)camera.astra.events(events,soloGame.players);
      else effects.add(events, soloGame.players);
      if (camera.stagePresentation && soloGame.chapter===2) camera.encounter.onEvents(soloGame,events);
      audio.play(events);
      impactHaptics(events,0,hapticsEnabled);

      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        if (ev.kind === "hy-reinforcements") {
          $("status").textContent = "HY 緊急召援！George：呵斥擊退 · TR：Industry 冷凍";
        } else if (ev.kind === "wave-clear") {
          $("status").textContent = `波次清除！準備迎戰 → ${ev.nextWaveLabel}`;
          setTimeout(() => { if (soloActive && soloGame?.result === null) $("status").textContent = ""; }, 1500);
        } else if (ev.kind === "boss-phase") {
          $("status").textContent = `⚠ ${ev.nameZh}（${ev.nameEn}）！`;
          setTimeout(() => { if (soloActive && soloGame?.result === null) $("status").textContent = ""; }, 2400);
        } else if (ev.kind === "boss-intro-end") {
          $("skip-intro").hidden = true;
        } else if (ev.kind === "stage-clear") {
          if (ev.chapter === 2 && ev.stageId) {
            campaignProgress = markChapter2StageCleared(ev.stageId);
            selectedStages[2] = Math.min(CH2_STAGES.length - 1, ev.stageIndex + 1);
          }
          if(ev.chapter===4){campaignProgress=clearTaichung(ev.stageId);selectedStages[4]=ev.stageIndex+1;}
          if(ev.chapter===3){campaignProgress=clearMiaoli(ev.stageId);selectedStages[3]=ev.stageIndex+1;}
          if(ev.chapter===1){campaignProgress=markChapter1StageCleared(ev.stageIndex);selectedStages[1]=Math.min(5,ev.stageIndex+1);}
          showSettlement("win",soloGame.players[0],"第"+soloGame.chapter+"章 · "+soloGame.stageTitle,{next:true});
          $("status").textContent = `突破關卡！回復生命 → 前往 ${ev.nextStage}`;
          setTimeout(() => { if (soloActive && soloGame?.result === null) $("status").textContent = ""; }, 2000);
        } else if(ev.kind==="chapter4-clear"){
          campaignProgress=clearTaichung(ev.stageId);
        } else if(ev.kind==="chapter3-clear"){
          campaignProgress=clearMiaoli(ev.stageId);
        } else if (ev.kind === "chapter1-clear") {
          campaignProgress = markChapter1Cleared();
        } else if (ev.kind === "chapter2-clear") {
          campaignProgress = markChapter2StageCleared(ev.stageId);
        }
      }
      $("skip-intro").hidden = !(soloGame.bossIntroTicks > 0);
      if (soloGame.stageTitle) {
        const total = soloGame.campaignStages.length;
        const badge = `${(soloGame.soloStageIndex ?? 0) + 1}/${total} ${soloGame.stageTitle}`;
        if ($("roomCode").textContent !== badge) $("roomCode").textContent = badge;
      }
      if (soloGame.players.length !== camera.lineupCount || soloGame.map !== camera.lastCampaignMap) {
        camera.lastCampaignMap = soloGame.map;
        if (soloGame.chapter === 2) camera.ch2Assets?.releaseUnused(soloGame.map);
        camera.prepare(soloGame.players);
        camera.lineupCount = soloGame.players.length;
      }
      if (soloGame.result !== null) {
        showSettlement(soloGame.result===0?"win":"loss",soloGame.players[0],"第"+soloGame.chapter+"章 · "+soloGame.stageTitle);
        $("retry-stage").hidden = false;
        if(soloGame.chapter===4){
          $("status").textContent=soloGame.result===0?"金鼓落幕，台中篇通關！":"挑戰失敗，可重新挑戰本關。";
        } else if(soloGame.chapter===3){
          $("status").textContent=soloGame.result===0?"龍騰斷橋重歸寧靜，苗栗篇通關，已解鎖台中鼓陣！":"挑戰失敗，可重新挑戰本關。";
        } else if (soloGame.chapter === 2) {
          $("status").textContent = soloGame.result === 0
            ? "✦ 恭喜通關第二章「風城異變・竹塹之戰」！已解鎖第三章「苗栗桐雪」。"
            : "作戰失敗！點擊「重新挑戰本關」立即再戰，或點擊「離開」更換研究員。";
        } else {
          $("status").textContent = soloGame.result === 0
            ? "恭喜制霸清華六大地標！點擊「離開」可重新挑戰。"
            : "闖關失敗！點擊「重新挑戰本關」或「離開」重新調整研究員再戰。";
        }
      }
    }, camera.astra?.rate);
    if(dialogue.active){
      requestAnimationFrame(frameLoop);
      return;
    }

    const hero = soloGame.players[0];
    updateSkillButtons(
      hero.id,
      {
        skill1: hero.cooldown.skill1 / 60,
        skill2: hero.cooldown.skill2 / 60,
        awaken: hero.cooldown.awaken / 60
      },
      hero.energy,hero,soloGame.tick
    );
    camera.observeFrame(elapsed);
    camera.draw(soloGame, soloPrev, alpha, dt, debugOpts, effects);
  } else if (!solo && inMatch()) {
    if (netGameView) {
      if (netGameView.waitingForPeer) netGameView.tick++;
      camera.observeFrame(elapsed);
      renderDuel(now,dt,debugOpts);
    }
  }

  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
