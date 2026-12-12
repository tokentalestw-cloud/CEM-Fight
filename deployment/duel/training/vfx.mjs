import {sceneColor} from "./scene-art.mjs";
import {drawFinalEvent,finalEvent,finalEventArt} from "./r07-r09-production-art.mjs";
import {r06Impact,usesR06Art} from "./r06-production-art.mjs";
import {r02Event,usesR02Art} from "./r02-production-art.mjs";
import {r01Impact,usesR01Art} from "./r01-production-art.mjs";
import {r03Impact,r03Slash,usesR03Art} from "./r03-production-art.mjs";
import {r04Impact,r04Release,usesR04Art} from "./r04-production-art.mjs";
import {r05RootImpact,optimizeR05,usesR05Art} from "./r05-production-art.mjs";
import {skillMotion,skillPolish} from "./skill-motion.mjs";
import {pilotImpactArt,pilotReleaseArt,pilotSprite} from "./skill-pilot-art.mjs";
import {RosterEffects} from "./roster-effects.mjs";
import {drawSliceProjectile,drawRosterImpact} from "./slice-art.mjs";
import {cinematics,preloadCinematic,drawCinematicBackdrop,drawCinematicTitle} from "./cinematic.mjs";
// Combat Engine 3.0 — Independent 4-Stage VFX & Unified Impact Presentation System
// Pooled emitters, additive slash trails, tinted afterimages, ground decals, shockwaves,
// energy distortion & dissolve effects. Every researcher has bespoke visual geometry.

import {signatures, skillIndex, drawSignature} from "./signature-skills.mjs";
import {combat} from "./tuning.mjs";
import {choosePose} from "./clips.mjs";
import {productionManifest} from "./production-manifest.mjs";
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
  yun:   {hot: "#ffe6f5", main: "#ff78b4", deep: "#5cd6c8", tint: [1.00, 0.52, 0.76], form: "molecule"},
  george:{hot:"#fff2b7", main:"#ff9c45", deep:"#754023", tint:[1,.76,.47], form:"fist"},
  tr:    {hot:"#f4ffff", main:"#68deff", deep:"#387dc4", tint:[.64,.92,1], form:"crystal"},
  hy:    {hot: "#ebffff", main: "#3df2ff", deep: "#ffbe42", tint: [0.32, 0.94, 1.00], form: "electrochem"}
};

export const feedbackWeight = power => (power >= 6 ? 3 : power >= 4 ? 2 : 1);

function themeOf(id,materials=null) {
  const theme=CHAR_VFX_THEMES[id]??CHAR_VFX_THEMES.xiang;
  if(!materials)return theme;
  return {...theme,hot:sceneColor(theme.hot,materials,.65),main:sceneColor(theme.main,materials,.48),deep:sceneColor(theme.deep,materials,.38)};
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

function getBakedArt(id,materials=null) {
  const key=id+"|"+(materials?.light??"")+"|"+(materials?.shade??"");
  if (bakedCache.has(key)) return bakedCache.get(key);
  const t = themeOf(id,materials);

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
      case "electrochem": {
        // Cyclic Voltammetry (CV) duck-shaped redox hysteresis curve + coin cell glint!
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = t.main;
        ctx.beginPath();
        ctx.moveTo(-62, 18);
        ctx.bezierCurveTo(-24, 14, -6, -8, 12, -52); // Anodic oxidation peak!
        ctx.bezierCurveTo(26, -18, 48, -14, 66, -18);
        ctx.bezierCurveTo(32, -4, 12, 16, -8, 48);   // Cathodic reduction peak!
        ctx.bezierCurveTo(-26, 22, -46, 22, -62, 18);
        ctx.stroke();
        ctx.lineWidth = 2;
        ctx.strokeStyle = t.deep;
        ctx.stroke();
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
      case "electrochem": {
        // Lithium-ion +/- terminal discharge burst + voltage spikes
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = t.main;
        ctx.strokeRect(-24, -14, 48, 28);
        ctx.strokeStyle = t.deep;
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + 0.25;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 16, Math.sin(a) * 16);
          ctx.lineTo(Math.cos(a + 0.14) * 34, Math.sin(a + 0.14) * 34);
          ctx.lineTo(Math.cos(a) * 52, Math.sin(a) * 52);
          ctx.stroke();
        }
        break;
      }
    }
  });

  const entry = {slashTex, sparkTex, theme: t};
  if(bakedCache.size>=24)bakedCache.delete(bakedCache.keys().next().value);
  bakedCache.set(key, entry);
  return entry;
}

export class EffectManager {
  constructor() {
    this.pools = createVfxPools();
    this.rosterEffects = new RosterEffects();
    this.shake = 0;
    this.reducedMotion = Boolean(globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    this.shakeEnabled = !this.reducedMotion;
    this.flashEnabled = !this.reducedMotion;
    this.focal = null;
    this.cinematic=null;
    this.quality = 2;
    this._seed = 1;
  }

  _rand() {
    this._seed = (this._seed * 1664525 + 1013904223) >>> 0;
    return this._seed / 4294967296;
  }

  get activeCount() {
    const p = this.pools;
    return this.rosterEffects.effects.count + p.particles.count + p.ribbons.count + p.afterimages.count +
      p.shockwaves.count + p.decals.count + p.numbers.count;
  }

  particleBudget() {
    return this.quality <= 1 ? 48 : this.quality < 1.8 ? 96 : this.quality <= 2 ? 168 : 200;
  }

  spawnParticle(cfg) {
    if (this.pools.particles.count >= this.particleBudget()) return;
    const p = this.pools.particles.acquire();
    Object.assign(p, cfg);
  }

  attachTrail(id, y, face, from, to) {
    const color = themeOf(id,this.stageMaterials);
    const ribbon = this.pools.ribbons.acquire();
    Object.assign(ribbon,{id,y,face,style:"authoredTrail",life:.11,color:color.main,core:color.hot,
      prep:false,sockets:{from:{x:from.x,z:y-from.y},to:{x:to.x,z:y-to.y}},signature:null,ultimate:false});
  }

  spawnAfterimage(f) {
    if (this.reducedMotion) return;
    if (this.quality <= 1 && this.pools.afterimages.count >= 6) return;
    const t = themeOf(f.id,this.stageMaterials);
    const a = this.pools.afterimages.acquire();
    a.id = f.id;
    a.authored = productionManifest[f.id] ? (choosePose(f).authored ?? null) : null;
    a.frame = "action_main";
    a.x = f.x;
    a.y = f.y;
    a.z = f.z;
    a.face = f.face;
    a.life = f.id === "wei" ? 0.24 : 0.19;
    a.alpha = 0.44;
    a.tint = t.tint;
  }

  add(events, players = null) {
    for (let idx = 0; idx < events.length; idx++) {
      const ev = events[idx];
      if (!Number.isFinite(ev.x) || !Number.isFinite(ev.y)) continue;
      const id = ev.id ?? ev.source ?? "xiang";
      const t = themeOf(id,this.stageMaterials);
      const weight = feedbackWeight(ev.power ?? 3);
      const face = ev.face ?? 1;
      const z = ev.z ?? 0;
      const painted=pilotImpactArt(ev,id);
      if (painted && this.pools.ribbons.count < (this.quality<=1?7:12)) {
        Object.assign(this.pools.ribbons.acquire(),{style:"pilotImpact",painted,x:ev.x,y:ev.y,z,
          face,fire:id==="fu",roots:id==="xuan",crystals:id==="qi",steel:id==="xiang",guarded:ev.kind==="block",falling:skillMotion && id==="xiang" && ev.move==="awaken",life:.23});
      }
      const shieldArt=id==="sheng" && (ev.move==="skill1" || ev.move==="skill2" || ev.move==="awaken") && usesR02Art();
      if(shieldArt){
        const style=ev.kind==="slash" && ev.move==="awaken" && ev.pulse===1 ? "r02Slam" :
          (ev.kind==="hit" || ev.kind==="block") ? ev.vfxKind==="counter_wall_impact"?"r02Counter":"r02Impact" : null;
        if(style && this.pools.ribbons.count<(this.quality<=1?7:12)){
          Object.assign(this.pools.ribbons.acquire(),{style,x:ev.x,y:ev.y,z,face,life:style==="r02Slam"?.46:.25});
        }
      }
      const magnetArt=id==="chi" && (ev.move==="skill1" || ev.move==="skill2" || ev.move==="awaken") && usesR06Art();
      if(magnetArt){
        const contact=ev.kind==="hit" || ev.kind==="block";
        const style=ev.vfxKind==="metal_slam" && contact ? "r06Slam" :
          contact && ev.move==="skill2" && ev.kind==="hit" ? "r06Pull" :
          contact ? "r06Impact" : ev.kind==="slash" && ev.move==="skill2" ? "r06Field" : null;
        if(style && this.pools.ribbons.count<(this.quality<=1?7:12)){
          Object.assign(this.pools.ribbons.acquire(),{style,x:ev.x,y:ev.y,z,face,
            targetSlot:style==="r06Pull"?ev.targetSlot:null,startX:ev.x,life:style==="r06Slam"?.44:style==="r06Pull"?.39:.23});
        }
      }
      const finalArt=finalEventArt(id,ev.move);
      if(finalArt){
        const mode=finalEvent(finalArt,ev,id);
        if(mode && this.pools.ribbons.count<(this.quality<=1?7:12)){
          const from=ev.fxFrom??ev.artOrigin;
          Object.assign(this.pools.ribbons.acquire(),{style:"finalProduction",art:finalArt,mode,
            x:ev.x,y:ev.y,z,face,fromX:from?.x,fromY:from?.y,
            life:mode==="rewind"?.44:mode==="compress"?.28:mode==="impact"?.20:.34});
        }
      }
      const bespoke=shieldArt || magnetArt || finalArt || this.rosterEffects.add(ev,this.quality);
      if(bespoke && ev.kind==="slash" && ev.move==="awaken" && !(ev.pulse>0) &&
        cinematics[id] && this.quality>1 && !this.reducedMotion && this.flashEnabled){
        preloadCinematic(id);
        this.cinematic={id,face,x:ev.originX??ev.x,y:ev.y,z:z*.45,age:0,life:.88,strength:.36};
      }
      // Keep damage numbers and guard feedback on the shared impact path.
      if (bespoke && ev.kind!=="hit" && ev.kind!=="block")continue;

      // Stage 1: Skill Anticipation / Prep
      if (ev.kind === "skill-prep") {
        if (id==="xiang" && ev.move==="awaken") continue;
        const signature = signatures[id]?.[skillIndex[ev.move]];
        if (ev.move === "awaken" && !this.reducedMotion && this.flashEnabled) preloadCinematic(id);
        if (signature && this.pools.ribbons.count < (this.quality <= 1 ? 6 : 12)) {
          const glyph = this.pools.ribbons.acquire();
          Object.assign(glyph,{id,x:ev.x,y:ev.y,z,face,radius:ev.move==="awaken"?62:39,
            life:.24,color:t.main,core:t.hot,signature,prep:true,style:"signaturePrep",
            ultimate:false,sockets:null});
        }
        if(this.reducedMotion)continue;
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
            color: this.stageMaterials?.dust ?? "#cfdce8",
            core: this.stageMaterials?.dustCore ?? "#eef6fc",
            shape: "dust",
            additive: false
          });
        }
        continue;
      }

      // Stage 2: Active Attack / Skill Release (Slash Trails + Ground Decals + Afterimages)
      if (ev.kind === "slash") {
        if (ev.vfxKind === "bicycle" || ev.vfxKind === "skyblade") continue;
        const r = this.pools.ribbons.acquire();
        r.id = id;
        r.prep = false;
        r.x = ev.x;
        r.y = ev.y;
        r.z = z;
        r.face = face;
        r.radius = ev.vfxKind === "cvcurve" ? 118 : 58 + weight * 18;
        r.life = ev.vfxKind === "cvcurve" ? 0.46 : (weight >= 3 ? 0.24 : 0.17);
        r.color = t.main;
        r.core = t.hot;
        r.style = ev.vfxKind ?? t.form;
        const release = pilotReleaseArt(id,ev.move,ev.pulse);
        if (release) {
          r.style="pilotRelease";
          r.painted=release;
        }
        r.sockets = ev.sockets ?? null;
        r.signature = signatures[id]?.[skillIndex[ev.move]] ?? null;
        r.ultimate = ev.move === "awaken" && r.signature && (ev.pulse ?? 0) === 0;
        if (r.ultimate) {
          r.radius = Math.max(104,Math.min(134,(ev.range ?? 198)*.5));
          r.life = .65;
          if(cinematics[id] && !this.reducedMotion && this.flashEnabled){
            preloadCinematic(id);
            this.cinematic={id,face,x:ev.originX ?? ev.x,y:ev.y,z:ev.z*.45,age:0,life:1.14,strength:id==="qi" && usesR04Art() ? .30 : release ? .62 : 1};
          }
        } else if (r.signature) {
          r.radius *= 1.27;
          r.life = .37;
        }

        if (ev.vfxKind === "paper") {
          const sheets = this.quality <= 1 ? 4 : 8;
          for (let i = 0; i < sheets; i++) {
            const r1 = this._rand(), r2 = this._rand();
            this.spawnParticle({
              x: ev.x + face * (r1 * 36),
              y: ev.y + (r2 - 0.5) * 28,
              z: z - 18 + r2 * 44,
              vx: face * (185 + r1 * 165),
              vy: (r2 - 0.5) * 60,
              vz: 40 + r1 * 85,
              size: 9,
              endSize: 8,
              gravity: 210,
              life: 0.44 + r1 * 0.18,
              color: "#f7fbff",
              core: "#ff3b4e",
              shape: "paper",
              additive: false
            });
          }
        } else if (ev.vfxKind === "battery" || ev.vfxKind === "coincell" || ev.vfxKind === "cell18650") {
          const cells = this.quality <= 1 ? 3 : 5;
          for (let i = 0; i < cells; i++) {
            const r1 = this._rand();
            this.spawnParticle({
              x: ev.x,
              y: ev.y + (this._rand() - 0.5) * 20,
              z: z + (r1 - 0.5) * 32,
              vx: face * (160 + r1 * 150),
              vy: (this._rand() - 0.5) * 45,
              vz: 70 + r1 * 90,
              size: 7.5,
              endSize: 6.5,
              gravity: 340,
              life: 0.34 + r1 * 0.12,
              color: "#dce8f5",
              core: "#3df2ff",
              shape: "coincell",
              additive: false
            });
          }
        }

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

        if (players && (weight >= 2 || id === "xiang" || id === "wei" || id === "hy")) {
          const owner = players[ev.sourceSlot];
          if (owner) {
            this.spawnAfterimage(owner);
            if(id==="xiang" && ev.move==="skill1" && this.quality>1 && usesR03Art()){
              this.spawnAfterimage({...owner,x:owner.x-owner.face*31});
            }
          }
        }
        continue;
      }

      // Stage 3: Unified Impact (Hit Spark, Shockwave, Debris, Camera Shake, Damage Number)
      if (ev.kind === "hit" || ev.kind === "block" || ev.kind === "reaction") {
        const blocked = ev.kind === "block";
        const shakeAmt = Math.min(6, weight * 2.35 * combat.shakeScale * (blocked ? 0.42 : 1.2));
        if (this.shakeEnabled) {
          this.shake = Math.max(this.shake, shakeAmt);
        }
        if (!this.reducedMotion && ev.move === "awaken" && ev.sourceSlot === 0 && weight >= 3 && !blocked) {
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

        // Bespoke directional sparks (plus flying papers or coin cells on Boss HY hits!)
        const pShape = ev.vfxKind === "paper"
          ? "paper"
          : (ev.vfxKind === "coincell" || ev.vfxKind === "battery") ? "coincell" : t.form;
        const sparkCount = this.quality <= 1 ? 4 : 5 + weight * 3;
        for (let i = 0; i < sparkCount; i++) {
          const spread = (this._rand() - 0.5) * 1.5;
          const speed = 130 + this._rand() * (110 + weight * 65);
          const isSolid = pShape === "paper" || pShape === "coincell";
          this.spawnParticle({
            x: ev.x,
            y: ev.y,
            z,
            vx: face * Math.cos(spread) * speed,
            vy: Math.sin(spread) * speed * 0.35,
            vz: 65 + this._rand() * 165,
            size: isSolid ? 8.2 : 3.2 + weight * 1.1,
            endSize: isSolid ? 7.0 : 0.6,
            gravity: isSolid ? 280 : 540,
            life: (isSolid ? 0.36 : 0.18) + this._rand() * 0.14,
            color: blocked ? "#8ce6ff" : (pShape === "paper" ? "#ffffff" : t.main),
            core: pShape === "paper" ? "#ff3348" : "#ffffff",
            shape: pShape,
            angle: spread,
            additive: !isSolid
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
    this.rosterEffects.step(dt);
    if (this.focal) {
      this.focal.life = Math.max(0, this.focal.life - dt);
      if (this.focal.life <= 0) this.focal = null;
    }
    if(this.cinematic && (this.cinematic.age+=dt)>=this.cinematic.life)this.cinematic=null;
    this.shake = this.shakeEnabled ? Math.max(0, this.shake - dt * 39) : 0;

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

  bicycle(ctx, x, y, facing, angle = 0) {
    if (typeof Image === "undefined") return;
    if (!this.bicycleImage) {
      this.bicycleImage = new Image();
      this.bicycleImage.src = "/duel/art/campus-bicycle.webp";
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing, 1);
    ctx.rotate(angle);
    const art = this.bicycleImage;
    if (art.complete && art.naturalWidth) {
      const width = 94, height = width * art.naturalHeight / art.naturalWidth;
      ctx.drawImage(art, -width / 2, -height / 2, width, height);
    } else {
      ctx.strokeStyle = "#e8a77b";ctx.lineWidth = 4;
      ctx.beginPath();ctx.arc(-27, 11, 15, 0, Math.PI * 2);
      ctx.moveTo(42,11);ctx.arc(27, 11, 15, 0, Math.PI * 2);
      ctx.moveTo(-27,11);ctx.lineTo(-9,-12);ctx.lineTo(7,11);ctx.lineTo(-27,11);
      ctx.moveTo(7,11);ctx.lineTo(20,-15);ctx.lineTo(27,11);ctx.stroke();
    }
    ctx.restore();
  }

  projectile(ctx, p) {
    if(drawSliceProjectile(ctx,p,this.reducedMotion || this.quality<=1))return;
    const dir = Math.sign(p.vx) || 1;
    if (p.kind === "bicycle") {
      this.bicycle(ctx, p.x, p.y - p.z, dir, (p.age ?? 0) * .09);
      return;
    }
    const spin = (p.age ?? 0) * 0.32;
    ctx.save();
    ctx.translate(p.x, p.y - p.z);

    // 1. CR2032 Coin Cell Projectile (gleaming metallic silver button cell + '+' stamp + Li-ion arc)
    if (p.kind === "coincell") {
      ctx.save();
      ctx.rotate(spin * dir);
      // Outer lithium-ion glow
      ctx.strokeStyle = "#48f2ff";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 20, 13, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Stainless metallic casing
      const g = ctx.createLinearGradient(-16, -12, 16, 12);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.45, "#cfdbe8");
      g.addColorStop(0.8, "#7e90a6");
      g.addColorStop(1, "#e2edf7");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, 17, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#3a4b60";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Inner sealing ring & '+' mark
      ctx.beginPath();
      ctx.ellipse(0, -1, 12.5, 7.5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "#5c7088";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "#223247";
      ctx.font = "800 9px monospace";
      ctx.textAlign = "center";
      ctx.fillText("+2032", 0, 2.5);
      ctx.restore();
      ctx.restore();
      return;
    }

    // 2. 18650 Cylindrical Lithium-Ion Battery Projectile
    if (p.kind === "cell18650") {
      ctx.save();
      ctx.scale(dir, 1);
      ctx.rotate(-0.12 + Math.sin(spin) * 0.08);
      // Positive terminal cap ('+' button top)
      ctx.fillStyle = "#e3edf7";
      ctx.fillRect(22, -6, 5, 12);
      // Negative flat metallic base
      ctx.fillRect(-26, -10, 4, 20);
      // Cobalt-blue & cyan 18650 shrink-wrap cylinder
      const bg = ctx.createLinearGradient(0, -11, 0, 11);
      bg.addColorStop(0, "#6ceeff");
      bg.addColorStop(0.35, "#1982e8");
      bg.addColorStop(0.85, "#0b3d8c");
      bg.addColorStop(1, "#3ba6ff");
      ctx.fillStyle = bg;
      ctx.fillRect(-22, -11, 44, 22);
      ctx.strokeStyle = "#bef8ff";
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-22, -11, 44, 22);
      // Printed '18650' label (un-mirrored so text reads cleanly left-to-right in both directions)
      ctx.save();
      ctx.scale(dir, 1);
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 9px monospace";
      ctx.textAlign = "center";
      ctx.fillText("18650+", 0, 3);
      ctx.restore();
      // Crackling electric plasma arc
      ctx.strokeStyle = "#8cfaff";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-24, -14);
      ctx.lineTo(-6, -18 + (p.age % 2) * 5);
      ctx.lineTo(10, -13);
      ctx.lineTo(26, -16);
      ctx.stroke();
      ctx.restore();
      ctx.restore();
      return;
    }

    // 3. Flying Academic Manuscript / Paper Storm Projectile
    if (p.kind === "paper") {
      for (let k = -1; k <= 1; k++) {
        ctx.save();
        ctx.translate(k * -11 * dir, k * 8);
        ctx.rotate(dir * (0.22 + k * 0.28) + Math.sin(spin + k) * 0.18);
        ctx.fillStyle = "#f9fcff";
        ctx.strokeStyle = "#6c829e";
        ctx.lineWidth = 1.3;
        ctx.fillRect(-14, -18, 28, 36);
        ctx.strokeRect(-14, -18, 28, 36);
        // Miniature paper title & text lines
        ctx.fillStyle = "#24364d";
        ctx.fillRect(-10, -13, 20, 2.5);
        for (let ln = 0; ln < 4; ln++) {
          ctx.fillStyle = "#6c7f96";
          ctx.fillRect(-10, -7 + ln * 4, 18, 1.4);
        }
        // Miniature CV/bar figure + bright RED revision circle & slash!
        ctx.strokeStyle = "#1c88e5";
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-9, 8, 12, 7);
        ctx.strokeStyle = "#ff2b45";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(4, 4, 6, 0, Math.PI * 2);
        ctx.moveTo(-8, 12);
        ctx.lineTo(10, -4);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    // 4. Traveling CV / Charge-Discharge Waveform Projectile
    if (p.kind === "cvcurve") {
      ctx.scale(dir, 1);
      ctx.globalCompositeOperation = this.stageMaterials ? "screen" : "lighter";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#3df2ff";
      ctx.beginPath();
      ctx.moveTo(-42, 16);
      ctx.bezierCurveTo(-16, 12, -4, -6, 10, -38);
      ctx.bezierCurveTo(22, -12, 34, -10, 46, -14);
      ctx.bezierCurveTo(22, 0, 8, 14, -6, 36);
      ctx.closePath();
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffd257";
      ctx.stroke();
      ctx.restore();
      return;
    }

    const ownerId = p.id ?? p.owner?.id ?? "xiang";
    const art = getBakedArt(ownerId,this.stageMaterials);
    ctx.globalCompositeOperation = this.stageMaterials ? "screen" : "lighter";
    ctx.scale(dir, 1);
    ctx.globalAlpha = 0.90;
    if (art.slashTex) {
      ctx.drawImage(art.slashTex, -p.radius * 1.25, -p.radius * 1.1, p.radius * 2.5, p.radius * 2.2);
    }
    ctx.restore();
  }

  _drawLiveCvPlot(ctx, r, t, fade) {
    // Live-traced Cyclic Voltammetry (CV) Redox Hysteresis + Galvanostatic Charge-Discharge (GCD) Plot!
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.translate(r.x + r.face * 68, r.y - r.z - 14);
    ctx.globalAlpha = Math.min(0.95, fade * 1.25);

    const pw = 210, ph = 128;
    const x0 = -pw * 0.5, y0 = -ph * 0.5;

    // Holographic dark-cyan grid panel
    ctx.fillStyle = "rgba(6, 22, 38, 0.62)";
    ctx.strokeStyle = "#3df2ff";
    ctx.lineWidth = 2;
    ctx.fillRect(x0, y0, pw, ph);
    ctx.strokeRect(x0, y0, pw, ph);

    // Subtle internal grid lines
    ctx.strokeStyle = "rgba(61, 242, 255, 0.20)";
    ctx.lineWidth = 1;
    for (let gx = 1; gx < 4; gx++) {
      const lx = x0 + (pw * gx) / 4;
      ctx.beginPath(); ctx.moveTo(lx, y0); ctx.lineTo(lx, y0 + ph); ctx.stroke();
    }
    for (let gy = 1; gy < 3; gy++) {
      const ly = y0 + (ph * gy) / 3;
      ctx.beginPath(); ctx.moveTo(x0, ly); ctx.lineTo(x0 + pw, ly); ctx.stroke();
    }

    // Coordinate Axes: E (V vs. Li/Li+) & I (mA)
    const axX = x0 + 20, axY = y0 + ph - 18;
    ctx.strokeStyle = "#b8f8ff";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(axX, y0 + 12);
    ctx.lineTo(axX, axY);
    ctx.lineTo(x0 + pw - 12, axY);
    ctx.stroke();

    ctx.fillStyle = "#d8ffff";
    ctx.font = "700 9px monospace";
    ctx.fillText("I / mA", axX + 4, y0 + 18);
    ctx.fillText("E (V vs Li/Li+)", x0 + pw - 92, axY + 12);

    // Parametric CV Duck-Shaped Redox Curve (Anodic Peak Ox -> Cathodic Peak Red)
    const cvPts = [
      [-72, 18], [-44, 14], [-18, 4], [2, -16], [18, -46], // Anodic Oxidation Peak!
      [34, -20], [58, -14], [78, -16],                     // Switching potential
      [52, -2], [24, 12], [2, 42],                         // Cathodic Reduction Peak!
      [-18, 24], [-48, 20], [-72, 18]
    ];
    const progress = Math.min(1, 0.35 + t * 0.95);
    const maxIdx = Math.max(2, Math.floor(cvPts.length * progress));

    ctx.save();
    ctx.globalCompositeOperation = this.stageMaterials ? "screen" : "lighter";
    ctx.strokeStyle = "#3df2ff";
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    for (let i = 0; i < maxIdx; i++) {
      const [cx, cy] = cvPts[i];
      if (i === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    }
    ctx.stroke();

    // Golden Galvanostatic Charge-Discharge (GCD) Voltage Plateau Curve
    const gcdPts = [
      [-72, 34], [-52, 6], [-18, -4], [14, -12], [32, -38], // Charge plateau -> 4.2V cutoff
      [44, -10], [64, -2], [82, 32]                         // Discharge plateau -> cutoff
    ];
    const gcdMax = Math.max(2, Math.floor(gcdPts.length * progress));
    ctx.strokeStyle = "#ffca48";
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (let i = 0; i < gcdMax; i++) {
      const [gx, gy] = gcdPts[i];
      if (i === 0) ctx.moveTo(gx, gy);
      else ctx.lineTo(gx, gy);
    }
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#ffdf78";
    ctx.font = "800 10px monospace";
    ctx.fillText("Ox 4.2V", 8, -48);
    ctx.fillStyle = "#6cf6ff";
    ctx.fillText("Red", -12, 54);
    ctx.restore();
  }

  drawCinematicBackdrop(ctx,w,h,matrix) {if(this.flashEnabled&&!this.reducedMotion)drawCinematicBackdrop(ctx,w,h,this.cinematic,this.quality,matrix,this.stageMaterials);}
  drawCinematicTitle(ctx,w,h) {if(this.flashEnabled&&!this.reducedMotion)drawCinematicTitle(ctx,w,h,this.cinematic);}

  draw(ctx,delta,players=null) {
    this.step(delta);
    this.rosterEffects.draw(ctx,this.quality,this.reducedMotion||!this.flashEnabled);

    // Use bounded screen blending on painted stages: additive stacking clips colors to white.
    ctx.save();
    ctx.globalCompositeOperation = this.stageMaterials ? "screen" : "lighter";

    const ribbons = this.pools.ribbons.active;
    for (let i = 0; i < ribbons.length; i++) {
      const r = ribbons[i];
      const t = r.age / r.life;
      const fade = 1 - t;
      if(r.style==="finalProduction"){
        ctx.save();
        ctx.globalCompositeOperation="source-over";
        ctx.globalAlpha=(1-t)*(this.reducedMotion?.68:.89);
        const ground=r.mode==="compress" || r.mode==="burst" || r.mode==="field";
        ctx.translate(r.x,r.y-(ground?0:r.z));
        if(r.mode!=="chain")ctx.scale(r.face,1);
        drawFinalEvent(ctx,r,t,this.reducedMotion || this.quality<=1);
        ctx.restore();
        continue;
      }
      if(r.style==="r06Slam" || r.style==="r06Pull" || r.style==="r06Field" || r.style==="r06Impact"){
        const target=r.targetSlot==null?null:players?.find(player=>player.slot===r.targetSlot);
        const x=target?target.x+(r.startX-target.x)*Math.max(0,1-t*4):r.x;
        const y=target?target.y-target.z-63:r.y-(r.style==="r06Slam"?0:r.z);
        ctx.save();
        ctx.globalCompositeOperation="source-over";
        ctx.globalAlpha=(1-t)*(this.reducedMotion?.68:.94);
        ctx.translate(x,y);
        ctx.scale(r.face,1);
        r06Impact(ctx,r.style,t,this.reducedMotion || this.quality<=1);
        ctx.restore();
        continue;
      }
      if(r.style==="r02Slam" || r.style==="r02Counter" || r.style==="r02Impact"){
        ctx.save();
        ctx.globalCompositeOperation="source-over";
        ctx.globalAlpha=(1-t)*(this.reducedMotion?.63:.9);
        ctx.translate(r.x,r.y-(r.style==="r02Slam"?0:r.z));
        ctx.scale(r.face,1);
        r02Event(ctx,r.style,t,this.reducedMotion || this.quality<=1);
        ctx.restore();
        continue;
      }
      if (r.style === "pilotRelease") {
        if (r.painted==="projectile" || (r.id==="fu" && r.painted==="ember" && usesR01Art())) continue;
        ctx.save();
        ctx.globalCompositeOperation="source-over";
        ctx.globalAlpha=(1-t)*(this.reducedMotion?.48:.86);
        const ground=r.painted==="ember" || r.painted==="fissure";
        const advance=r.painted==="sword" ? 54*t : 0;
        ctx.translate(r.x+r.face*advance,r.y-(ground?0:r.z*.6));
        ctx.scale(r.face,1);
        if (r.id==="xiang" && r.painted==="sword" && r03Slash(ctx,t,this.reducedMotion || this.quality<=1)){
          ctx.restore();
          continue;
        }
        if (r.painted==="sword") ctx.rotate(-.62+1.02*t);
        const width=ground?140:r.painted==="crystal"?95:105;
        if(r.id!=="qi" || !r04Release(ctx,r.painted,width,t))pilotSprite(ctx,r.painted,0,0,width,r.painted==="sword"?32:ground?47:90,.5,ground?.65:.5);
        ctx.restore();
        continue;
      }
      if (r.style === "pilotImpact") {
        ctx.save();
        ctx.globalCompositeOperation="source-over";
        ctx.globalAlpha=(1-t)*(r.guarded?.38:this.reducedMotion?.44:.85);
        ctx.translate(r.x,r.y-r.z);
        ctx.scale(r.face,1);
        if(r.steel && r03Impact(ctx,r.guarded?46:83,t,r.guarded,this.reducedMotion || this.quality<=1)){
          ctx.restore();
          continue;
        }
        if (r.painted==="sword") ctx.rotate(r.falling ? .74-.24*t : -.72);
        const held=skillPolish && skillMotion && !this.reducedMotion ? Math.max(0,(t-.16)/.84) : t;
        const width=(r.guarded?40:66)*(1+.18*held);
        const compactRoots=r.roots && optimizeR05 && usesR05Art();
        if(skillPolish && skillMotion && !this.reducedMotion && !r.guarded && this.quality>1 && held<.58 && !compactRoots){
          ctx.save();
          ctx.globalAlpha*=.36*(1-held);
          ctx.globalCompositeOperation="screen";
          const echo=r.painted==="ember" ? "ember" : r.painted==="sword" ? "sword" : r.painted==="shards" ? "cube" : "vine";
          pilotSprite(ctx,echo,9+19*held,-5,width*.88,width*.34);
          ctx.restore();
        }
        if((!r.fire || !r01Impact(ctx,width,held,r.guarded)) && (!r.roots || !r05RootImpact(ctx,width)) && (!r.crystals || !r04Impact(ctx,width,held,r.guarded))) pilotSprite(ctx,r.painted,0,-8*held,width,r.painted==="sword"?width*.293:width*.51);
        ctx.restore();
        continue;
      }
      if (r.style === "cvcurve") {
        this._drawLiveCvPlot(ctx, r, t, fade);
        continue;
      }
      const subdued = this.reducedMotion || !this.flashEnabled;
      const low = this.quality <= 1;
      if (r.prep) {
        drawSignature(ctx,r,t,r.signature,{low,reduced:subdued,prep:true});
        continue;
      }
      if (drawRosterImpact(ctx,r,t))continue;
      if (r.ultimate && cinematics[r.id] && !subdued) continue;
      if (r.signature && subdued) {
        drawSignature(ctx,r,t,r.signature,{low,reduced:true});
        continue;
      }
      if(r.sockets){
        const {from,to}=r.sockets;
        const y0=r.y-from.z,y1=r.y-to.z;
        const grad=ctx.createLinearGradient(from.x,y0,to.x,y1);
        grad.addColorStop(0,r.color+"00");grad.addColorStop(.55,r.color);
        grad.addColorStop(1,r.core);
        ctx.save();
        ctx.globalAlpha=fade*.70;ctx.strokeStyle=grad;ctx.lineCap="round";
        ctx.lineWidth=r.id==="xiang"?7:12;
        ctx.beginPath();ctx.moveTo(from.x,y0);
        if(r.style==="authoredTrail")ctx.lineTo(to.x,y1);
        else ctx.quadraticCurveTo((from.x+to.x)/2+r.face*14,Math.min(y0,y1)-18,to.x,y1);
        ctx.stroke();ctx.restore();
      }
      if (r.style === "authoredTrail") continue;
      if (r.signature) drawSignature(ctx, r, t, r.signature, {low});
      const art = getBakedArt(r.id,this.stageMaterials);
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
      let sparkOwner = "xiang";
      for (const [cid, th] of Object.entries(CHAR_VFX_THEMES)) {
        if (th.form === s.kind) { sparkOwner = cid; break; }
      }
      const art = getBakedArt(sparkOwner,this.stageMaterials);
      const size = (s.r0 + (s.r1 - s.r0) * t) * 1.85;
      if (s.kind === "guard") {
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

    // 2. Pooled Particles (sparks, shards, petals, memory glyphs, papers, coin cells, dust)
    const parts = this.pools.particles.active;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      const t = p.age / p.life;
      const fade = 1 - t;
      const sz = p.size + (p.endSize - p.size) * t;
      const py = p.y - p.z;
      ctx.save();
      ctx.globalCompositeOperation = p.additive ? (this.stageMaterials?"screen":"lighter") : "source-over";
      ctx.globalAlpha = fade * (p.shape === "dust" ? 0.36 : 0.92);
      ctx.translate(p.x, py);
      if (p.shape === "dust") {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, sz, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === "paper") {
        ctx.rotate(t * 5.5 + (p.angle ?? 0));
        ctx.fillStyle = "#f8fbff";
        ctx.strokeStyle = "#6c829e";
        ctx.lineWidth = 1;
        ctx.fillRect(-sz * 0.8, -sz * 1.1, sz * 1.6, sz * 2.2);
        ctx.strokeRect(-sz * 0.8, -sz * 1.1, sz * 1.6, sz * 2.2);
        ctx.strokeStyle = p.core;
        ctx.beginPath();
        ctx.moveTo(-sz * 0.5, sz * 0.4);
        ctx.lineTo(sz * 0.5, -sz * 0.4);
        ctx.stroke();
      } else if (p.shape === "coincell") {
        ctx.rotate(t * 7);
        ctx.fillStyle = "#d9e6f2";
        ctx.strokeStyle = "#3df2ff";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, sz, sz * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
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
