// Combat Engine 3.0 — Independent 4-Stage VFX & Unified Impact Presentation System
// Pooled emitters, additive slash trails, tinted afterimages, ground decals, shockwaves,
// energy distortion & dissolve effects. Every researcher has bespoke visual geometry.

import {combat} from "./tuning.mjs";
import {createVfxPools} from "./pool.mjs";

export const CHAR_VFX_THEMES = {
  fu:    {hot: "#ffe29a", main: "#ff7426", deep: "#b52b09", tint: [1.0, 0.56, 0.22], form: "fist"},
  sheng: {hot: "#f7f0c6", main: "#b8c668", deep: "#636d2c", tint: [0.85, 0.90, 0.50], form: "bastion"},
  xiang: {hot: "#e8fdff", main: "#3ec2ff", deep: "#0c58b8", tint: [0.30, 0.80, 1.00], form: "blade"},
  qi:    {hot: "#f6d6ff", main: "#b166ff", deep: "#581da8", tint: [0.76, 0.45, 1.00], form: "crystal"},
  xuan:  {hot: "#ebffc4", main: "#62df7e", deep: "#1c7a43", tint: [0.45, 0.95, 0.56], form: "botanical"},
  chi:   {hot: "#fff4c2", main: "#f0b44c", deep: "#8f5b14", tint: [1.00, 0.78, 0.36], form: "magnet"},
  min:   {hot: "#d8ffff", main: "#3be0e8", deep: "#0f6e82", tint: [0.28, 0.92, 0.96], form: "memory"},
  wei:   {hot: "#ffffd8", main: "#ffdf38", deep: "#7e3ff2", tint: [1.00, 0.90, 0.32], form: "lightning"},
  yun:   {hot: "#ffe6f5", main: "#ff78b4", deep: "#5cd6c8", tint: [1.00, 0.52, 0.76], form: "molecule"}
};

export const feedbackWeight = power => (power >= 6 ? 3 : power >= 4 ? 2 : 1);

function themeOf(id) {
  return CHAR_VFX_THEMES[id] ?? CHAR_VFX_THEMES.xiang;
}

const bakedCache = new Map();

function makeCanvas(size, painter) {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  ctx.translate(size / 2, size / 2);
  painter(ctx, size / 2);
  return c;
}

function getBakedArt(id) {
  if (bakedCache.has(id)) return bakedCache.get(id);
  const t = themeOf(id);

  // Bespoke per-researcher slash / release texture (160x160)
  const slashTex = makeCanvas(160, (ctx) => {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const grad = ctx.createLinearGradient(-68, 42, 68, -46);
    grad.addColorStop(0, t.deep + "00");
    grad.addColorStop(0.35, t.main + "cc");
    grad.addColorStop(0.78, t.hot);
    grad.addColorStop(1, t.main + "30");
    ctx.fillStyle = grad;
    ctx.strokeStyle = t.hot;

    switch (t.form) {
      case "blade": {
        // Razor-sharp double-crescent katana/cyber-blade arc
        ctx.beginPath();
        ctx.moveTo(-70, 44);
        ctx.bezierCurveTo(-24, 52, 38, 12, 72, -56);
        ctx.bezierCurveTo(42, 24, -18, 64, -70, 44);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-42, 42);
        ctx.quadraticCurveTo(22, 16, 68, -52);
        ctx.stroke();
        break;
      }
      case "fist": {
        // Explosive brawler shock-cone + knuckle comet
        ctx.beginPath();
        ctx.moveTo(-58, -26);
        ctx.quadraticCurveTo(28, -38, 70, 0);
        ctx.quadraticCurveTo(28, 38, -58, 26);
        ctx.quadraticCurveTo(-18, 0, -58, -26);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = t.hot;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(38, 0, 24, -0.95, 0.95);
        ctx.stroke();
        break;
      }
      case "bastion": {
        // Heavy vanguard shield-ram chevron wave
        for (let k = 0; k < 2; k++) {
          const ox = k * 20;
          ctx.beginPath();
          ctx.moveTo(-20 + ox, -48);
          ctx.lineTo(36 + ox, 0);
          ctx.lineTo(-20 + ox, 48);
          ctx.lineTo(-6 + ox, 0);
          ctx.closePath();
          ctx.fill();
        }
        break;
      }
      case "crystal": {
        // Clustered amethyst crystal spires
        const spires = [[-44, 28, -12, -26], [-14, 34, 24, -48], [16, 30, 62, -24]];
        for (const [x0, y0, x1, y1] of spires) {
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo((x0 + x1) * 0.5 - 10, (y0 + y1) * 0.5 - 8);
          ctx.lineTo(x1, y1);
          ctx.lineTo((x0 + x1) * 0.5 + 10, (y0 + y1) * 0.5 + 8);
          ctx.closePath();
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        break;
      }
      case "botanical": {
        // Sweeping emerald vine arc + 5-petal blossom
        ctx.beginPath();
        ctx.moveTo(-64, 38);
        ctx.bezierCurveTo(-18, 44, 34, 6, 62, -42);
        ctx.bezierCurveTo(26, 20, -18, 56, -64, 38);
        ctx.closePath();
        ctx.fill();
        for (let i = 0; i < 5; i++) {
          const a = (i * Math.PI * 2) / 5;
          ctx.save();
          ctx.translate(36 + Math.cos(a) * 10, -18 + Math.sin(a) * 10);
          ctx.rotate(a);
          ctx.beginPath();
          ctx.ellipse(0, 0, 9, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        break;
      }
      case "magnet": {
        // Orbiting railgun metal flechettes
        for (let i = 0; i < 6; i++) {
          const x = -52 + i * 21, y = 28 - i * 11;
          ctx.beginPath();
          ctx.moveTo(x - 10, y + 4);
          ctx.lineTo(x + 14, y - 12);
          ctx.lineTo(x + 6, y + 6);
          ctx.closePath();
          ctx.fill();
        }
        break;
      }
      case "memory": {
        // Cyan holographic memory pages & sonar arcs (zero shield!)
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = t.main;
        for (let i = 0; i < 3; i++) {
          const r = 26 + i * 16;
          ctx.beginPath();
          ctx.arc(-8, 0, r, -0.85, 0.85);
          ctx.stroke();
        }
        for (let i = 0; i < 4; i++) {
          const rx = -34 + i * 24, ry = 22 - i * 14;
          ctx.strokeStyle = t.hot;
          ctx.strokeRect(rx - 8, ry - 10, 16, 20);
        }
        break;
      }
      case "lightning": {
        // Jagged high-voltage thunderbolt
        const pts = [[-66, 34], [-28, -4], [-34, 14], [10, -24], [4, -2], [68, -48]];
        ctx.strokeStyle = t.main;
        ctx.lineWidth = 8;
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.6;
        ctx.stroke();
        break;
      }
      case "molecule": {
        // Pink-cyan hexagonal benzene ring + bond chain
        const nodes = [[-42, 24], [-14, 18], [8, -4], [36, -12], [54, -36]];
        ctx.strokeStyle = t.main;
        ctx.lineWidth = 3;
        ctx.beginPath();
        nodes.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
        for (const [nx, ny] of nodes) {
          ctx.fillStyle = t.hot;
          ctx.beginPath();
          ctx.arc(nx, ny, 6.5, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
    }
  });

  // Bespoke per-researcher hit-spark texture (128x128 — NO generic shared circle!)
  const sparkTex = makeCanvas(128, (ctx) => {
    ctx.strokeStyle = t.hot;
    ctx.fillStyle = t.main;
    ctx.lineCap = "round";
    switch (t.form) {
      case "blade": {
        // Twin asymmetric razor X-cuts
        for (const [ang, len, w] of [[-0.55, 58, 4.5], [0.72, 46, 3.2], [-0.12, 34, 2.2]]) {
          ctx.save();
          ctx.rotate(ang);
          ctx.fillStyle = t.main;
          ctx.beginPath();
          ctx.moveTo(-len, 0);
          ctx.quadraticCurveTo(0, -w, len, 0);
          ctx.quadraticCurveTo(0, w, -len, 0);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(-len * 0.65, -1, len * 1.3, 2);
          ctx.restore();
        }
        break;
      }
      case "fist": {
        // Asymmetric explosive star-burst + concussive ring
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = t.main;
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 7; i++) {
          const a = i * 0.9 + 0.2;
          const r1 = i % 2 ? 52 : 36;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
          ctx.lineTo(Math.cos(a + 0.12) * 22, Math.sin(a + 0.12) * 22);
          ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
          ctx.closePath();
          ctx.fillStyle = i % 2 ? t.hot : t.main;
          ctx.fill();
        }
        break;
      }
      case "bastion": {
        // Hexagonal heavy shield shock-plate
        ctx.lineWidth = 4;
        ctx.strokeStyle = t.hot;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          const x = Math.cos(a) * 38, y = Math.sin(a) * 38;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
        break;
      }
      case "crystal": {
        // 4-point faceted diamond shatter
        for (let i = 0; i < 4; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI) / 2 + 0.35);
          ctx.beginPath();
          ctx.moveTo(0, -8);
          ctx.lineTo(50, 0);
          ctx.lineTo(0, 8);
          ctx.lineTo(14, 0);
          ctx.closePath();
          ctx.fillStyle = i % 2 ? t.hot : t.main;
          ctx.fill();
          ctx.restore();
        }
        break;
      }
      case "botanical": {
        // 6-petal emerald floral impact bloom
        for (let i = 0; i < 6; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI) / 3);
          ctx.beginPath();
          ctx.ellipse(24, 0, 18, 6.5, 0, 0, Math.PI * 2);
          ctx.fillStyle = i % 2 ? t.hot : t.main;
          ctx.fill();
          ctx.restore();
        }
        break;
      }
      case "magnet": {
        // Sharp metallic rail-sparks + twin polarity arcs
        ctx.lineWidth = 3;
        ctx.strokeStyle = t.main;
        ctx.beginPath();
        ctx.arc(0, 0, 32, -0.9, 0.9);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 32, Math.PI - 0.9, Math.PI + 0.9);
        ctx.stroke();
        for (let i = 0; i < 5; i++) {
          const a = -0.8 + i * 0.4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
          ctx.lineTo(Math.cos(a) * 52, Math.sin(a) * 52);
          ctx.strokeStyle = t.hot;
          ctx.stroke();
        }
        break;
      }
      case "memory": {
        // Concentricrotated cyan memory-frame squares
        ctx.lineWidth = 2.6;
        for (let i = 0; i < 2; i++) {
          ctx.save();
          ctx.rotate(i * 0.78);
          ctx.strokeStyle = i ? t.hot : t.main;
          ctx.strokeRect(-28, -28, 56, 56);
          ctx.restore();
        }
        break;
      }
      case "lightning": {
        // Forked 5-branch electric discharge
        ctx.lineWidth = 3.2;
        for (let i = 0; i < 5; i++) {
          const a = i * 1.25;
          ctx.save();
          ctx.rotate(a);
          ctx.strokeStyle = i % 2 ? "#ffffff" : t.main;
          ctx.beginPath();
          ctx.moveTo(4, 0);
          ctx.lineTo(20, -9);
          ctx.lineTo(32, 7);
          ctx.lineTo(54, -4);
          ctx.stroke();
          ctx.restore();
        }
        break;
      }
      case "molecule": {
        // Linked molecular triad burst
        ctx.lineWidth = 3;
        ctx.strokeStyle = t.deep;
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI * 2) / 3 - 0.4;
          const nx = Math.cos(a) * 32, ny = Math.sin(a) * 32;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(nx, ny);
          ctx.stroke();
          ctx.fillStyle = t.hot;
          ctx.beginPath();
          ctx.arc(nx, ny, 9, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
    }
  });

  const entry = {slashTex, sparkTex, theme: t};
  bakedCache.set(id, entry);
  return entry;
}

export class EffectManager {
  constructor() {
    this.pools = createVfxPools();
    this.shake = 0;
    this.shakeEnabled = true;
    this.focal = null;
    this.quality = 2;
    this._seed = 1;
  }

  _rand() {
    this._seed = (this._seed * 1664525 + 1013904223) >>> 0;
    return this._seed / 4294967296;
  }

  get activeCount() {
    const p = this.pools;
    return p.particles.count + p.ribbons.count + p.afterimages.count +
      p.shockwaves.count + p.decals.count + p.numbers.count;
  }

  particleBudget() {
    return this.quality <= 1 ? 48 : this.quality < 1.8 ? 96 : 168;
  }

  spawnParticle(cfg) {
    if (this.pools.particles.count >= this.particleBudget()) return;
    const p = this.pools.particles.acquire();
    Object.assign(p, cfg);
  }

  spawnAfterimage(f, animInfo, atlasFrame) {
    if (this.quality <= 1 && this.pools.afterimages.count >= 6) return;
    const t = themeOf(f.id);
    const a = this.pools.afterimages.acquire();
    a.id = f.id;
    a.frame = animInfo?.pose ?? "idle_0";
    a.x = f.x;
    a.y = f.y;
    a.z = f.z;
    a.face = f.face;
    a.worldH = atlasFrame?.worldH ?? 156;
    a.pivotX = atlasFrame?.pivot?.[0] ?? 0.46;
    a.pivotY = atlasFrame?.pivot?.[1] ?? 0.99;
    a.life = f.id === "wei" ? 0.24 : 0.19;
    a.alpha = 0.44;
    a.tint = t.tint;
  }

  add(events, players = null) {
    for (let idx = 0; idx < events.length; idx++) {
      const ev = events[idx];
      if (!Number.isFinite(ev.x) || !Number.isFinite(ev.y)) continue;
      const id = ev.id ?? ev.source ?? "xiang";
      const t = themeOf(id);
      const weight = feedbackWeight(ev.power ?? 3);
      const face = ev.face ?? 1;
      const z = ev.z ?? 0;

      // Stage 1: Skill Anticipation / Prep
      if (ev.kind === "skill-prep") {
        const s = this.pools.shockwaves.acquire();
        s.x = ev.x - face * 18;
        s.y = ev.y;
        s.z = 2;
        s.r0 = 46;
        s.r1 = 10; // Inward gathering energy!
        s.width = 3.5;
        s.life = 0.18;
        s.color = t.hot;
        s.ground = true;
        s.kind = t.form;

        const count = this.quality <= 1 ? 3 : 6;
        for (let i = 0; i < count; i++) {
          const ang = (i * Math.PI * 2) / count;
          this.spawnParticle({
            x: ev.x + Math.cos(ang) * 34,
            y: ev.y + Math.sin(ang) * 12,
            z: 28 + (i % 3) * 18,
            vx: -Math.cos(ang) * 115,
            vy: -Math.sin(ang) * 40,
            vz: 45,
            size: 4.2,
            endSize: 1.2,
            gravity: 0,
            life: 0.18,
            color: t.main,
            core: t.hot,
            shape: t.form
          });
        }
        continue;
      }

      // Ground dust (run start, skid stop, jump, land, knockdown)
      if (ev.kind === "dust") {
        const puffs = this.quality <= 1 ? 3 : 6;
        for (let i = 0; i < puffs; i++) {
          const r = this._rand();
          this.spawnParticle({
            x: ev.x + (r - 0.5) * 26,
            y: ev.y + (this._rand() - 0.5) * 8,
            z: 3 + this._rand() * 6,
            vx: (face ? face * (35 + r * 55) : (r - 0.5) * 90),
            vy: (this._rand() - 0.5) * 24,
            vz: 28 + this._rand() * 42,
            size: 6 + r * 5,
            endSize: 13,
            gravity: 95,
            life: 0.26 + r * 0.12,
            color: "#cfdce8",
            core: "#eef6fc",
            shape: "dust",
            additive: false
          });
        }
        continue;
      }

      // Stage 2: Active Attack / Skill Release (Slash Trails + Ground Decals + Afterimages)
      if (ev.kind === "slash") {
        const r = this.pools.ribbons.acquire();
        r.id = id;
        r.x = ev.x;
        r.y = ev.y;
        r.z = z;
        r.face = face;
        r.radius = 58 + weight * 18;
        r.life = weight >= 3 ? 0.24 : 0.17;
        r.color = t.main;
        r.core = t.hot;
        r.style = t.form;

        if (weight >= 2 && this.quality > 1) {
          const d = this.pools.decals.acquire();
          d.x = ev.x;
          d.y = ev.y;
          d.face = face;
          d.radius = 44 + weight * 16;
          d.life = 0.55;
          d.color = t.main;
          d.kind = t.form;
        }

        if (players && (weight >= 2 || id === "xiang" || id === "wei")) {
          const owner = players[ev.sourceSlot];
          if (owner) this.spawnAfterimage(owner, {pose: "action_main"}, null);
        }
        continue;
      }

      // Stage 3: Unified Impact (Hit Spark, Shockwave, Debris, Camera Shake, Damage Number)
      if (ev.kind === "hit" || ev.kind === "block" || ev.kind === "reaction") {
        const blocked = ev.kind === "block";
        const shakeAmt = weight * 1.15 * combat.shakeScale * (blocked ? 0.45 : 1);
        if (this.shakeEnabled) {
          this.shake = Math.max(this.shake, shakeAmt);
        }
        if (ev.move === "awaken" && ev.sourceSlot === 0 && weight >= 3 && !blocked) {
          this.focal = {x: ev.x, life: 0.20};
        }

        const sw = this.pools.shockwaves.acquire();
        sw.x = ev.x;
        sw.y = ev.y;
        sw.z = z;
        sw.r0 = 10;
        sw.r1 = blocked ? 46 : 42 + weight * 24;
        sw.width = blocked ? 3 : 2.5 + weight * 1.4;
        sw.life = blocked ? 0.16 : 0.22;
        sw.color = blocked ? "#9be7ff" : t.hot;
        sw.ground = false;
        sw.kind = blocked ? "guard" : t.form;

        // Bespoke directional sparks
        const sparkCount = this.quality <= 1 ? 4 : 5 + weight * 3;
        for (let i = 0; i < sparkCount; i++) {
          const spread = (this._rand() - 0.5) * 1.5;
          const speed = 130 + this._rand() * (110 + weight * 65);
          this.spawnParticle({
            x: ev.x,
            y: ev.y,
            z,
            vx: face * Math.cos(spread) * speed,
            vy: Math.sin(spread) * speed * 0.35,
            vz: 65 + this._rand() * 165,
            size: 3.2 + weight * 1.1,
            endSize: 0.6,
            gravity: 540,
            life: 0.18 + this._rand() * 0.14,
            color: blocked ? "#8ce6ff" : t.main,
            core: "#ffffff",
            shape: t.form,
            angle: spread
          });
        }

        if (ev.amount) {
          const num = this.pools.numbers.acquire();
          num.x = ev.x + (this._rand() - 0.5) * 14;
          num.y = ev.y;
          num.z = z + 26;
          num.vx = face * 26;
          num.vz = 115 + weight * 18;
          num.text = ev.name ? `${ev.name} ${ev.amount}` : String(ev.amount);
          num.color = blocked ? "#a8ebff" : weight >= 3 ? t.hot : "#fff5de";
          num.scale = blocked ? 0.88 : 0.95 + weight * 0.14;
          num.life = 0.56;
        }
        continue;
      }

      // Stage 4: Skill Dissolve / Recovery Aura
      if (ev.kind === "skill-dissolve" || ev.kind === "support" || ev.kind === "ukemi") {
        const motes = this.quality <= 1 ? 4 : 8;
        for (let i = 0; i < motes; i++) {
          const ang = (i * Math.PI * 2) / motes + this._rand() * 0.4;
          this.spawnParticle({
            x: ev.x + Math.cos(ang) * 24,
            y: ev.y + Math.sin(ang) * 10,
            z: Math.max(10, z - 20 + this._rand() * 45),
            vx: Math.cos(ang) * 32,
            vy: Math.sin(ang) * 14,
            vz: 75 + this._rand() * 55,
            size: 3.8,
            endSize: 0.4,
            gravity: -40,
            life: 0.32 + this._rand() * 0.15,
            color: t.main,
            core: t.hot,
            shape: t.form
          });
        }
      }
    }
  }

  step(dt) {
    if (this.focal) {
      this.focal.life = Math.max(0, this.focal.life - dt);
      if (this.focal.life <= 0) this.focal = null;
    }
    this.shake = this.shakeEnabled ? Math.max(0, this.shake - dt * 36) : 0;

    this.pools.particles.stepAll(dt, (p, d) => {
      p.age += d;
      if (p.age >= p.life) return false;
      p.x += p.vx * d;
      p.y += p.vy * d;
      p.z = Math.max(0, p.z + p.vz * d);
      p.vz -= p.gravity * d;
      p.vx *= p.drag;
      p.vy *= p.drag;
      return true;
    });

    this.pools.ribbons.stepAll(dt, (r, d) => (r.age += d) < r.life);
    this.pools.afterimages.stepAll(dt, (a, d) => (a.age += d) < a.life);
    this.pools.shockwaves.stepAll(dt, (s, d) => (s.age += d) < s.life);
    this.pools.decals.stepAll(dt, (dec, d) => (dec.age += d) < dec.life);
    this.pools.numbers.stepAll(dt, (n, d) => {
      n.age += d;
      if (n.age >= n.life) return false;
      n.x += n.vx * d;
      n.z += n.vz * d;
      n.vz -= 240 * d;
      return true;
    });
  }

  drawFloor(ctx) {
    if (this.quality <= 1) return;
    const decals = this.pools.decals.active;
    const waves = this.pools.shockwaves.active;
    if (!decals.length && !waves.length) return;

    ctx.save();
    for (let i = 0; i < decals.length; i++) {
      const d = decals[i];
      const fade = 1 - d.age / d.life;
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.scale(d.face, 0.36);
      ctx.globalAlpha = fade * 0.42;
      ctx.strokeStyle = d.color;
      ctx.lineWidth = 3;
      if (d.kind === "crystal" || d.kind === "memory") {
        // Arcane / Memory geometric floor array
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3 + d.age * 1.4;
          const x = Math.cos(a) * d.radius, y = Math.sin(a) * d.radius;
          if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
      } else {
        // Directional ground slash / scorch / fissure
        ctx.beginPath();
        ctx.moveTo(-d.radius * 0.8, 0);
        ctx.lineTo(d.radius, -8);
        ctx.lineTo(d.radius * 0.65, 10);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (let i = 0; i < waves.length; i++) {
      const s = waves[i];
      if (!s.ground) continue;
      const t = s.age / s.life;
      const r = s.r0 + (s.r1 - s.r0) * t;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(1, 0.38);
      ctx.globalAlpha = (1 - t) * 0.65;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(2, r), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  projectile(ctx, p) {
    const ownerId = p.id ?? p.owner?.id ?? "xiang";
    const art = getBakedArt(ownerId);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.translate(p.x, p.y - p.z);
    ctx.scale(Math.sign(p.vx) || 1, 1);
    ctx.globalAlpha = 0.90;
    if (art.slashTex) {
      ctx.drawImage(art.slashTex, -p.radius * 1.25, -p.radius * 1.1, p.radius * 2.5, p.radius * 2.2);
    }
    ctx.restore();
  }

  draw(ctx, delta) {
    this.step(delta);

    // 1. Additive Slash Ribbons & Bespoke Hit Sparks
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    const ribbons = this.pools.ribbons.active;
    for (let i = 0; i < ribbons.length; i++) {
      const r = ribbons[i];
      const t = r.age / r.life;
      const fade = 1 - t;
      const art = getBakedArt(r.id);
      if (!art.slashTex) continue;
      const w = (r.radius * 2.1) * (0.92 + t * 0.24);
      ctx.save();
      ctx.translate(r.x, r.y - r.z);
      ctx.scale(r.face, 1);
      ctx.globalAlpha = fade * 0.88;
      ctx.drawImage(art.slashTex, -w * 0.46, -w * 0.50, w, w);
      ctx.restore();
    }

    const waves = this.pools.shockwaves.active;
    for (let i = 0; i < waves.length; i++) {
      const s = waves[i];
      if (s.ground) continue;
      const t = s.age / s.life;
      const fade = 1 - t;
      const y = s.y - s.z;
      // Find matching character spark geometry
      let sparkOwner = "xiang";
      for (const [cid, th] of Object.entries(CHAR_VFX_THEMES)) {
        if (th.form === s.kind) { sparkOwner = cid; break; }
      }
      const art = getBakedArt(sparkOwner);
      const size = (s.r0 + (s.r1 - s.r0) * t) * 1.85;
      if (s.kind === "guard") {
        // Crisp geometric parry chevron (NOT a round bubble!)
        ctx.save();
        ctx.translate(s.x, y);
        ctx.globalAlpha = fade * 0.82;
        ctx.strokeStyle = "#8ce8ff";
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-12, -26);
        ctx.lineTo(14, 0);
        ctx.lineTo(-12, 26);
        ctx.stroke();
        ctx.restore();
      } else if (art.sparkTex) {
        ctx.save();
        ctx.translate(s.x, y);
        ctx.globalAlpha = fade * 0.92;
        ctx.drawImage(art.sparkTex, -size * 0.5, -size * 0.5, size, size);
        ctx.restore();
      }
    }

    // 2. Pooled Particles (sparks, shards, petals, memory glyphs, lightning arcs, dust)
    const parts = this.pools.particles.active;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      const t = p.age / p.life;
      const fade = 1 - t;
      const sz = p.size + (p.endSize - p.size) * t;
      const py = p.y - p.z;
      ctx.save();
      ctx.globalCompositeOperation = p.additive ? "lighter" : "source-over";
      ctx.globalAlpha = fade * (p.shape === "dust" ? 0.36 : 0.88);
      ctx.translate(p.x, py);
      if (p.shape === "dust") {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, sz, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === "memory" || p.shape === "crystal") {
        ctx.rotate(t * 4);
        ctx.strokeStyle = p.core;
        ctx.fillStyle = p.color;
        ctx.fillRect(-sz, -sz, sz * 2, sz * 2);
      } else {
        const ang = Math.atan2(-p.vz * 0.4 + p.vy, p.vx || 1);
        ctx.rotate(ang);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(-sz * 2.2, 0);
        ctx.lineTo(0, -sz * 0.65);
        ctx.lineTo(sz * 2.2, 0);
        ctx.lineTo(0, sz * 0.65);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();

    // 3. Crisp Damage Numbers & Reaction Callouts
    const nums = this.pools.numbers.active;
    if (nums.length) {
      ctx.save();
      ctx.textAlign = "center";
      for (let i = 0; i < nums.length; i++) {
        const n = nums[i];
        const t = n.age / n.life;
        ctx.globalAlpha = Math.min(1, (1 - t) * 1.35);
        const fontPx = Math.round(20 * n.scale);
        ctx.font = `800 ${fontPx}px system-ui, sans-serif`;
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = "#08111f";
        ctx.fillStyle = n.color;
        const py = n.y - n.z;
        ctx.strokeText(n.text, n.x, py);
        ctx.fillText(n.text, n.x, py);
      }
      ctx.restore();
    }
  }
}
