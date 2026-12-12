// CEM Fight — Chapter 2 Multi-Layer Parallax, Environmental FX, Telegraph Zones & 18 Distinct Enemy Visuals

import {CH2_ENEMIES, isChapter2Stage} from "./chapter2-data.mjs";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function particleCount(quality, base) {
  if (quality <= 0) return Math.max(3, Math.floor(base * 0.35));
  if (quality === 1) return Math.max(6, Math.floor(base * 0.65));
  return base;
}

// ============================================================================
// 1. MULTI-LAYER PARALLAX BACKGROUND & ENVIRONMENTAL ANIMATIONS (6 STAGES)
// ============================================================================
export function drawChapter2StageBack(ctx, stageId, backImg, w, h, camX, tick, quality, game) {
  if (!isChapter2Stage(stageId)) return false;
  const t = tick / 60;
  const parallax = clamp((camX - 480) / 480, -1, 1);
  const bossPhase = game?.bossPhase ?? 1;
  const bossDefeated = Boolean(game?.bossDefeated);
  const ascension = game?.stageAscensionTicks ?? 0;

  ctx.save();
  ctx.resetTransform();

  // Layer 1 & 2: Base generated art rendered with subtle horizontal parallax overscan
  // Shift slightly upward so the horizon/seawall sits cleanly above bounds.minY (288)
  if (backImg?.complete && backImg.naturalWidth && !backImg.failed) {
    const overscan = 1.24;
    const cover = Math.max(w / backImg.naturalWidth, h / backImg.naturalHeight) * overscan;
    const dw = backImg.naturalWidth * cover;
    const dh = backImg.naturalHeight * cover;
    const ox = (w - dw) * 0.5 - parallax * (dw - w) * 0.34;
    const oy = (h - dh) * 0.5 - dh * 0.115;
    ctx.drawImage(backImg, ox, oy, dw, dh);
  } else {
    // Graceful gradient fallback if image hasn't loaded or failed
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#102238");
    g.addColorStop(0.6, "#1f3d58");
    g.addColorStop(1, "#182430");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  // Layer 3 & 4: Stage-specific Parallax Landmarks & Atmospheric Lighting
  if (stageId === "ch2_stage01") {
    // Dawn sunbeams & drifting golden mist
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 4; i++) {
      const bx = w * (0.2 + i * 0.2) - parallax * 22 + Math.sin(t * 0.4 + i) * 14;
      const beam = ctx.createLinearGradient(bx, 0, bx + 90, h * 0.72);
      beam.addColorStop(0, "rgba(255,232,165,0.16)");
      beam.addColorStop(1, "rgba(255,232,165,0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(bx - 28, 0);
      ctx.lineTo(bx + 28, 0);
      ctx.lineTo(bx + 120, h * 0.72);
      ctx.lineTo(bx + 40, h * 0.72);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    // Swaying ancient flags near gate
    for (const fx of [0.27, 0.73]) {
      const px = w * fx - parallax * 30;
      const py = h * 0.41;
      const sway = Math.sin(t * 3.1 + fx * 10) * 10;
      ctx.fillStyle = "rgba(186,44,44,0.82)";
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px + 18 + sway, py + 8, px + 34 + sway * 1.3, py + 4);
      ctx.lineTo(px + 28 + sway, py + 24);
      ctx.quadraticCurveTo(px + 14 + sway * 0.5, py + 22, px, py + 26);
      ctx.closePath();
      ctx.fill();
    }
  } else if (stageId === "ch2_stage02") {
    // Rotating distant coastal wind turbines
    for (let i = 0; i < 4; i++) {
      const tx = w * (0.64 + i * 0.085) - parallax * 16;
      const ty = h * (0.43 - (i % 2) * 0.02);
      const r = 18 - i * 1.5;
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(t * (1.7 + i * 0.18));
      ctx.strokeStyle = "rgba(248,252,255,0.85)";
      ctx.lineWidth = 2;
      for (let b = 0; b < 3; b++) {
        ctx.rotate((Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -r);
        ctx.stroke();
      }
      ctx.restore();
    }
    // Floating colorful kites
    const kiteColors = ["#ff6f59", "#ffd166", "#4cc9f0"];
    for (let i = 0; i < 3; i++) {
      const kx = w * (0.22 + i * 0.25) - parallax * 28 + Math.sin(t * 1.2 + i * 2) * 26;
      const ky = h * (0.14 + (i % 2) * 0.08) + Math.cos(t * 1.6 + i) * 10;
      ctx.fillStyle = kiteColors[i];
      ctx.beginPath();
      ctx.moveTo(kx, ky - 11);
      ctx.lineTo(kx + 12, ky);
      ctx.lineTo(kx, ky + 13);
      ctx.lineTo(kx - 12, ky);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.55)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(kx, ky + 13);
      ctx.quadraticCurveTo(kx - 16, ky + 28, kx - 26 + Math.sin(t * 4 + i) * 6, ky + 42);
      ctx.stroke();
    }
    // Ocean wave shimmer
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const wy = h * (0.55 + i * 0.024);
      const wx = ((t * 28 + i * 170) % (w + 120)) - 60;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + 48, wy);
      ctx.stroke();
    }
  } else if (stageId === "ch2_stage03") {
    // Warm dusk glow & gently swaying lanterns + rising steamer vapor
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 5; i++) {
      const lx = w * (0.14 + i * 0.18) - parallax * 26 + Math.sin(t * 1.9 + i) * 5;
      const ly = h * (0.31 + (i % 2) * 0.06);
      const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 42);
      glow.addColorStop(0, "rgba(255,195,96,0.34)");
      glow.addColorStop(1, "rgba(255,140,48,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly, 42, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    // Rising bamboo steamer wisps on left/right stalls
    for (const sx of [0.11, 0.88]) {
      for (let k = 0; k < 3; k++) {
        const phase = (t * 0.55 + k * 0.33) % 1;
        const px = w * sx - parallax * 34 + Math.sin(t * 2.1 + k * 3) * 8;
        const py = h * 0.57 - phase * 62;
        ctx.fillStyle = `rgba(255,244,230,${(1 - phase) * 0.24})`;
        ctx.beginPath();
        ctx.arc(px, py, 9 + phase * 14, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (stageId === "ch2_stage04") {
    // Moonlight rays & breathing fluorescent cyan crystal glow + drifting mist
    ctx.globalCompositeOperation = "screen";
    const pulse = 0.22 + 0.12 * Math.sin(t * 2.2);
    for (const cx of [0.19, 0.81]) {
      const gx = w * cx - parallax * 30;
      const gy = h * 0.45;
      const rad = ctx.createRadialGradient(gx, gy, 6, gx, gy, 95);
      rad.addColorStop(0, `rgba(74,255,228,${pulse})`);
      rad.addColorStop(1, "rgba(74,255,228,0)");
      ctx.fillStyle = rad;
      ctx.beginPath();
      ctx.arc(gx, gy, 95, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    // Low rolling forest mist band
    const mistX = ((t * 18) % w);
    const mist = ctx.createLinearGradient(0, h * 0.54, 0, h * 0.72);
    mist.addColorStop(0, "rgba(110,220,215,0)");
    mist.addColorStop(0.5, "rgba(110,220,215,0.12)");
    mist.addColorStop(1, "rgba(110,220,215,0)");
    ctx.fillStyle = mist;
    ctx.fillRect(-mistX * 0.1, h * 0.54, w * 1.2, h * 0.18);
  } else if (stageId === "ch2_stage05") {
    // Slowly rotating wafer energy halo & reactor pulse + electric arcs
    const cx = w * 0.5 - parallax * 24;
    const cy = h * 0.36;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.45);
    ctx.strokeStyle = "rgba(96,220,255,0.34)";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([18, 12]);
    ctx.beginPath();
    ctx.arc(0, 0, Math.min(w, h) * 0.21, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    // Pulsing reactor core & ascension beam when Stage 2-5 is cleared!
    ctx.globalCompositeOperation = "screen";
    const corePulse = 0.22 + 0.14 * Math.sin(t * 4.5);
    const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, 130);
    glow.addColorStop(0, `rgba(128,220,255,${corePulse})`);
    glow.addColorStop(0.5, `rgba(150,90,255,${corePulse * 0.7})`);
    glow.addColorStop(1, "rgba(80,40,180,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 130, 0, Math.PI * 2);
    ctx.fill();
    if (ascension > 0) {
      const k = Math.min(1, ascension / 90);
      const beam = ctx.createLinearGradient(cx - 110, 0, cx + 110, 0);
      beam.addColorStop(0, "rgba(96,230,255,0)");
      beam.addColorStop(0.5, `rgba(190,245,255,${0.55 * k})`);
      beam.addColorStop(1, "rgba(96,230,255,0)");
      ctx.fillStyle = beam;
      ctx.fillRect(cx - 110, 0, 220, h);
    }
    ctx.globalCompositeOperation = "source-over";
  } else if (stageId === "ch2_stage06") {
    // Dynamic Boss Citadel Sky: changes lighting & intensity across Phase 1 / 2 / 3 / Victory!
    const cx = w * 0.56 - parallax * 20;
    const cy = h * 0.34;
    if (bossDefeated) {
      // Storm clears into golden-cyan Hsinchu sunrise
      ctx.globalCompositeOperation = "screen";
      const sun = ctx.createLinearGradient(0, 0, 0, h * 0.72);
      sun.addColorStop(0, "rgba(255,214,132,0.42)");
      sun.addColorStop(0.6, "rgba(130,224,255,0.28)");
      sun.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, w, h * 0.72);
      ctx.globalCompositeOperation = "source-over";
    } else {
      // Rotating iridescent wafer ring behind citadel
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * (bossPhase === 3 ? 1.25 : bossPhase === 2 ? 0.75 : 0.35));
      ctx.strokeStyle = bossPhase === 3
        ? "rgba(255,96,178,0.52)"
        : bossPhase === 2 ? "rgba(96,245,255,0.48)" : "rgba(240,204,110,0.38)";
      ctx.lineWidth = bossPhase >= 2 ? 4 : 2.5;
      ctx.setLineDash([24, 14]);
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(w, h) * 0.24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Phase color grade overlay
      if (bossPhase === 2) {
        ctx.fillStyle = "rgba(24, 96, 150, 0.14)";
        ctx.fillRect(0, 0, w, h);
      } else if (bossPhase === 3) {
        ctx.fillStyle = `rgba(92, 14, 58, ${0.18 + 0.08 * Math.sin(t * 7)})`;
        ctx.fillRect(0, 0, w, h);
      }
      // Periodic violet lightning flash
      if ((tick % (bossPhase === 3 ? 52 : 115)) < 4) {
        ctx.strokeStyle = bossPhase === 3 ? "rgba(255,180,255,0.85)" : "rgba(184,142,255,0.75)";
        ctx.lineWidth = 2.5;
        const lx = w * (0.18 + ((tick * 37) % 64) / 100);
        ctx.beginPath();
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx - 18, h * 0.16);
        ctx.lineTo(lx + 14, h * 0.3);
        ctx.lineTo(lx - 8, h * 0.46);
        ctx.stroke();
      }
    }
  }

  ctx.restore();
  return true;
}

// Layer 6 & 7: Foreground Ambient Particles (quality-scaled)
export function drawChapter2StageForeground(ctx, stageId, w, h, tick, quality, game) {
  if (!isChapter2Stage(stageId)) return;
  const t = tick / 60;
  const bossDefeated = Boolean(game?.bossDefeated);
  const bossPhase = game?.bossPhase ?? 1;

  ctx.save();
  ctx.resetTransform();

  if (stageId === "ch2_stage01") {
    // Drifting bamboo leaves & nine-wind streaks
    const count = particleCount(quality, 16);
    for (let i = 0; i < count; i++) {
      const px = ((w - ((t * (72 + (i % 4) * 18) + i * 97) % (w + 80))) + w + 80) % (w + 80) - 40;
      const py = ((t * (18 + (i % 3) * 8) + i * 53) % (h * 0.85));
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(t * 2 + i);
      ctx.fillStyle = i % 3 === 0 ? "rgba(182,242,140,0.72)" : "rgba(76,184,112,0.78)";
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (stageId === "ch2_stage02") {
    // Sea-wind streaks & gulls
    const count = particleCount(quality, 12);
    ctx.strokeStyle = "rgba(255,255,255,0.32)";
    ctx.lineWidth = 1.4;
    for (let i = 0; i < count; i++) {
      const px = ((t * 165 + i * 113) % (w + 140)) - 70;
      const py = (i * 47) % (h * 0.82);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + 34, py - 3);
      ctx.stroke();
    }
  } else if (stageId === "ch2_stage03") {
    // Drifting white tung blossom petals in warm dusk
    const count = particleCount(quality, 15);
    for (let i = 0; i < count; i++) {
      const px = ((w - ((t * 44 + i * 83) % (w + 60))) + w + 60) % (w + 60) - 30;
      const py = ((t * 26 + i * 67) % h);
      ctx.fillStyle = "rgba(255,244,232,0.82)";
      ctx.beginPath();
      ctx.ellipse(px, py, 4.2, 2.4, t + i, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (stageId === "ch2_stage04") {
    // Glowing nocturnal fireflies
    const count = particleCount(quality, 18);
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < count; i++) {
      const px = (w * ((i * 0.173) % 1) + Math.sin(t * 0.9 + i * 1.7) * 42 + w) % w;
      const py = h * (0.22 + ((i * 0.29) % 0.64)) + Math.cos(t * 1.3 + i) * 18;
      const a = 0.35 + 0.55 * Math.abs(Math.sin(t * 2.4 + i * 1.3));
      ctx.fillStyle = i % 2 === 0 ? `rgba(112,255,232,${a})` : `rgba(218,255,126,${a})`;
      ctx.beginPath();
      ctx.arc(px, py, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
  } else if (stageId === "ch2_stage05") {
    // Floating data sparks & circuit scanlines
    const count = particleCount(quality, 14);
    ctx.fillStyle = "rgba(116,224,255,0.58)";
    for (let i = 0; i < count; i++) {
      const px = (i * 89 + t * 22) % w;
      const py = h - ((t * 48 + i * 71) % h);
      ctx.fillRect(px, py, 3, 3);
    }
  } else if (stageId === "ch2_stage06" && !bossDefeated) {
    // Floating citadel debris & high-speed storm particles
    const count = particleCount(quality, bossPhase === 3 ? 22 : 14);
    for (let i = 0; i < count; i++) {
      const px = ((w - ((t * (120 + bossPhase * 35) + i * 91) % (w + 80))) + w + 80) % (w + 80) - 40;
      const py = ((i * 59 + Math.sin(t * 2 + i) * 24) % h + h) % h;
      ctx.fillStyle = i % 3 === 0 ? "rgba(128,244,255,0.68)" : "rgba(232,196,112,0.55)";
      ctx.fillRect(px, py, 6, 2);
    }
  }

  ctx.restore();
}

// ============================================================================
// 2. CLEAR TELEGRAPH DANGER ZONES & BOSS PHASE 3 SAFE ZONES
// ============================================================================
export function drawChapter2Telegraphs(ctx, game, tick, {steady=false,cues=false}={}) {
  const zones = game?.telegraphs;
  if (!zones?.length) return;
  const motion = steady ? 0 : (tick % 30) / 30;
  const footprint = (z) => {
    ctx.beginPath();
    if(z.kind==="laser") ctx.rect(z.x-z.rx,z.y-z.ry,z.rx*2,z.ry*2);
    else ctx.ellipse(z.x,z.y,z.rx,z.ry,0,0,Math.PI*2);
  };
  ctx.save();
  for (const z of zones) {
    if (!(z.rx>0&&z.ry>0)) continue;
    const progress=clamp(1-z.remaining/Math.max(1,z.duration),0,1);
    const safe=z.kind==="safe", beam=z.kind==="laser";
    const edge=safe?"#9afbe0":beam?"#ffb3d3":"#ffcca3";
    const ink=safe?"52,183,155":beam?"215,65,131":"220,84,52";
    const outer=safe?"#102923":"#20151e";
    const w=z.rx*2,h=z.ry*2;
    ctx.save();
    footprint(z);
    ctx.fillStyle=`rgba(${ink},${.14+(safe?.08:.22)*progress})`;
    ctx.fill();
    ctx.clip();
    // Striped impact surface (clipped to the actual footprint) plus a charge sweep.
    ctx.strokeStyle=`rgba(${ink},${.26+.20*progress})`;
    ctx.lineWidth=2;
    const stride=Math.max(14,Math.ceil((w+h)/34));
    ctx.beginPath();
    for(let x=-h+motion*stride;x<w;x+=stride){
      ctx.moveTo(z.x-z.rx+x,z.y+z.ry);
      ctx.lineTo(z.x-z.rx+x+h,z.y-z.ry);
    }
    ctx.stroke();
    ctx.fillStyle=`rgba(${ink},.16)`;
    ctx.fillRect(z.x-z.rx,z.y-z.ry,w*progress,h);
    ctx.restore();

    // A dark under-stroke and a patterned edge remain readable on both lit and dark floors.
    footprint(z);
    ctx.strokeStyle=outer; ctx.lineWidth=5; ctx.stroke();
    ctx.strokeStyle=edge; ctx.lineWidth=2;
    if(!safe) ctx.setLineDash(beam?[9,5]:[4,5]);
    ctx.lineDashOffset=-Math.floor(motion*14);
    ctx.stroke(); ctx.setLineDash([]);
    if (!safe) {
      ctx.beginPath(); ctx.strokeStyle=edge; ctx.lineWidth=1.6;
      const marker=(x,d)=>{ctx.moveTo(x,z.y-5);ctx.lineTo(x+d*6,z.y);ctx.lineTo(x,z.y+5);};
      marker(z.x-z.rx+3,1);marker(z.x+z.rx-3,-1);ctx.stroke();
    }
    if (safe || cues) {
      const label=safe?"安全區域":beam?"雷射掃描":"落點";
      const seconds=Math.max(0,z.remaining/60).toFixed(1);
      ctx.font="800 11px system-ui"; ctx.textAlign="center";
      const caption=safe?label:`${label} ${seconds}s`;
      const badge=Math.ceil(ctx.measureText(caption).width)+16;
      ctx.fillStyle=outer; ctx.fillRect(z.x-badge/2,z.y-10,badge,17);
      ctx.fillStyle=edge; ctx.fillText(caption,z.x,z.y+2);
      if(!safe) ctx.fillRect(z.x-badge/2,z.y+6,badge*progress,2);
    }
  }
  ctx.restore();
}

// ============================================================================
// 3. PROCEDURAL DISTINCT RENDERER FOR ALL 18 CHAPTER 2 ENEMIES (+ SHIELD/AURA)
// ============================================================================
export function drawChapter2EnemyVisual(ctx, f, x, y, z, charScale, tick) {
  const spec = CH2_ENEMIES[f.id];
  if (!spec) return false;

  const t = tick / 60;
  const h = (spec.bodyHeight ?? 92) * charScale * 0.92;
  const w = h * 0.68;
  const attacking = Boolean(f.move);
  const hurt = f.state === "HitLight" || f.state === "HitHeavy" || f.state === "Launch" || f.state === "AirHit";
  const down = f.state === "Knockdown" || f.state === "Defeat";
  const moving = Math.abs(f.vx) > 20 || Math.abs(f.vy) > 15;
  const hover = spec.hoverZ ? spec.hoverZ + Math.sin(t * 4.2 + f.slot) * 8 : 0;
  const bob = down ? 0 : (moving ? Math.abs(Math.sin(t * 11 + f.slot)) * 5 : Math.sin(t * 3.4 + f.slot) * 2.5);
  const footY = y - z - hover;

  ctx.save();
  ctx.translate(x, footY - bob);
  ctx.scale(f.face, 1);
  if (down) {
    ctx.rotate(-1.15);
    ctx.translate(0, h * 0.25);
  } else if (attacking) {
    ctx.translate(8, 0);
  }
  if (hurt) {
    ctx.filter = "brightness(1.85) saturate(0.5)";
  }

  const c1 = spec.color;
  const c2 = spec.accent;
  const shape = spec.shape;

  // Distinct silhouette per enemy (18 unique designs!)
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = "#0e1726";

  if (shape === "bamboo_imp") {
    // Nimble leaf-cloaked bamboo imp with bamboo blade
    ctx.fillStyle = "#2b6e44";
    ctx.beginPath(); ctx.ellipse(0, -h * 0.44, w * 0.34, h * 0.36, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c1;
    ctx.beginPath(); ctx.moveTo(-w * 0.42, -h * 0.62); ctx.lineTo(0, -h * 1.04); ctx.lineTo(w * 0.44, -h * 0.62); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c2; ctx.fillRect(w * 0.25, -h * 0.56, w * 0.48, 6);
  } else if (shape === "stone_guardian") {
    // Broad armored ancient stone golem soldier with halberd
    ctx.fillStyle = "#5c6f73";
    ctx.fillRect(-w * 0.42, -h * 0.82, w * 0.84, h * 0.62); ctx.strokeRect(-w * 0.42, -h * 0.82, w * 0.84, h * 0.62);
    ctx.fillStyle = c1;
    ctx.beginPath(); ctx.arc(0, -h * 0.88, w * 0.28, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c2; ctx.fillRect(-w * 0.14, -h * 0.64, w * 0.28, h * 0.18);
    ctx.fillRect(w * 0.36, -h * 0.96, 6, h * 0.9);
  } else if (shape === "wind_sprite") {
    // Swirling cyan cyclone spirit with floating wind rings
    ctx.fillStyle = c1;
    ctx.beginPath(); ctx.moveTo(0, -h); ctx.quadraticCurveTo(w * 0.46, -h * 0.55, 0, -h * 0.08); ctx.quadraticCurveTo(-w * 0.46, -h * 0.55, 0, -h); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = c2; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, -h * 0.48, w * 0.48, h * 0.12, Math.sin(t * 5) * 0.25, 0, Math.PI * 2); ctx.stroke();
  } else if (shape === "kite_phantom") {
    // Diamond haunted festival kite with flowing ribbons
    ctx.fillStyle = c1;
    ctx.beginPath(); ctx.moveTo(0, -h * 1.02); ctx.lineTo(w * 0.52, -h * 0.52); ctx.lineTo(0, -h * 0.12); ctx.lineTo(-w * 0.52, -h * 0.52); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c2;
    ctx.beginPath(); ctx.arc(0, -h * 0.54, w * 0.18, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = c2; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -h * 0.12); ctx.quadraticCurveTo(-22, 6, -34 + Math.sin(t * 7) * 8, 20); ctx.stroke();
  } else if (shape === "mudskipper") {
    // Finned leaping mudskipper brawler
    ctx.fillStyle = c1;
    ctx.beginPath(); ctx.ellipse(0, -h * 0.46, w * 0.44, h * 0.34, -0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c2;
    ctx.beginPath(); ctx.moveTo(-w * 0.1, -h * 0.78); ctx.lineTo(-w * 0.38, -h * 1.04); ctx.lineTo(w * 0.14, -h * 0.78); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(w * 0.22, -h * 0.62, 6, 0, Math.PI * 2); ctx.fill();
  } else if (shape === "fiddler_crab") {
    // Armored crab with one GIANT right claw
    ctx.fillStyle = c1;
    ctx.beginPath(); ctx.ellipse(-w * 0.08, -h * 0.46, w * 0.46, h * 0.34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ff9166";
    ctx.beginPath(); ctx.ellipse(w * 0.48, -h * 0.56, w * 0.44, h * 0.32, 0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c2; ctx.fillRect(w * 0.38, -h * 0.62, w * 0.34, 6);
  } else if (shape === "meatball_mimic") {
    // Bouncy round Hsinchu gongwan meatball monster with angry brow
    ctx.fillStyle = c1;
    ctx.beginPath(); ctx.arc(0, -h * 0.5, h * 0.44, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(-h * 0.14, -h * 0.64, h * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#2b160a"; ctx.fillRect(-10, -h * 0.56, 24, 5);
  } else if (shape === "noodle_yokai") {
    // Tall wavy rice-noodle ribbon spirit that stretches on attack
    const stretch = attacking ? 1.45 : 1;
    ctx.fillStyle = c1;
    ctx.beginPath(); ctx.roundRect(-w * 0.26, -h * 0.94, w * 0.52 * stretch, h * 0.82, 16); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = c2; ctx.lineWidth = 3;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath(); ctx.moveTo(0, -h * (0.35 + k * 0.2)); ctx.lineTo(w * 0.55 * stretch, -h * (0.38 + k * 0.18)); ctx.stroke();
    }
  } else if (shape === "persimmon_sprite") {
    // Plump orange dried-persimmon spirit with leaf cap
    ctx.fillStyle = c1;
    ctx.beginPath(); ctx.ellipse(0, -h * 0.46, w * 0.44, h * 0.36, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#3f8f46";
    ctx.beginPath(); ctx.moveTo(-16, -h * 0.82); ctx.lineTo(0, -h * 0.98); ctx.lineTo(16, -h * 0.82); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (shape === "tea_sorcerer") {
    // Robed Hakka Lei-Cha mage holding glowing mortar staff
    ctx.fillStyle = c1;
    ctx.beginPath(); ctx.moveTo(-w * 0.4, -h * 0.08); ctx.lineTo(-w * 0.22, -h * 0.84); ctx.lineTo(w * 0.22, -h * 0.84); ctx.lineTo(w * 0.4, -h * 0.08); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(0, -h * 0.92, w * 0.22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#8a5a32"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(w * 0.38, -h * 0.1); ctx.lineTo(w * 0.38, -h * 0.96); ctx.stroke();
    ctx.fillStyle = "#9eff82"; ctx.beginPath(); ctx.arc(w * 0.38, -h * 0.98, 9, 0, Math.PI * 2); ctx.fill();
  } else if (shape === "leopard_cat_assassin") {
    // Sleek glowing crystal-wind feline phantom with twin cyan blades
    ctx.fillStyle = "#183948";
    ctx.beginPath(); ctx.ellipse(0, -h * 0.48, w * 0.34, h * 0.36, 0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c1;
    ctx.beginPath(); ctx.moveTo(-12, -h * 0.84); ctx.lineTo(-18, -h * 1.05); ctx.lineTo(-2, -h * 0.88); ctx.fill();
    ctx.beginPath(); ctx.moveTo(12, -h * 0.84); ctx.lineTo(18, -h * 1.05); ctx.lineTo(2, -h * 0.88); ctx.fill();
    ctx.strokeStyle = c2; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(w * 0.15, -h * 0.48); ctx.lineTo(w * 0.68, -h * 0.62); ctx.stroke();
  } else if (shape === "ancient_tree_spirit") {
    // Towering gnarled cypress guardian with glowing cyan crystals
    ctx.fillStyle = c1;
    ctx.fillRect(-w * 0.44, -h * 0.94, w * 0.88, h * 0.84); ctx.strokeRect(-w * 0.44, -h * 0.94, w * 0.88, h * 0.84);
    ctx.fillStyle = c2;
    ctx.beginPath(); ctx.moveTo(-w * 0.2, -h * 0.94); ctx.lineTo(-w * 0.1, -h * 1.15); ctx.lineTo(0, -h * 0.94); ctx.fill();
    ctx.beginPath(); ctx.moveTo(w * 0.1, -h * 0.94); ctx.lineTo(w * 0.24, -h * 1.12); ctx.lineTo(w * 0.3, -h * 0.94); ctx.fill();
  } else if (shape === "rainbow_barbet") {
    // Vibrant prismatic spirit bird with spread wings
    const flap = Math.sin(t * 14 + f.slot) * 14;
    ctx.fillStyle = c1;
    ctx.beginPath(); ctx.ellipse(0, -h * 0.52, w * 0.36, h * 0.26, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c2;
    ctx.beginPath(); ctx.moveTo(-8, -h * 0.56); ctx.lineTo(-w * 0.62, -h * 0.78 + flap); ctx.lineTo(-w * 0.22, -h * 0.36); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffe066";
    ctx.beginPath(); ctx.moveTo(w * 0.32, -h * 0.58); ctx.lineTo(w * 0.56, -h * 0.52); ctx.lineTo(w * 0.32, -h * 0.46); ctx.closePath(); ctx.fill();
  } else if (shape === "tung_fairy") {
    // Luminous white five-petal tung flower spirit
    ctx.fillStyle = c1;
    for (let p = 0; p < 5; p++) {
      const a = (p * Math.PI * 2) / 5 + t * 0.8;
      ctx.beginPath(); ctx.ellipse(Math.cos(a) * 14, -h * 0.64 + Math.sin(a) * 14, 12, 7, a, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(0, -h * 0.64, 8, 0, Math.PI * 2); ctx.fill();
  } else if (shape === "wafer_sentinel") {
    // Cybernetic soldier with glowing rotating silicon wafer disc
    ctx.fillStyle = "#1d3859";
    ctx.fillRect(-w * 0.34, -h * 0.86, w * 0.68, h * 0.74); ctx.strokeRect(-w * 0.34, -h * 0.86, w * 0.68, h * 0.74);
    ctx.strokeStyle = c1; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(w * 0.32, -h * 0.54, w * 0.34, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = c2; ctx.fillRect(-w * 0.22, -h * 0.76, w * 0.44, 8);
  } else if (shape === "cleanroom_android") {
    // Sleek white-silver cleanroom android with violet visor & laser arm
    ctx.fillStyle = c1;
    ctx.beginPath(); ctx.roundRect(-w * 0.32, -h * 0.9, w * 0.64, h * 0.78, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c2; ctx.fillRect(-w * 0.24, -h * 0.8, w * 0.48, 11);
    ctx.fillStyle = "#5c6c82"; ctx.fillRect(w * 0.22, -h * 0.56, w * 0.42, 10);
  } else if (shape === "glass_chimera") {
    // Faceted crystal-glass beast with shimmering prism armor
    ctx.fillStyle = "rgba(162,232,255,0.82)";
    ctx.beginPath();
    ctx.moveTo(-w * 0.48, -h * 0.16); ctx.lineTo(-w * 0.36, -h * 0.88);
    ctx.lineTo(0, -h * 1.04); ctx.lineTo(w * 0.44, -h * 0.78); ctx.lineTo(w * 0.48, -h * 0.16);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = c2; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-w * 0.2, -h * 0.84); ctx.lineTo(w * 0.18, -h * 0.3); ctx.stroke();
  } else if (shape === "patrol_drone") {
    // Floating twin-rotor security drone with red/cyan sensor eye
    ctx.fillStyle = "#22344c";
    ctx.beginPath(); ctx.ellipse(0, -h * 0.56, w * 0.46, h * 0.24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(w * 0.18, -h * 0.56, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = c1; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-w * 0.52, -h * 0.8); ctx.lineTo(w * 0.52, -h * 0.8); ctx.stroke();
  }

  // Glowing eyes for crisp facing readability
  if (!down) {
    ctx.fillStyle = c2;
    ctx.beginPath();
    ctx.arc(w * 0.16, -h * 0.72, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Active energy shield dome (Glass Chimera / Shielded enemies)
  if (f.shieldTicks > 0) {
    ctx.strokeStyle = "rgba(128, 244, 255, 0.88)";
    ctx.fillStyle = "rgba(128, 244, 255, 0.18)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.52, w * 0.72, h * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
  return true;
}
