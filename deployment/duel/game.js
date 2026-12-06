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
  $("status").textContent = "六大清大著名地標 · 每關限時 90 秒 · 過關回復 60 生命。";
}

const STAGE_FILES = {
  lawn: "nthu-lawn.jpg",
  cafeteria: "nthu-cafeteria.jpg",
  library: "nthu-library.jpg",
  plum: "nthu-plum.jpg",
  materials: "nthu-materials.jpg",
  delta: "nthu-delta.jpg",
};
const stages = Object.fromEntries(Object.entries(STAGE_FILES).map(([key, file]) => {
  const image = new Image();
  image.src = "/duel/art/" + file;
  return [key, image];
}));

const skillIcons = {
  fire: ["◉", "∿", "✹"], impact: ["◆", "⌄", "✹"], metal: ["➤", "⟰", "⟡"],
  crystal: ["◇", "⬡", "❖"], plant: ["❧", "✿", "♧"], magnet: ["⟜", "⊕", "⟲"],
  memory: ["▣", "◫", "⟳"], electric: ["ϟ", "↯", "⟐"], molecule: ["⟗", "⊙", "⬢"]
};
const skillCosts = {skill1: 22, skill2: 32, awaken: 50};
const skillMaxCd = {skill1: 3, skill2: 5, awaken: 9};

// Reuse the exact offline training arena input manager (virtual joystick + circular buttons + keyboard).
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
    canvas.width = w;
    canvas.height = h;
    viewW = w;
    viewH = h;
  }
}
new ResizeObserver(resizeCanvas).observe(canvas);

let socket, state, slot = 0, roomCode, currentStageKey = "lawn";
let queuedDash = false, queuedJump = false, queuedSkill = null;
const smooth = new Map();       // interpolated fighter coordinates & motion state
const damageTrail = new Map();  // delayed yellow HP trail per fighter index
const particles = [];           // hit sparks & skill rings
const popups = [];              // floating damage numbers
let shake = 0;

const invitation = new URL(location.href).searchParams.get("code");
if (invitation) $("code").value = invitation.replace(/[^0-9]/g, "").slice(0, 4);

const loadImg = src => { const img = new Image(); img.src = src; return img; };

try {
  const response = await fetch("/duel/characters");
  if (!response.ok) throw Error();
  for (const profile of await response.json()) {
    $("fighter").append(new Option(profile.name, profile.id));
    for (const pose of Object.values(profile.poses)) {
      pose.image = loadImg("/duel/art/" + pose.texture.split("/").pop());
    }
    profile.portrait = loadImg(`/duel/art/${profile.id}_portrait.png`);
    // Attach multi-frame walk sprites where available for smoother stride animation
    if (profile.id === "fu" || profile.id === "xiang") {
      profile.walk = [0, 1, 2, 3].map(i => loadImg(`/duel/art/train-${profile.id}-walk${i}.webp`));
      profile.guardImg = loadImg(`/duel/art/train-${profile.id}-guard.webp`);
      profile.hurtImg = loadImg(`/duel/art/train-${profile.id}-hurt.webp`);
    }
    profiles.set(profile.id, profile);
  }
  const pose = file => ({image: loadImg("/duel/art/drone-" + file + ".webp")});
  profiles.set("drone", {name: "巡檢機", color: "#ff7381", poses: {idle: pose("idle"), action: pose("attack")}});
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
      smooth.clear();
      damageTrail.clear();
      particles.length = 0;
      popups.length = 0;
      resizeCanvas();
    } else if (message.type === "state") {
      const prev = state;
      state = message;
      if (state.stageKey) currentStageKey = state.stageKey;
      $("touch").hidden = $("keys").hidden = state.winner !== null;
      if (solo) {
        const rem = state.enemiesRemaining ?? 0;
        const tot = state.enemiesTotal ?? 1;
        $("roomCode").textContent = `第 ${state.stage}/${state.totalStages ?? 6} 關 · ${state.stageName} · 敵人 ${rem}/${tot}`;
      } else if (state.stageName) {
        $("roomCode").textContent = `房號 ${roomCode} · ${state.stageName}`;
      }
      $("status").textContent = state.winner === null
        ? (state.briefing ? `${state.stageName}：準備作戰` : `剩餘 ${state.left} 秒`)
        : solo ? (state.winner === 0 ? "六關全破！作戰勝利" : "作戰失敗")
        : state.winner < 0 ? "平手" : state.winner === slot ? "你贏了" : "對手獲勝";

      // Detect hits & skill bursts for visual feedback
      if (prev && prev.fighters.length === state.fighters.length) {
        state.fighters.forEach((f, idx) => {
          const old = prev.fighters[idx];
          if (!old) return;
          if (f.hp < old.hp) {
            const dmg = old.hp - f.hp;
            const col = idx === slot ? "#ff7b7b" : "#ffd685";
            popups.push({x: f.x, y: f.y - (f.z || 0) - 135, text: `-${dmg}`, color: col, life: 0.72});
            spawnSparks(f.x, f.y - (f.z || 0) - 78, col, dmg >= 30 ? 14 : 7);
            shake = Math.min(12, shake + (dmg >= 30 ? 7 : 3.5));
          }
          if (f.skill && f.skill !== old.skill) {
            const prof = profiles.get(f.character);
            spawnRing(f.x + f.facing * 45, f.y - (f.z || 0) - 70, prof?.color || "#7ee4ff", f.skill === "awaken" ? 150 : 95);
            shake = Math.min(12, shake + (f.skill === "awaken" ? 8 : 4));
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
    state = null;
    roomCode = null;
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

// Poll InputManager at 30Hz and send to server (captures one-shot presses cleanly).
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
    x: Math.round(cmd.x * 100) / 100,
    y: Math.round(cmd.y * 100) / 100,
    attack: cmd.held.has("attack") || cmd.pressed.has("attack"),
    guard: cmd.held.has("guard"),
    dash: queuedDash,
    jump: queuedJump,
    skill: queuedSkill,
  };
  queuedDash = false;
  queuedJump = false;
  queuedSkill = null;
  socket.send(JSON.stringify(payload));
}, 33);

function spawnSparks(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
    const spd = 95 + Math.random() * 190;
    particles.push({kind: "spark", x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 35, color, life: 0.28 + Math.random() * 0.18, max: 0.45, size: 3 + Math.random() * 3.5});
  }
}
function spawnRing(x, y, color, radius) {
  particles.push({kind: "ring", x, y, color, life: 0.34, max: 0.34, radius});
}

function drawBar(x, y, pct, color, width, height = 9) {
  const fill = Math.max(0, Math.min(1, pct)) * width;
  ctx.save();
  ctx.fillStyle = "#081422c8";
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
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#0b1420";
  ctx.fillRect(0, 0, w, h);

  // Full-bleed cover background of the active NTHU landmark
  const stageImg = stages[currentStageKey] || stages.lawn;
  if (stageImg?.complete && stageImg.naturalWidth) {
    const cover = Math.max(w / stageImg.naturalWidth, h / stageImg.naturalHeight);
    const dw = stageImg.naturalWidth * cover;
    const dh = stageImg.naturalHeight * cover;
    ctx.drawImage(stageImg, (w - dw) / 2, (h - dh) / 2, dw, dh);
    // Subtle lower-arena vignette so characters and combat effects pop clearly
    const grad = ctx.createLinearGradient(0, h * 0.45, 0, h);
    grad.addColorStop(0, "rgba(7,14,24,0.06)");
    grad.addColorStop(1, "rgba(7,14,24,0.34)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, h * 0.45, w, h * 0.55);
  }

  // World-space transform (960x500 logical arena mapped cleanly into the full viewport)
  const sx = w / 960, sy = h / 500;
  shake = Math.max(0, shake - dt * 28);
  const ox = shake ? Math.cos(t * 75) * shake : 0;
  const oy = shake ? Math.sin(t * 62) * shake * 0.5 : 0;

  ctx.save();
  ctx.scale(sx, sy);
  ctx.translate(ox, oy);

  if (state) {
    // Interpolate fighter transforms for fluid 60fps continuity
    const list = state.fighters.map((f, idx) => {
      let s = smooth.get(idx);
      if (!s || Math.hypot(f.x - s.x, f.y - s.y) > 220) {
        s = {x: f.x, y: f.y, z: f.z || 0, walkPhase: 0, atkPhase: 0};
        smooth.set(idx, s);
      }
      const k = 1 - Math.exp(-22 * dt);
      s.x += (f.x - s.x) * k;
      s.y += (f.y - s.y) * k;
      s.z += ((f.z || 0) - s.z) * k;
      s.walkPhase = f.moving ? (s.walkPhase + dt * 11) % 4 : 0;
      s.atkPhase = f.attack ? Math.min(1, s.atkPhase + dt * 10) : Math.max(0, s.atkPhase - dt * 12);
      return {f, idx, s};
    });

    for (const {f, idx, s} of list.sort((a, b) => a.s.y - b.s.y)) {
      if (f.hp <= 0 && f.character === "drone") continue;
      const profile = profiles.get(f.character);
      if (!profile) continue;

      // Pick the best pose frame (multi-frame walk/guard/hurt when available)
      const idle = profile.poses.idle;
      let pose = idle;
      let image = idle.image;
      if (f.hit && profile.hurtImg?.complete) {
        image = profile.hurtImg;
      } else if (f.attack) {
        pose = profile.poses.action;
        image = pose.image;
      } else if (f.guard && profile.guardImg?.complete) {
        image = profile.guardImg;
      } else if (f.moving && profile.walk) {
        const frame = profile.walk[Math.floor(s.walkPhase) % 4];
        if (frame?.complete && frame.naturalWidth) image = frame;
      }

      // Ground contact shadow (shrinks softly with jump height)
      const shadowScale = Math.max(0.45, 1 - s.z / 260);
      ctx.fillStyle = idx === slot ? "rgba(115,213,253,0.28)" : "rgba(6,12,20,0.48)";
      ctx.beginPath();
      ctx.ellipse(s.x, s.y + 2, 34 * shadowScale, 9 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
      if (idx === slot) {
        ctx.strokeStyle = "rgba(126,228,255,0.65)";
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // Procedural motion continuity: idle breathe, walk bob/lean, attack lunge, jump stretch
      const breathe = !f.moving && !f.attack && s.z <= 1 ? Math.sin(t * 3.4 + idx) * 0.016 : 0;
      const walkBob = f.moving && s.z <= 1 ? Math.abs(Math.sin(s.walkPhase * Math.PI * 0.5)) * 5 : 0;
      const lean = f.dash ? 0.16 : f.attack ? 0.09 * s.atkPhase : f.moving ? 0.05 : 0;
      const lungeX = f.attack ? f.facing * (10 * Math.sin(s.atkPhase * Math.PI)) : 0;
      const scaleX = 1 - breathe * 0.5 + (s.z > 8 ? -0.05 : 0);
      const scaleY = 1 + breathe + (s.z > 8 ? 0.07 : 0);

      if (image?.complete && image.naturalWidth) {
        const foot = pose.foot ?? [image.naturalWidth / 2, image.naturalHeight];
        const baseScale = (f.character === "drone" ? 158 : 192) / (idle.image.naturalHeight || 840);
        const drawW = image.naturalWidth * baseScale;
        const drawH = image.naturalHeight * baseScale;

        // Dash ghost afterimage
        if (f.dash) {
          ctx.save();
          ctx.globalAlpha = 0.28;
          ctx.translate(s.x - f.facing * 26, s.y - s.z - walkBob);
          ctx.scale(f.facing, 1);
          ctx.drawImage(image, -foot[0] * baseScale, -foot[1] * baseScale, drawW, drawH);
          ctx.restore();
        }

        ctx.save();
        ctx.translate(s.x + lungeX, s.y - s.z - walkBob);
        ctx.scale(f.facing * scaleX, scaleY);
        ctx.transform(1, 0, -lean, 1, 0, 0);
        if (f.hit) ctx.filter = "brightness(1.65)";
        if (f.hp <= 0) ctx.globalAlpha = 0.4;
        ctx.drawImage(image, -foot[0] * baseScale, -foot[1] * baseScale, drawW, drawH);
        ctx.restore();
      }

      // Attack / skill slash arc visual
      if (f.attack && s.atkPhase > 0.1 && s.atkPhase < 0.92) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = profile.color || "#7ee4ff";
        ctx.lineWidth = f.skill ? 7 : 4;
        ctx.globalAlpha = (1 - s.atkPhase) * 0.85;
        const r = f.skill === "awaken" ? 115 : f.skill ? 86 : 62;
        ctx.beginPath();
        ctx.arc(s.x + f.facing * 24, s.y - s.z - 84, r, f.facing > 0 ? -0.95 : Math.PI - 0.95, f.facing > 0 ? 0.75 : Math.PI + 0.75);
        ctx.stroke();
        ctx.restore();
      }

      // Guard energy barrier
      if (f.guard) {
        ctx.save();
        ctx.strokeStyle = "#7cead8";
        ctx.fillStyle = "rgba(124,234,216,0.12)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(s.x + f.facing * 12, s.y - s.z - 70, 42, 66, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      // Floating mini HP bar above each enemy drone in Solo mode
      if (solo && idx > 0 && f.hp > 0) {
        const bw = 64, bx = s.x - bw / 2, by = s.y - s.z - 162;
        ctx.fillStyle = "rgba(7,15,26,0.82)";
        ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
        ctx.fillStyle = "#ff7381";
        ctx.fillRect(bx, by, bw * Math.max(0, f.hp / (f.maxHp || 100)), 5);
      }
    }

    // Particles & skill shockwaves
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      const alpha = Math.max(0, p.life / p.max);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = alpha;
      if (p.kind === "spark") {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2); ctx.fill();
      } else {
        const cur = p.radius * (1 - alpha * 0.7);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 5 * alpha;
        ctx.beginPath(); ctx.arc(p.x, p.y, cur, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }

    // Floating damage numbers
    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.life -= dt;
      pop.y -= 42 * dt;
      if (pop.life <= 0) { popups.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.min(1, pop.life * 2);
      ctx.font = "900 20px system-ui";
      ctx.textAlign = "center";
      ctx.fillStyle = "#000000aa";
      ctx.fillText(pop.text, pop.x + 1.5, pop.y + 1.5);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }
  ctx.restore();

  // Top HUD (training-arena slanted style)
  if (state) drawHUD(dt);
}

function drawHUD(dt) {
  const w = viewW;
  ctx.save();
  ctx.scale(w / 960, w / 960);
  const me = state.fighters[slot] || state.fighters[0];
  const opp = solo
    ? state.fighters.slice(1).find(d => d.hp > 0) || state.fighters[1]
    : state.fighters[1 - slot];
  const pair = [
    {f: me, x: 24, label: `${profiles.get(me.character)?.name || ""} · 你`, accent: "#73d5fd", key: "me"},
    opp ? {
      f: opp, x: 642,
      label: solo ? `巡檢機小隊 (${state.enemiesRemaining}/${state.enemiesTotal})` : (profiles.get(opp.character)?.name || "對手"),
      accent: "#ff7b89", key: "opp"
    } : null
  ].filter(Boolean);

  for (const item of pair) {
    const {f, x, label, accent, key} = item;
    const prof = profiles.get(f.character);
    const wide = 242;
    ctx.fillStyle = "rgba(7,19,33,0.84)";
    ctx.fillRect(x - 4, 10, wide + 48, 68);
    ctx.fillStyle = accent;
    ctx.fillRect(x - 4, 10, 3, 68);
    if (prof?.portrait?.complete && prof.portrait.naturalWidth) {
      ctx.drawImage(prof.portrait, x + 2, 13, 35, 47);
    }
    const px = x + 41;
    ctx.fillStyle = "#eaf3ff";
    ctx.font = "bold 16px system-ui";
    ctx.fillText(label, px, 27);

    const maxHp = f.maxHp || 220;
    const hpPct = Math.max(0, f.hp / maxHp);
    const prevTrail = damageTrail.get(key) ?? hpPct;
    const trail = Math.max(hpPct, prevTrail - dt * 0.45);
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
  ctx.restore();
}

requestAnimationFrame(render);
