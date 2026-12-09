// Each entry layers its own motif and trajectory above the character's base art.
export const signatures = {
  fu: [["embers","jet",1.22],["embers","ground",1.25],["embers","halo",1.3]],
  sheng: [["plates","ground",1.24],["plates","wall",1.25],["plates","jet",1.28]],
  xiang: [["blades","jet",1.22],["blades","rise",1.24],["blades","halo",1.25]],
  qi: [["prisms","wall",1.24],["prisms","halo",1.26],["prisms","ground",1.3]],
  xuan: [["leaves","ground",1.24],["leaves","halo",1.24],["leaves","rise",1.3]],
  chi: [["orbits","jet",1.24],["orbits","wall",1.28],["orbits","halo",1.27]],
  min: [["screens","jet",1.24],["screens","wall",1.27],["screens","halo",1.26]],
  wei: [["bolts","jet",1.24],["bolts","halo",1.27],["bolts","rise",1.29]],
  yun: [["molecules","jet",1.24],["molecules","ground",1.26],["molecules","halo",1.27]],
  george: [["echo","jet",1]],
  tr: [["frost","ground",1]]
};
export const skillIndex = {skill1: 0, skill2: 1, awaken: 2};

export function upgradeSpecial(move, multiplier) {
  const boost = value => Math.round(value * multiplier);
  const projectile = spec => ({...spec, damage: boost(spec.damage)});
  return {
    ...move,
    damage: boost(move.damage),
    ...(move.power === undefined ? {} : {power: boost(move.power)}),
    ...(move.hold === undefined ? {} : {hold: boost(move.hold)}),
    ...(move.projectile ? {projectile: projectile(move.projectile)} : {}),
    ...(move.projectiles ? {projectiles: move.projectiles.map(projectile)} : {})
  };
}

export function drawSignature(ctx, ribbon, age, signature, {low=false, reduced=false, prep=false}={}) {
  const [motif, path] = signature;
  const phase = reduced ? .38 : age;
  const spread = ribbon.radius * (prep ? 1.1-phase*.66 : .8+phase*.4);
  ctx.save();
  ctx.translate(ribbon.x, ribbon.y - ribbon.z);
  ctx.scale(ribbon.face, 1);
  const count = reduced ? 3 : low ? 4 : path === "halo" ? 10 : 7;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1), a = i * 2 * Math.PI / count + phase * 1.4;
    const sway = Math.sin(i * 2.4 + phase * 3);
    const xy = path === "halo" ? [Math.cos(a) * spread, Math.sin(a) * spread * .59] :
      path === "rise" ? [sway * spread * .44, spread * (.6 - t * 1.53)] :
      path === "ground" ? [(t * 2 - 1) * spread, 28 + Math.abs(t - .5) * 38] :
      path === "wall" ? [sway * spread * .25, (t * 2 - 1) * spread * .75] :
      [(t - .28) * spread * 1.64, sway * spread * (.07 + t * .28)];
    ctx.save();
    ctx.translate(...xy);
    ctx.rotate(path === "halo" ? a : sway * .38);
    const size = (8 + (i % 3) * 4) * (1 + phase * .3);
    let paint = ribbon.color;
    if (!low && !reduced) {
      paint = ctx.createLinearGradient(-size, size, size, -size);
      paint.addColorStop(0, ribbon.color);
      paint.addColorStop(1, ribbon.core);
    }
    ctx.fillStyle = paint;
    ctx.strokeStyle = paint;
    ctx.lineWidth = 2.8;
    ctx.globalAlpha = Math.sin(Math.PI * Math.min(.98, age + .08)) * (reduced ? .38 : prep ? .53 : .76);
    ctx.beginPath();
    if (motif === "bolts") {
      ctx.moveTo(-size * 1.5, size);ctx.lineTo(-size * .15,-size * .2);
      ctx.lineTo(-size * .2,size * .37);ctx.lineTo(size * 1.55,-size);ctx.stroke();
    } else if (motif === "orbits" || motif === "echo") {
      ctx.ellipse(0, 0, size * 1.12, size * (motif === "echo" ? 1.6 : .46), i * .13, -.8, Math.PI * 1.28);ctx.stroke();
    } else if (motif === "molecules" || motif === "frost") {
      for (let n = 0; n < (motif === "frost" ? 6 : 3); n++) {
        const phase = n * (motif === "frost" ? Math.PI / 3 : 2 * Math.PI / 3);
        const x = Math.cos(phase) * size, y = Math.sin(phase) * size;
        ctx.moveTo(0,0);ctx.lineTo(x,y);
        ctx.moveTo(x+2,y);ctx.arc(x,y,2,0,Math.PI*2);
      }
      ctx.stroke();
    } else if (motif === "screens" || motif === "plates") {
      ctx.moveTo(-size, -size * .55);ctx.lineTo(size, -size * .55);
      ctx.lineTo(size * .76, size * .55);ctx.lineTo(-size * .8, size * .55);ctx.closePath();
      if (motif === "plates")ctx.fill();else ctx.stroke();
    } else if (motif === "prisms") {
      ctx.moveTo(0,-size * 1.5);ctx.lineTo(size * .6,0);
      ctx.lineTo(0,size);ctx.lineTo(-size * .45,0);ctx.closePath();ctx.fill();
    } else {
      const narrow = motif === "blades" ? .14 : motif === "embers" ? .46 : .7;
      ctx.moveTo(-size, size * .6);
      ctx.quadraticCurveTo(0,-size * narrow,size*1.45,-size);
      ctx.quadraticCurveTo(size*.4,size*narrow,-size,size*.6);ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}
