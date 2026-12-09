// Visual-only sprites. None of these dimensions are used for collision.
const atlasFrames = {
  fist:[0,0,340,173], dragon:[350,0,373,220], sword:[0,200,345,101],
  decoy:[0,327,197,310], vine:[226,312,319,320], crystal:[590,312,308,320],
  fissure:[0,650,300,97], cube:[0,775,112,109], shards:[304,650,278,174], ember:[590,650,322,111]
};
const atlas = typeof Image === "undefined" || new URLSearchParams(globalThis.location?.search).get("pilotArt")==="0"
  ? null : new Image();
if (atlas) {
  atlas.src = "/duel/art/vfx/skill-pilots.webp";
  atlas.decode?.().catch(()=>{});
}

export function pilotSprite(ctx, name, x, y, width, height, anchorX=.5, anchorY=.5) {
  if (!atlas?.naturalWidth) return false;
  ctx.drawImage(atlas,...atlasFrames[name],x-width*anchorX,y-height*anchorY,width,height);
  return true;
}

export function drawPilotProjectile(ctx,p,quiet) {
  if (!atlas?.naturalWidth) return false;
  const {kind}=p;
  const sword = kind==="skyblade" || kind==="skyblade_final" || kind==="floating_blade";
  const art = sword ? "sword" : {flame_fist:"fist",fire_dragon:"dragon",thorn_field:"vine"}[kind];
  if (!art) return false;
  const age = p.age ?? 0;
  const face = Math.sign(p.vx) || 1;
  ctx.save();
  ctx.translate(p.x,p.y-p.z);
  ctx.scale(face,1);
  if (sword) {
    const falling = kind!=="floating_blade";
    if (falling) ctx.rotate(Math.atan2(-(p.vz||-580),Math.abs(p.vx)||1));
    ctx.globalAlpha = p.delay>0 ? .7 : 1;
    const width = kind==="skyblade_final"?100:kind==="floating_blade"?76:62;
    pilotSprite(ctx,art,0,0,width,width*.293,.73);
  } else if (art==="vine") {
    const rise=Math.min(1,(age+2)/13);
    ctx.globalAlpha=Math.min(1,(p.life??16)/14);
    pilotSprite(ctx,"fissure",0,p.z,146,44,.5,.68);
    pilotSprite(ctx,art,0,p.z,102,30+34*rise,.5,1);
  } else {
    const dragon=art==="dragon";
    if (!quiet) ctx.rotate(Math.sin(age*.22)*(dragon?.085:.06));
    ctx.globalAlpha=Math.min(1,(p.life??10)/9);
    pilotSprite(ctx,art,0,0,dragon?284:138,dragon?167:70,dragon?.84:.77,dragon?.52:.48);
  }
  ctx.restore();
  return true;
}

const castSprites={
  fu:{skill1:"fist",skill2:"fist",awaken:"dragon"},
  xiang:{skill1:"sword",skill2:"sword",awaken:"sword"},
  xuan:{skill1:"decoy",skill2:"vine",awaken:"vine"},
  qi:{skill1:"crystal",skill2:"crystal",awaken:"crystal"}
};

export function drawPilotCast(ctx,f,x,y,z,quiet) {
  const art=castSprites[f.id]?.[f.moveKey];
  if (!atlas?.naturalWidth || !art || !f.move || f.hp<=0) return;
  const {age,move,face}=f;
  const prep=age<move.start;
  const active=age>=move.start && age<move.activeEnd;
  // Projectile poses hand off to the authoritative object. Recovery gets no duplicate object.
  if (!prep && (!active || move.projectiles || move.projectile || move.spawnDecoy)) return;
  const ramp=prep?Math.min(1,(age+1)/Math.max(1,move.start)):1;
  const aura = quiet ? .35 : prep ? .24+.57*ramp : .86;
  const ground=art==="vine" || art==="crystal" || art==="decoy";
  const selfBarrier = f.id==="qi" && f.moveKey==="skill2";
  const forward = face * (selfBarrier ? 2 : ground ? 43 : 29);
  const width=art==="crystal"?(f.moveKey==="awaken"?141:100):art==="decoy"?43:art==="vine"?93:art==="dragon"?112:art==="sword"?68:79;
  ctx.save();
  ctx.translate(x+forward,y-z-(ground?0:60));
  ctx.scale(face,1);
  ctx.globalAlpha=aura;
  if (art==="sword") ctx.rotate(f.moveKey==="skill1"?(prep?-.75+.3*ramp:-.16):f.moveKey==="awaken"?.7:-.42);
  if (active && f.id==="fu" && f.moveKey==="skill2") pilotSprite(ctx,"ember",-10,56,144,47,.35,1);
  pilotSprite(ctx,art,0,0,width,art==="sword"?width*.293:ground?width*(.65+.4*ramp):width*.55,.5,ground?1:.5);
  ctx.restore();
}

export function pilotImpactArt(ev,id) {
  if (!atlas?.naturalWidth) return null;
  if (ev.kind==="reaction" && ev.name==="根傷") return "vine";
  if (ev.kind!=="hit" && ev.kind!=="block") return null;
  if (!castSprites[id]?.[ev.move]) return null;
  if (id==="qi") return "shards";
  if (id==="fu") return "ember";
  if (id==="xiang") return "sword";
  return "fissure";
}

export function pilotReleaseArt(id, move, pulse) {
  if (!atlas?.naturalWidth || !castSprites[id]?.[move]) return null;
  if (id==="fu") return move==="skill2" ? "ember" : "projectile";
  if (id==="xiang") return move==="skill1" ? "sword" : "projectile";
  if (id==="qi") return move==="skill2" && pulse>0 ? "shards" : "crystal";
  return move==="awaken" ? "fissure" : "projectile";
}
