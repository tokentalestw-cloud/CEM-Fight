import {InputManager} from './training/input.mjs';
import {profiles as kitProfiles} from './training/moves.mjs';

const $ = id => document.getElementById(id);
// Keep the match viewport locked so touch controls never pan or zoom the page.
const inMatch = () => !$("room")?.hidden;
document.addEventListener("touchmove", event => { if (inMatch() || event.touches.length > 1) event.preventDefault(); }, {passive: false});
for (const type of ["gesturestart", "gesturechange"]) document.addEventListener(type, event => event.preventDefault(), {passive: false});
addEventListener("scroll", () => { if (inMatch() && (scrollX || scrollY)) scrollTo(0, 0); });

const profiles = new Map();
const solo = location.pathname === "/solo/";
if (solo) {
  $("heading").textContent = "單人闖關";
  document.title = "CEM FIGHT｜單人闖關";
  $("create").textContent = "開始闖關";
  $("join-row").hidden = true;
  $("stage-row").hidden = true;
  $("copy").hidden = true;
  $("solo-summary").hidden = false;
  $("status").textContent = "六大清大著名地標 · 迎戰原創校園奇幻對手 · 過關回復 140 生命。";
}

// Six iconic NTHU landmarks with matched time-of-day lighting & atmosphere
const STAGE_META = {
  lawn:      {file: "nthu-lawn.jpg",      ambient: "rgba(255,244,210,0.07)", bounce: "rgba(130,190,115,0.22)", rim: "rgba(255,242,190,0.48)", skew: 0.28,  mote: "#fff6cc", moteKind: "dust"},
  cafeteria: {file: "nthu-cafeteria.jpg", ambient: "rgba(255,175,90,0.12)",  bounce: "rgba(255,165,80,0.28)",  rim: "rgba(255,195,120,0.56)", skew: -0.22, mote: "#ffcf7a", moteKind: "ember"},
  library:   {file: "nthu-library.jpg",   ambient: "rgba(95,175,245,0.11)",  bounce: "rgba(110,210,255,0.24)", rim: "rgba(135,230,255,0.54)", skew: 0.18,  mote: "#9ce8ff", moteKind: "dust"},
  plum:      {file: "nthu-plum.jpg",      ambient: "rgba(255,160,185,0.11)", bounce: "rgba(255,180,200,0.24)", rim: "rgba(255,205,175,0.54)", skew: -0.32, mote: "#ffd6e4", moteKind: "petal"},
  materials: {file: "nthu-materials.jpg", ambient: "rgba(85,195,255,0.11)",  bounce: "rgba(95,215,255,0.25)",  rim: "rgba(125,235,255,0.56)", skew: 0.24,  mote: "#8ceeff", moteKind: "dust"},
  delta:     {file: "nthu-delta.jpg",     ambient: "rgba(255,150,85,0.13)",  bounce: "rgba(255,160,95,0.26)",  rim: "rgba(255,200,130,0.58)", skew: -0.36, mote: "#ffd099", moteKind: "ember"},
};
const loadImg = src => { const img = new Image(); img.src = src; return img; };
const stages = Object.fromEntries(Object.entries(STAGE_META).map(([k, m]) => [k, loadImg("/duel/art/" + m.file)]));

// Original NTHU campus fantasy enemies (constant natural heights, zero machines!)
const ENEMY_META = {
  squirrel:  {name: "靈尾松鼠精",   color: "#5ce8ff", file: "enemy-squirrel.png",  height: 110, hover: 0},
  chef:      {name: "爆焰麵攤掌廚", color: "#ff8a3d", file: "enemy-chef.png",      height: 148, hover: 0},
  scholar:   {name: "禁書幽靈學者", color: "#7ca8ff", file: "enemy-scholar.png",   height: 146, hover: 18},
  swordsman: {name: "寒梅劍客",     color: "#ff7ca3", file: "enemy-swordsman.png", height: 150, hover: 0},
  golem:     {name: "晶核巨像",     color: "#c47aff", file: "enemy-golem.png",     height: 170, hover: 0},
  phoenix:   {name: "紫電鳳凰",     color: "#f5d76e", file: "enemy-phoenix.png",   height: 176, hover: 26},
};

const skillIcons = {
  fire: ["◉", "∿", "✹"], impact: ["◆", "⌄", "✹"], metal: ["➤", "⟰", "⟡"],
  crystal: ["◇", "⬡", "❖"], plant: ["❧", "✿", "♧"], magnet: ["⟜", "⊕", "⟲"],
  memory: ["▣", "◫", "⟳"], electric: ["ϟ", "↯", "⟐"], molecule: ["⟗", "⊙", "⬢"]
};
const skillCosts = {skill1: 22, skill2: 32, awaken: 50};
const skillMaxCd = {skill1: 2.8, skill2: 4.6, awaken: 8.5};

// Procedural Web Audio combat SFX suite
let audioCtx = null;
function unlockAudio() {
  if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx?.state === "suspended") audioCtx.resume().catch(() => {});
}
addEventListener("pointerdown", unlockAudio, {once: true});
addEventListener("keydown", unlockAudio, {once: true});

function playSfx(kind) {
  if (!audioCtx || audioCtx.state !== "running") return;
  const now = audioCtx.currentTime;
  const tone = (type, f0, f1, dur, vol, delay = 0) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, now + delay);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + delay + dur);
    gain.gain.setValueAtTime(vol, now + delay);
    gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(now + delay); osc.stop(now + delay + dur + 0.02);
  };
  if (kind === "awaken") {
    tone("sawtooth", 140, 36, 0.34, 0.24);
    tone("sine", 340, 880, 0.28, 0.16, 0.04);
    tone("triangle", 520, 1240, 0.22, 0.12, 0.10);
  } else if (kind === "heavy") {
    tone("sawtooth", 175, 40, 0.18, 0.22);
    tone("triangle", 320, 90, 0.12, 0.12);
  } else if (kind === "hit") {
    tone("triangle", 250, 72, 0.09, 0.16);
  } else if (kind === "guard") {
    tone("sine", 680, 340, 0.09, 0.13);
  } else if (kind === "skill") {
    tone("sine", 290, 640, 0.16, 0.15);
    tone("triangle", 160, 70, 0.14, 0.12);
  } else if (kind === "win") {
    tone("triangle", 440, 440, 0.16, 0.14, 0);
    tone("triangle", 554, 554, 0.16, 0.14, 0.12);
    tone("triangle", 659, 880, 0.32, 0.18, 0.24);
  }
}

// Reuse the exact offline training arena InputManager
const actionButtons = [...document.querySelectorAll("#touch [data-action]")];
const skillButtons = actionButtons.filter(b => ["skill1", "skill2", "awaken"].includes(b.dataset.action));
const input = new InputManager($("stick"), actionButtons);
const savedJoystick = (() => { try { return localStorage.getItem("cem.alpha.joystick"); } catch { return null; } })();
input.floating = savedJoystick === "float";
$("stick-zone").classList.toggle("floating", input.floating);

const canvas = $("arena");
const ctx = canvas.getContext("2d");
let viewW = 960, viewH = 500;
function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(rect.width * dpr));
  const h = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w; canvas.height = h;
    viewW = w; viewH = h;
  }
}
new ResizeObserver(resizeCanvas).observe(canvas);

let socket, state, slot = 0, roomCode, currentStageKey = "lawn";
let queuedDash = false, queuedJump = false, queuedSkill = null;
const smooth = new Map();
const damageTrail = new Map();
const particles = [];
const skillFx = [];
const popups = [];
const motes = Array.from({length: 24}, () => ({
  x: Math.random() * 960, y: Math.random() * 500,
  vx: -12 - Math.random() * 22, vy: 8 + Math.random() * 14,
  r: 1.8 + Math.random() * 2.5, ph: Math.random() * Math.PI * 2,
}));
let shake = 0, shakeDirX = 0, zoomPunch = 0, flashAlpha = 0, ultDim = 0, comboPop = 0, camOffset = 0;
let matchStats = {damage: 0, maxCombo: 0}, winnerSoundPlayed = false;

const invitation = new URL(location.href).searchParams.get("code");
if (invitation) $("code").value = invitation.replace(/[^0-9]/g, "").slice(0, 4);

const RESEARCHER_HEIGHT = {
  sheng: 158, xiang: 155, qi: 154, min: 153,  // 170幾公分
  fu: 144,                                     // 160幾公分
  chi: 136, yun: 135, xuan: 134, wei: 133,    // 150幾公分
};

try {
  const response = await fetch("/duel/characters");
  if (!response.ok) throw Error();
  for (const profile of await response.json()) {
    $("fighter").append(new Option(profile.name, profile.id));
    for (const pose of Object.values(profile.poses)) {
      pose.image = loadImg("/duel/art/" + pose.texture.split("/").pop());
    }
    profile.height = RESEARCHER_HEIGHT[profile.id] ?? 146;
    profile.portrait = loadImg(`/duel/art/${profile.id}_portrait.png`);
    if (profile.id === "fu" || profile.id === "xiang") {
      profile.walk = [0, 1, 2, 3].map(i => loadImg(`/duel/art/train-${profile.id}-walk${i}.webp`));
      profile.guardImg = loadImg(`/duel/art/train-${profile.id}-guard.webp`);
      profile.hurtImg = loadImg(`/duel/art/train-${profile.id}-hurt.webp`);
    }
    profiles.set(profile.id, profile);
  }
  for (const [id, meta] of Object.entries(ENEMY_META)) {
    const img = loadImg("/duel/art/" + meta.file);
    profiles.set(id, {
      id, name: meta.name, color: meta.color, height: meta.height, hover: meta.hover,
      portrait: img, poses: {idle: {image: img}, action: {image: img}},
    });
  }
} catch {
  $("status").textContent = "角色資料載入失敗，請重新整理。";
}

function updateSkillLabels(charId) {
  const kit = kitProfiles[charId];
  if (!kit) return;
  skillButtons.forEach((btn, i) => {
    const id = btn.dataset.action;
    btn.querySelector("b").textContent = kit.labels[i];
    const tag = kit.moves[id]?.tag;
    btn.querySelector("span").textContent = skillIcons[tag]?.[i] ?? ["➤", "⤒", "✦"][i];
  });
}

function connect(type) {
  if (!profiles.size || socket?.readyState < WebSocket.CLOSING) return;
  const code = $("code").value.trim();
  if (type === "join" && !/^[0-9]{4}$/.test(code)) {
    $("status").textContent = "請輸入四位數房號。";
    return;
  }
  unlockAudio();
  document.activeElement?.blur();
  const charId = $("fighter").value;
  updateSkillLabels(charId);
  currentStageKey = $("stage").value || "lawn";
  socket = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/duel/ws");
  $("status").textContent = "連線中…";
  socket.onopen = () => socket.send(JSON.stringify({type, character: charId, code, stage: currentStageKey}));
  socket.onmessage = ({data}) => {
    const message = JSON.parse(data);
    if (message.type === "room") {
      slot = message.slot;
      roomCode = message.code;
      currentStageKey = message.stageKey || currentStageKey;
      $("roomCode").textContent = solo ? "單人闖關" : "房號 " + roomCode;
      $("lobby").hidden = true;
      $("room").hidden = false;
      $("status").textContent = solo ? "進入關卡…" : "等待對手加入…";
      document.activeElement?.blur();
      smooth.clear(); damageTrail.clear();
      particles.length = 0; skillFx.length = 0; popups.length = 0;
      matchStats = {damage: 0, maxCombo: 0}; winnerSoundPlayed = false;
      resizeCanvas();
    } else if (message.type === "state") {
      const prev = state;
      state = message;
      if (state.stageKey) currentStageKey = state.stageKey;
      $("touch").hidden = $("keys").hidden = state.winner !== null;
      if (solo) {
        const rem = state.enemiesRemaining ?? 0;
        const tot = state.enemiesTotal ?? 1;
        $("roomCode").textContent = `${state.stage}/${state.totalStages ?? 6} ${state.stageName} · 剩 ${rem}/${tot}`;
      } else if (state.stageName) {
        $("roomCode").textContent = `房號 ${roomCode} · ${state.stageName}`;
      }
      $("status").textContent = state.winner === null
        ? (state.briefing ? `${state.stageName}：準備作戰` : `剩餘 ${state.left} 秒`)
        : solo ? (state.winner === 0 ? "六大清大地標制霸！作戰勝利" : "作戰失敗")
        : state.winner < 0 ? "平手" : state.winner === slot ? "你贏了" : "對手獲勝";

      if (state.winner !== null && !winnerSoundPlayed) {
        winnerSoundPlayed = true;
        if ((solo && state.winner === 0) || (!solo && state.winner === slot)) playSfx("win");
      }

      const me = state.fighters[slot];
      if (me?.combo > matchStats.maxCombo) matchStats.maxCombo = me.combo;

      // Process real server combat events
      if (Array.isArray(state.events)) {
        for (const ev of state.events) {
          if (ev.kind === "hit" || ev.kind === "guard") {
            const isGuard = ev.kind === "guard";
            const heavy = Boolean(ev.heavy);
            const col = isGuard ? "#7cead8" : (ev.target === slot ? "#ff6e75" : (heavy ? "#ffbe55" : "#ffe694"));
            if (ev.target !== slot) matchStats.damage += ev.dmg;
            popups.push({
              x: ev.x, y: ev.y - (ev.z || 0) - 115,
              text: isGuard ? `格擋 -${ev.dmg}` : (heavy ? `-${ev.dmg}!` : `-${ev.dmg}`),
              color: col, scale: heavy ? 1.38 : 1.0, life: 0.82,
            });
            spawnHitBurst(ev.x, ev.y - (ev.z || 0) - 64, col, ev.dir || 1, heavy ? 20 : 10, isGuard);
            if (!isGuard) {
              shake = Math.min(18, shake + (heavy ? 12 : 5));
              shakeDirX = (ev.dir || 1) * (heavy ? 8 : 3.2);
              if (heavy) { zoomPunch = 0.048; flashAlpha = 0.18; }
              if (ev.target !== slot) comboPop = 1.0;
              playSfx(heavy ? "heavy" : "hit");
            } else {
              shake = Math.min(10, shake + 3);
              playSfx("guard");
            }
          } else if (ev.kind === "blink") {
            spawnCharacterSkillVfx("scholar", "blink", ev.x, ev.y, 20, 1, ev.color || "#7ca8ff");
          }
        }
      }

      // Detect signature skill casts -> trigger bespoke character/enemy VFX!
      if (prev && prev.fighters.length === state.fighters.length) {
        state.fighters.forEach((f, idx) => {
          const old = prev.fighters[idx];
          if (old && f.skill && f.skill !== old.skill) {
            const prof = profiles.get(f.character);
            spawnCharacterSkillVfx(f.character, f.skill, f.x, f.y, f.z || 0, f.facing, prof?.color || "#7ee4ff");
            if (f.skill === "awaken") {
              ultDim = 0.52; zoomPunch = 0.06; shake = Math.min(18, shake + 9);
              if (idx === slot) playSfx("awaken");
            } else if (idx === slot) {
              playSfx("skill");
            }
          }
        });
      }
      syncCooldownUI();
    } else if (message.type === "error") {
      $("status").textContent = message.message;
      socket.close();
    } else if (message.type === "left") {
      $("status").textContent = "對手已離開。";
    }
  };
  socket.onclose = () => {
    state = null; roomCode = null;
    $("room").hidden = true;
    $("touch").hidden = $("keys").hidden = true;
    $("lobby").hidden = false;
    if ($("status").textContent === "連線中…" || $("status").textContent.startsWith("剩餘") ||
        $("status").textContent.startsWith("等待")) $("status").textContent = "連線已結束。";
  };
  socket.onerror = () => $("status").textContent = "無法連線，請稍後再試。";
}

function syncCooldownUI() {
  const me = state?.fighters?.[slot];
  if (!me) return;
  for (const btn of skillButtons) {
    const id = btn.dataset.action;
    const rem = me.cooldowns?.[id] ?? 0;
    const en = me.energy ?? 100;
    btn.classList.toggle("unavailable", en < skillCosts[id]);
    btn.classList.toggle("cooling", rem > 0);
    btn.querySelector("small").textContent = rem > 0 ? rem.toFixed(1) : "";
    btn.style.setProperty("--cooldown", `${Math.min(100, (rem / skillMaxCd[id]) * 100)}%`);
  }
}

$("create").onclick = () => connect(solo ? "solo" : "create");
$("join").onclick = () => connect("join");
$("leave").onclick = () => socket?.close();
$("copy").onclick = async () => {
  const link = new URL(location.href);
  link.searchParams.set("code", roomCode);
  try {
    await navigator.clipboard.writeText(link.href);
    $("status").textContent = "邀請連結已複製。";
  } catch {
    $("status").textContent = "將畫面上的房號分享給朋友。";
  }
};

// Poll InputManager at 30Hz (cmd.held is an Object, cmd.pressed is a Set)
setInterval(() => {
  if (socket?.readyState !== WebSocket.OPEN || !state || state.winner !== null) return;
  const cmd = input.read();
  if (cmd.pressed.has("dash")) queuedDash = true;
  if (cmd.pressed.has("jump")) queuedJump = true;
  for (const sk of ["awaken", "skill2", "skill1"]) {
    if (cmd.pressed.has(sk)) { queuedSkill = sk; break; }
  }
  const payload = {
    type: "input",
    x: Math.max(-1, Math.min(1, Math.round(cmd.x * 100) / 100)),
    y: Math.max(-1, Math.min(1, Math.round(cmd.y * 100) / 100)),
    attack: Boolean(cmd.held.attack) || cmd.pressed.has("attack"),
    guard: Boolean(cmd.held.guard),
    dash: queuedDash,
    jump: queuedJump,
    skill: queuedSkill,
  };
  queuedDash = false; queuedJump = false; queuedSkill = null;
  socket.send(JSON.stringify(payload));
}, 33);

// =========================================================================
// 9-Character + 6-Enemy Signature Skill VFX System
// =========================================================================
function spawnCharacterSkillVfx(charId, skill, x, y, z, face, color) {
  const cy = y - z - 66;
  const isUlt = skill === "awaken" || skill === "quake" || skill === "thunder_dive";
  const dur = isUlt ? 0.62 : 0.44;
  skillFx.push({charId, skill, x, y, cy, face, color, life: dur, max: dur, seed: Math.random() * 10});

  // Companion elemental particles for richness
  const pCount = isUlt ? 26 : 14;
  for (let i = 0; i < pCount; i++) {
    const ang = (Math.PI * 2 * i) / pCount + (Math.random() - 0.5) * 0.4;
    const spd = (isUlt ? 160 : 100) + Math.random() * 200;
    particles.push({
      kind: "spark",
      x: x + face * (skill === "skill1" ? 40 : 10),
      y: cy + (Math.random() - 0.5) * 30,
      vx: Math.cos(ang) * spd + (skill === "skill1" ? face * 140 : 0),
      vy: Math.sin(ang) * spd - (charId === "fu" || charId === "xuan" ? 110 : 30),
      color: i % 3 === 0 ? "#ffffff" : color,
      life: 0.32 + Math.random() * 0.28, max: 0.60, size: 3 + Math.random() * 4,
    });
  }
}

function drawSignatureVfx(fx) {
  const p = 1 - Math.max(0, fx.life / fx.max); // 0 -> 1 progress
  const alpha = Math.sin(Math.min(1, p * 1.15) * Math.PI);
  const {charId, skill, x, y, cy, face, color} = fx;
  const isUlt = skill === "awaken" || skill === "quake" || skill === "thunder_dive";

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = Math.max(0, alpha);

  if (charId === "fu" || skill === "flame_burst") {
    // 爆焰衝擊: roaring fire rings, volcanic ground cracks & molten burst
    const r = (isUlt ? 210 : 135) * (0.35 + p * 0.85);
    const g = ctx.createRadialGradient(x + face * 24, cy, 8, x + face * 24, cy, r);
    g.addColorStop(0, "rgba(255,250,200,0.85)");
    g.addColorStop(0.42, "rgba(255,130,40,0.55)");
    g.addColorStop(1, "rgba(255,50,15,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x + face * 24, cy, r, 0, Math.PI * 2); ctx.fill();
    // Volcanic ground fissure lines
    ctx.strokeStyle = "#ffb84d"; ctx.lineWidth = 4 * (1 - p * 0.6);
    for (let i = 0; i < (isUlt ? 7 : 4); i++) {
      const a = (i / (isUlt ? 7 : 4)) * Math.PI * 2 + fx.seed;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.18);
      ctx.lineTo(x + Math.cos(a + 0.18) * r * 0.95, y + Math.sin(a + 0.18) * r * 0.28);
      ctx.stroke();
    }
  } else if (charId === "xiang" || skill === "iaido") {
    // 疾風刃域 / 寒梅居合: razor crisscrossing energy slashes + crescent wave
    const col = charId === "swordsman" ? "#ff8cb4" : "#70e8ff";
    const cuts = isUlt ? 5 : (skill === "iaido" ? 3 : 2);
    for (let i = 0; i < cuts; i++) {
      const ang = (i - (cuts - 1) / 2) * 0.55 + (i % 2 ? 0.3 : -0.2);
      const len = (isUlt ? 220 : 165) * Math.min(1, p * 2.2);
      ctx.save();
      ctx.translate(x + face * (45 + i * 16), cy + (i - 1) * 14);
      ctx.rotate(ang);
      ctx.strokeStyle = col; ctx.lineWidth = (10 - i) * (1 - p * 0.7);
      ctx.beginPath(); ctx.moveTo(-len * 0.5, 0); ctx.lineTo(len * 0.5, 0); ctx.stroke();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3 * (1 - p * 0.7);
      ctx.beginPath(); ctx.moveTo(-len * 0.45, 0); ctx.lineTo(len * 0.45, 0); ctx.stroke();
      ctx.restore();
    }
  } else if (charId === "sheng") {
    // 黃金壁壘: hexagonal golden Aegis barrier + tectonic ring
    const r = (isUlt ? 180 : 115) * (0.4 + p * 0.75);
    ctx.strokeStyle = "#ffd966"; ctx.lineWidth = 5 * (1 - p * 0.5);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + p * 0.4;
      const px = x + face * 18 + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r * 0.85;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.stroke();
    ctx.fillStyle = "rgba(255,215,90,0.16)"; ctx.fill();
  } else if (charId === "qi" || skill === "quake") {
    // 紫晶法陣 / 晶核震地: rotating crystal magic circle + erupting crystal spires
    const r = (isUlt ? 200 : 130) * (0.45 + p * 0.65);
    ctx.strokeStyle = "#d19cff"; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(x + face * 24, y - 4, r, r * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
    // Erupting crystal spires
    const spires = isUlt ? 6 : 3;
    for (let i = 0; i < spires; i++) {
      const sx = x + face * (30 + (i - spires / 2) * 44);
      const sh = (isUlt ? 125 : 85) * Math.sin(Math.min(1, p * 1.4) * Math.PI);
      ctx.fillStyle = i % 2 ? "rgba(196,122,255,0.75)" : "rgba(110,235,255,0.75)";
      ctx.beginPath();
      ctx.moveTo(sx - 14, y); ctx.lineTo(sx, y - sh); ctx.lineTo(sx + 14, y);
      ctx.closePath(); ctx.fill();
    }
  } else if (charId === "xuan") {
    // 翡翠花域: sweeping emerald vine ribbons & blooming petals
    const r = (isUlt ? 195 : 130) * (0.3 + p * 0.85);
    ctx.strokeStyle = "#8df06e"; ctx.lineWidth = 5 * (1 - p * 0.5);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(x, y - 10);
      ctx.quadraticCurveTo(x + face * r * 0.6, cy - 60 + i * 35, x + face * r, cy + (i - 1) * 40);
      ctx.stroke();
    }
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + p * 4;
      ctx.fillStyle = i % 2 ? "#c2ff99" : "#ffd6ec";
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * r * 0.7, cy + Math.sin(a) * r * 0.45, 7, 3.5, a, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (charId === "chi") {
    // 磁場風暴: swirling electromagnetic rings + orbiting metal blades
    const r = (isUlt ? 190 : 125) * (0.4 + p * 0.7);
    ctx.strokeStyle = "#f2c15a"; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(x, cy, r, r * 0.45, p * 2.5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#78d8ff";
    ctx.beginPath(); ctx.ellipse(x, cy, r * 0.8, r * 0.35, -p * 3.2, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < (isUlt ? 10 : 6); i++) {
      const a = (i / (isUlt ? 10 : 6)) * Math.PI * 2 + p * 8;
      const bx = x + Math.cos(a) * r, by = cy + Math.sin(a) * r * 0.48;
      ctx.fillStyle = "#fff1c2";
      ctx.beginPath(); ctx.moveTo(bx, by - 7); ctx.lineTo(bx + 10, by); ctx.lineTo(bx, by + 7); ctx.lineTo(bx - 10, by); ctx.closePath(); ctx.fill();
    }
  } else if (charId === "min" || charId === "scholar") {
    // 蒼藍餘響 / 禁書法陣: concentric holographic sonar rings & arcane runes
    const r = (isUlt ? 200 : 135) * (0.25 + p * 0.9);
    for (let i = 0; i < 3; i++) {
      const rr = Math.max(8, r - i * 28);
      ctx.strokeStyle = i === 0 ? "#ffffff" : "#5ce6ff";
      ctx.lineWidth = 3.5 - i;
      ctx.setLineDash(i === 1 ? [10, 6] : []);
      ctx.beginPath(); ctx.arc(x + face * 20, cy, rr, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.setLineDash([]);
  } else if (charId === "wei" || skill === "thunder_dive") {
    // 雷霆瞬影 / 紫電鳳凰: jagged sky-to-ground lightning bolts + chain arcs
    const bolts = isUlt ? 4 : 2;
    for (let b = 0; b < bolts; b++) {
      const bx = x + face * (35 + b * 42);
      ctx.strokeStyle = charId === "phoenix" ? "#e49eff" : "#ffe85c";
      ctx.lineWidth = 6 * (1 - p * 0.6);
      ctx.beginPath();
      let px = bx, py = isUlt ? cy - 220 : cy - 80;
      ctx.moveTo(px, py);
      for (let s = 1; s <= 6; s++) {
        px += (Math.sin(s * 5 + b + p * 30) * 24);
        py += (isUlt ? 46 : 24);
        ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.stroke();
    }
  } else if (charId === "yun") {
    // 粉紅分子鏈: glowing hexagonal molecular bonds & atomic nodes
    const r = (isUlt ? 165 : 105) * (0.4 + p * 0.7);
    ctx.strokeStyle = "#ff94be"; ctx.lineWidth = 3;
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + p * 1.4;
      pts.push([x + face * 24 + Math.cos(a) * r, cy + Math.sin(a) * r * 0.72]);
    }
    ctx.beginPath();
    pts.forEach(([px, py], i) => i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py));
    ctx.closePath(); ctx.stroke();
    for (const [px, py] of pts) {
      ctx.fillStyle = "#ffe3f0";
      ctx.beginPath(); ctx.arc(px, py, 7 * (1 - p * 0.4), 0, Math.PI * 2); ctx.fill();
    }
  } else {
    // Squirrel wind spiral pounce & generic burst
    const r = 110 * (0.35 + p * 0.8);
    ctx.strokeStyle = color; ctx.lineWidth = 5 * (1 - p * 0.5);
    ctx.beginPath(); ctx.arc(x, cy, r, p * 5, p * 5 + Math.PI * 1.35); ctx.stroke();
  }
  ctx.restore();
}

function spawnHitBurst(x, y, color, dir, count, isGuard) {
  particles.push({kind: "ring", x, y, color, life: 0.24, max: 0.24, radius: isGuard ? 54 : (count > 12 ? 96 : 62)});
  if (!isGuard) {
    particles.push({kind: "star", x, y, color: "#fffbe6", life: 0.14, max: 0.14, size: count > 12 ? 48 : 28});
  }
  for (let i = 0; i < count; i++) {
    const spread = (Math.random() - 0.5) * 1.4;
    const ang = (dir > 0 ? 0 : Math.PI) + spread;
    const spd = 140 + Math.random() * 290;
    particles.push({
      kind: "spark", x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 55,
      color: i % 3 === 0 ? "#ffffff" : color, life: 0.24 + Math.random() * 0.22, max: 0.46, size: 2.8 + Math.random() * 3.8,
    });
  }
}

function drawBar(x, y, pct, color, width, height = 9) {
  const fill = Math.max(0, Math.min(1, pct)) * width;
  ctx.save();
  ctx.fillStyle = "#081422d8";
  ctx.beginPath();
  ctx.moveTo(x + 4, y); ctx.lineTo(x + width + 4, y);
  ctx.lineTo(x + width, y + height); ctx.lineTo(x, y + height);
  ctx.closePath(); ctx.fill();
  if (fill > 0.5) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + 4, y); ctx.lineTo(x + fill + 4, y);
    ctx.lineTo(x + fill, y + height); ctx.lineTo(x, y + height);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

let lastFrame = performance.now();
function render(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
  lastFrame = now;
  if (!$("room").hidden) drawScene(now / 1000, dt);
  requestAnimationFrame(render);
}

function drawScene(t, dt) {
  const w = viewW, h = viewH;
  const meta = STAGE_META[currentStageKey] || STAGE_META.lawn;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#0a121d";
  ctx.fillRect(0, 0, w, h);

  // Decay camera punch, shake, ultimate dim & smooth horizontal parallax
  shake = Math.max(0, shake - dt * 36);
  shakeDirX *= Math.exp(-16 * dt);
  zoomPunch *= Math.exp(-14 * dt);
  flashAlpha = Math.max(0, flashAlpha - dt * 1.6);
  ultDim = Math.max(0, ultDim - dt * 1.35);
  comboPop = Math.max(0, comboPop - dt * 4.5);

  const mePos = smooth.get(slot);
  const targetCam = mePos ? Math.max(-28, Math.min(28, (480 - mePos.x) * 0.065)) : 0;
  camOffset += (targetCam - camOffset) * (1 - Math.exp(-6 * dt));

  const ox = (shake ? Math.cos(t * 88) * shake : 0) + shakeDirX;
  const oy = shake ? Math.sin(t * 72) * shake * 0.45 : 0;

  // Full-bleed NTHU landmark background with gentle 2.5D parallax & punch-zoom
  const stageImg = stages[currentStageKey] || stages.lawn;
  if (stageImg?.complete && stageImg.naturalWidth) {
    const cover = Math.max(w / stageImg.naturalWidth, h / stageImg.naturalHeight) * (1.04 + zoomPunch);
    const dw = stageImg.naturalWidth * cover;
    const dh = stageImg.naturalHeight * cover;
    ctx.drawImage(stageImg, (w - dw) / 2 + camOffset * 0.65 + ox * 0.6, (h - dh) / 2 + oy * 0.6, dw, dh);
    const grad = ctx.createLinearGradient(0, h * 0.58, 0, h);
    grad.addColorStop(0, "rgba(6,12,22,0)");
    grad.addColorStop(1, "rgba(6,12,22,0.34)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, h * 0.58, w, h * 0.42);
  }

  // Ultimate cinematic spotlight dim behind fighters & VFX
  if (ultDim > 0.01) {
    ctx.fillStyle = `rgba(3,6,16,${ultDim})`;
    ctx.fillRect(0, 0, w, h);
  }

  // Uniform aspect-preserving world transform — constant fighter size, zero distortion!
  const worldScale = Math.min(w / 960, h / 500) * (1 + zoomPunch);
  const offsetX = (w - 960 * worldScale) / 2 + camOffset;
  const offsetY = h - 500 * worldScale;

  ctx.save();
  ctx.translate(offsetX + ox, offsetY + oy);
  ctx.scale(worldScale, worldScale);

  // Stage-matched ambient drifting particles
  ctx.save();
  for (const m of motes) {
    m.x += m.vx * dt; m.y += m.vy * dt;
    if (m.x < -10) m.x = 970;
    if (m.y > 510) { m.y = -10; m.x = Math.random() * 960; }
    const sway = Math.sin(t * 2.2 + m.ph) * 6;
    ctx.globalAlpha = meta.moteKind === "petal" ? 0.65 : 0.40;
    ctx.fillStyle = meta.mote;
    ctx.beginPath();
    if (meta.moteKind === "petal") {
      ctx.ellipse(m.x + sway, m.y, m.r * 1.5, m.r * 0.7, t + m.ph, 0, Math.PI * 2);
    } else {
      ctx.arc(m.x + sway, m.y, m.r, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.restore();

  if (state) {
    const list = state.fighters.map((f, idx) => {
      let s = smooth.get(idx);
      if (!s || Math.hypot(f.x - s.x, f.y - s.y) > 260) {
        s = {x: f.x, y: f.y, z: f.z || 0, walkPhase: 0, atkPhase: 0, hitTilt: 0};
        smooth.set(idx, s);
      }
      const k = 1 - Math.exp(-24 * dt);
      s.x += (f.x - s.x) * k;
      s.y += (f.y - s.y) * k;
      s.z += ((f.z || 0) - s.z) * k;
      s.walkPhase = f.moving ? (s.walkPhase + dt * 11) % 4 : 0;
      s.atkPhase = f.attack ? Math.min(1, s.atkPhase + dt * 11) : Math.max(0, s.atkPhase - dt * 13);
      s.hitTilt = f.hit ? Math.min(1, s.hitTilt + dt * 18) : Math.max(0, s.hitTilt - dt * 9);
      return {f, idx, s};
    });

    for (const {f, idx, s} of list.sort((a, b) => a.s.y - b.s.y)) {
      const isEnemy = solo && idx > 0;
      if (f.hp <= 0 && isEnemy) continue;
      const profile = profiles.get(f.character);
      if (!profile) continue;

      // CONSTANT character size (never grows/shrinks when moving vertically!)
      const hoverLift = profile.hover ? profile.hover + Math.sin(t * 3.6 + idx) * 6 : 0;
      const effZ = s.z + hoverLift;

      const idle = profile.poses.idle;
      let pose = idle;
      let image = idle.image;
      if (f.hit && profile.hurtImg?.complete) image = profile.hurtImg;
      else if (f.attack) { pose = profile.poses.action; image = pose.image; }
      else if (f.guard && profile.guardImg?.complete) image = profile.guardImg;
      else if (f.moving && profile.walk) {
        const frame = profile.walk[Math.floor(s.walkPhase) % 4];
        if (frame?.complete && frame.naturalWidth) image = frame;
      }

      // Dual-layer 3D grounding shadow (angled cast shadow + tight contact occlusion + ground bounce)
      const shadowScale = Math.max(0.42, 1 - effZ / 290);
      const baseRadius = (f.character === "golem" || f.character === "phoenix") ? 42 : (f.character === "squirrel" ? 25 : 32);
      ctx.save();
      ctx.translate(s.x, s.y + 2);
      ctx.fillStyle = "rgba(4,8,16,0.34)";
      ctx.beginPath();
      ctx.ellipse(meta.skew * 22 * shadowScale, 3, baseRadius * 1.24 * shadowScale, 9.5 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(3,6,12,0.60)";
      ctx.beginPath();
      ctx.ellipse(0, 1, baseRadius * 0.78 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
      const bounce = ctx.createRadialGradient(0, 0, 2, 0, 0, baseRadius * 1.15);
      bounce.addColorStop(0, meta.bounce);
      bounce.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = bounce;
      ctx.beginPath();
      ctx.ellipse(0, 0, baseRadius * 1.15, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      if (idx === slot) {
        ctx.strokeStyle = "rgba(126,228,255,0.75)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 1, baseRadius * 0.96, 8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (f.telegraph) {
        const pulse = 0.55 + Math.sin(t * 28) * 0.45;
        ctx.strokeStyle = `rgba(255,95,85,${pulse})`;
        ctx.fillStyle = `rgba(255,80,70,${pulse * 0.18})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 0, baseRadius * 2.1, 19, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }
      ctx.restore();

      // Fluid motion continuity + physical hit recoil (constant base size!)
      const breathe = !f.moving && !f.attack && s.z <= 1 ? Math.sin(t * 3.5 + idx) * 0.015 : 0;
      const walkBob = f.moving && s.z <= 1 && !profile.hover ? Math.abs(Math.sin(s.walkPhase * Math.PI * 0.5)) * 4.8 : 0;
      const recoilLean = s.hitTilt * -0.22;
      const moveLean = f.dash ? 0.18 : f.attack ? 0.11 * s.atkPhase : f.moving ? 0.055 : 0;
      const lungeX = f.attack ? f.facing * (11 * Math.sin(s.atkPhase * Math.PI)) : 0;
      const scaleX = 1 - breathe * 0.5 + (s.z > 8 ? -0.04 : 0) + s.hitTilt * 0.05;
      const scaleY = 1 + breathe + (s.z > 8 ? 0.05 : 0) - s.hitTilt * 0.04;

      if (image?.complete && image.naturalWidth) {
        const targetH = profile.height ?? 146;
        const baseScale = targetH / (image.naturalHeight || 640);
        const foot = (image === pose.image && pose.foot) ? pose.foot : [image.naturalWidth / 2, image.naturalHeight];
        const drawW = image.naturalWidth * baseScale;
        const drawH = image.naturalHeight * baseScale;

        if (f.dash) {
          ctx.save();
          ctx.globalAlpha = 0.28;
          ctx.translate(s.x - f.facing * 26, s.y - effZ - walkBob);
          ctx.scale(f.facing, 1);
          ctx.drawImage(image, -foot[0] * baseScale, -foot[1] * baseScale, drawW, drawH);
          ctx.restore();
        }

        ctx.save();
        ctx.translate(s.x + lungeX, s.y - effZ - walkBob);
        ctx.scale(f.facing * scaleX, scaleY);
        ctx.transform(1, 0, -(moveLean + recoilLean), 1, 0, 0);
        if (f.hit) {
          ctx.filter = "brightness(1.85) contrast(1.1)";
        } else if (f.telegraph) {
          ctx.filter = `drop-shadow(0 0 10px ${profile.color || "#ff6a4a"}) brightness(1.18)`;
        } else {
          ctx.filter = `drop-shadow(${meta.skew * -6}px -2px 5px ${meta.rim}) contrast(1.03) saturate(1.04)`;
        }
        if (f.hp <= 0) ctx.globalAlpha = 0.38;
        ctx.drawImage(image, -foot[0] * baseScale, -foot[1] * baseScale, drawW, drawH);
        ctx.restore();
      }

      // Basic melee slash arc (skills use full bespoke signature VFX!)
      if (f.attack && !f.skill && s.atkPhase > 0.08 && s.atkPhase < 0.90) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = profile.color || "#7ee4ff";
        ctx.lineWidth = 4.5;
        ctx.globalAlpha = (1 - s.atkPhase) * 0.85;
        ctx.beginPath();
        ctx.arc(s.x + f.facing * 20, s.y - effZ - 66, 54, f.facing > 0 ? -0.9 : Math.PI - 0.9, f.facing > 0 ? 0.75 : Math.PI + 0.75);
        ctx.stroke();
        ctx.restore();
      }

      if (f.guard) {
        ctx.save();
        ctx.strokeStyle = "#7cead8";
        ctx.fillStyle = "rgba(124,234,216,0.14)";
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.ellipse(s.x + f.facing * 12, s.y - effZ - 62, 36, 56, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      // Floating name + mini HP bar above each enemy in Solo mode
      if (isEnemy && f.hp > 0) {
        const bw = f.character === "phoenix" ? 96 : 68;
        const bx = s.x - bw / 2;
        const by = s.y - effZ - (profile.height ?? 146) - 14;
        ctx.fillStyle = "rgba(6,13,24,0.84)";
        ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
        ctx.fillStyle = profile.color || "#ff7381";
        ctx.fillRect(bx, by, bw * Math.max(0, f.hp / (f.maxHp || 100)), 5);
        ctx.font = "bold 10px system-ui";
        ctx.textAlign = "center";
        ctx.fillStyle = "#eef6ff";
        ctx.fillText(profile.name, s.x, by - 4);
      }
    }

    // Bespoke character & enemy signature skill VFX
    for (let i = skillFx.length - 1; i >= 0; i--) {
      const fx = skillFx[i];
      fx.life -= dt;
      if (fx.life <= 0) { skillFx.splice(i, 1); continue; }
      drawSignatureVfx(fx);
    }

    // Projectiles (Rune Bolts / Lightning Feathers)
    if (Array.isArray(state.projectiles)) {
      for (const proj of state.projectiles) {
        const py = proj.y - (proj.z || 50);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = proj.color || "#7ee4ff";
        ctx.shadowColor = proj.color || "#7ee4ff";
        ctx.shadowBlur = 14;
        if (proj.kind === "feather") {
          ctx.translate(proj.x, py);
          ctx.rotate(t * 14);
          ctx.beginPath(); ctx.ellipse(0, 0, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.beginPath(); ctx.arc(proj.x, py, 9, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(proj.x, py, 14 + Math.sin(t * 20) * 2, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Impact sparks, hit-stars & shockwaves
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      const alpha = Math.max(0, p.life / p.max);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = alpha;
      if (p.kind === "spark") {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 440 * dt;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === "star") {
        ctx.strokeStyle = p.color; ctx.lineWidth = 3 * alpha;
        const r = p.size * (1.2 - alpha * 0.4);
        ctx.beginPath();
        ctx.moveTo(p.x - r, p.y); ctx.lineTo(p.x + r, p.y);
        ctx.moveTo(p.x, p.y - r); ctx.lineTo(p.x, p.y + r);
        ctx.stroke();
      } else {
        const cur = p.radius * (1 - alpha * 0.65);
        ctx.strokeStyle = p.color; ctx.lineWidth = 5 * alpha;
        ctx.beginPath(); ctx.arc(p.x, p.y, cur, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }

    // Floating damage numbers
    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.life -= dt;
      pop.y -= 48 * dt;
      if (pop.life <= 0) { popups.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.min(1, pop.life * 2.2);
      ctx.font = `900 ${Math.round(19 * (pop.scale || 1))}px system-ui`;
      ctx.textAlign = "center";
      ctx.fillStyle = "#000000cc";
      ctx.fillText(pop.text, pop.x + 1.5, pop.y + 1.5);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }
  ctx.restore();

  // Stage atmospheric wash, low-HP danger pulse & heavy-hit flash
  ctx.fillStyle = meta.ambient;
  ctx.fillRect(0, 0, w, h);
  const me = state?.fighters?.[slot];
  if (me && me.hp > 0 && me.hp / (me.maxHp || 460) < 0.25) {
    const pulse = 0.12 + Math.sin(t * 7) * 0.08;
    const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.65);
    vg.addColorStop(0, "rgba(255,40,40,0)");
    vg.addColorStop(1, `rgba(255,35,45,${pulse})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
  }
  if (flashAlpha > 0.005) {
    ctx.fillStyle = `rgba(255,245,220,${flashAlpha})`;
    ctx.fillRect(0, 0, w, h);
  }

  if (state) drawHUD(dt);
}

function drawHUD(dt) {
  const w = viewW, h = viewH;
  ctx.save();
  ctx.scale(w / 960, w / 960);
  const me = state.fighters[slot] || state.fighters[0];
  const opp = solo
    ? state.fighters.slice(1).find(d => d.hp > 0) || state.fighters[1]
    : state.fighters[1 - slot];
  const pair = [
    {f: me, x: 16, label: `${profiles.get(me.character)?.name || ""} · 你`, accent: "#73d5fd", key: "me"},
    opp ? {
      f: opp, x: 702,
      label: solo ? `${profiles.get(opp.character)?.name || "對手"} (${state.enemiesRemaining}/${state.enemiesTotal})` : (profiles.get(opp.character)?.name || "對手"),
      accent: profiles.get(opp.character)?.color || "#ff7b89", key: "opp"
    } : null
  ].filter(Boolean);

  for (const item of pair) {
    const {f, x, label, accent, key} = item;
    const prof = profiles.get(f.character);
    const wide = 198;
    ctx.fillStyle = "rgba(7,19,33,0.86)";
    ctx.fillRect(x - 4, 10, wide + 48, 68);
    ctx.fillStyle = accent;
    ctx.fillRect(x - 4, 10, 3, 68);
    if (prof?.portrait?.complete && prof.portrait.naturalWidth) {
      ctx.drawImage(prof.portrait, x + 2, 13, 35, 47);
    }
    const px = x + 41;
    ctx.fillStyle = "#eaf3ff";
    ctx.font = "bold 16px system-ui";
    ctx.textAlign = "start";
    ctx.fillText(label, px, 27);

    const maxHp = f.maxHp || 460;
    const hpPct = Math.max(0, f.hp / maxHp);
    const prevTrail = damageTrail.get(key) ?? hpPct;
    const trail = Math.max(hpPct, prevTrail - dt * 0.42);
    damageTrail.set(key, trail);

    drawBar(px, 34, trail, "#ffb55d", wide, 10);
    drawBar(px, 34, hpPct, hpPct < 0.28 ? "#ff6868" : (prof?.color || "#6abaff"), wide, 10);
    if (key === "me" || !solo) {
      drawBar(px, 49, (f.energy ?? 100) / (f.maxEnergy || 100), "#67cdfd", wide * 0.86, 5);
    }
    ctx.fillStyle = "#dbeeff";
    ctx.font = "bold 11px monospace";
    ctx.fillText(`HP ${Math.ceil(f.hp)}/${maxHp}` + (key === "me" ? `   EN ${Math.floor(f.energy ?? 100)}` : ""), px, 72);
  }

  // Live combo counter HUD
  if ((me.combo || 0) >= 2) {
    const scale = 1 + comboPop * 0.22;
    ctx.save();
    ctx.translate(34, 118);
    ctx.scale(scale, scale);
    ctx.font = "900 28px system-ui";
    ctx.fillStyle = "#000000aa";
    ctx.fillText(`${me.combo} 連擊!`, 2, 2);
    ctx.fillStyle = "#ffd180";
    ctx.fillText(`${me.combo} 連擊!`, 0, 0);
    ctx.restore();
  }

  // Cinematic Stage Intro Banner / Victory-Defeat Summary Banner
  const logicalH = h / (w / 960);
  if (state.briefing && state.winner === null) {
    const by = logicalH * 0.42;
    ctx.fillStyle = "rgba(5,12,24,0.82)";
    ctx.fillRect(0, by - 34, 960, 74);
    ctx.fillStyle = "#ff9b56";
    ctx.fillRect(0, by - 34, 960, 3);
    ctx.fillRect(0, by + 37, 960, 3);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd6a8";
    ctx.font = "700 13px monospace";
    ctx.fillText(solo ? `STAGE ${state.stage} / ${state.totalStages ?? 6}` : "DUEL MATCH", 480, by - 10);
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 30px system-ui";
    ctx.fillText(state.stageName || "清華大草坪", 480, by + 24);
  } else if (state.winner !== null) {
    const by = logicalH * 0.44;
    const won = solo ? state.winner === 0 : state.winner === slot;
    ctx.fillStyle = "rgba(5,12,24,0.86)";
    ctx.fillRect(0, by - 46, 960, 102);
    ctx.fillStyle = won ? "#ff9b56" : "#ff6b78";
    ctx.fillRect(0, by - 46, 960, 3);
    ctx.fillRect(0, by + 53, 960, 3);
    ctx.textAlign = "center";
    ctx.fillStyle = won ? "#ffd699" : "#ff9aa2";
    ctx.font = "900 34px system-ui";
    ctx.fillText(solo ? (won ? "清華六大地標制霸！" : "作戰失敗") : (state.winner < 0 ? "平手" : won ? "勝利！" : "敗北"), 480, by - 2);
    ctx.fillStyle = "#cfe3f8";
    ctx.font = "600 15px system-ui";
    ctx.fillText(`累計造成傷害 ${matchStats.damage}  ·  最高連擊 ${matchStats.maxCombo}  ·  點擊上方「離開」返回大廳`, 480, by + 32);
  }
  ctx.restore();
}

requestAnimationFrame(render);
