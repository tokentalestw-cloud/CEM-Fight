import {drawSceneArt} from "./scene-art.mjs";
import {r01Cue,r01Shot} from "./r01-production-art.mjs";
import {r03Blade,r03Cue} from "./r03-production-art.mjs";
import {r04Cue} from "./r04-production-art.mjs";
import {r05CastCue,r05Field} from "./r05-production-art.mjs";
import {castMotion,dragonBend,ease,skillMotion,skillPolish} from "./skill-motion.mjs";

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
  drawSceneArt(ctx,atlas,["decoy","vine"].includes(name)?"plant":"effect",...atlasFrames[name],x-width*anchorX,y-height*anchorY,width,height);
  return true;
}

function drawDragon(ctx,age,quiet) {
  const [sx,sy,sw,sh]=atlasFrames.dragon;
  const width=284,height=167,left=-width*.84,top=-height*.52;
  const strips=quiet?6:16;
  for(let i=0;i<strips;i++){
    const a=i/strips,b=(i+1)/strips;
    const ya=dragonBend(a,age,quiet),yb=dragonBend(b,age,quiet);
    ctx.save();
    ctx.transform(1,(yb-ya)/(width*(b-a)),0,1,left+width*a,top+ya);
    const overlap=i===strips-1?0:.6;
    drawSceneArt(ctx,atlas,"effect",sx+sw*a,sy,sw*(b-a)+overlap,sh,0,0,width*(b-a)+overlap,height);
    ctx.restore();
  }
  // Paint the jaw on top of the face only in the open-mouth area.
  if(!quiet){
    const u=.87, x=left+width*u,y=top+height*.46+dragonBend(u,age,false);
    const opening=.12+.12*Math.sin(age*.48);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(opening);
    drawSceneArt(ctx,atlas,"effect",sx+sw*.87,sy+sh*.455,sw*.105,sh*.092,0,0,width*.105,height*.092);
    ctx.restore();
    ctx.fillStyle="#fff4a0";
    ctx.globalAlpha*=.38+.48*Math.sin(age*.42)**2;
    ctx.fillRect(left+width*.854,top+height*.356+dragonBend(.854,age,false),3.2,1.9);
    if(skillPolish){
      // Advect the flame highlights backward from the cheek along the same
      // bend field so the current curls with the dragon rather than the camera.
      for(let i=0;i<5;i++){
        const u=.82-((age*.038+i*.17)%1)*.8;
        const heightWave=11*Math.sin(age*.23+i);
        ctx.strokeStyle=i%2===0?"#ffd080":"#e15529";
        ctx.lineWidth=1.2;
        ctx.beginPath();
        ctx.moveTo(left+width*u,top+height*.60+dragonBend(u,age,false)+heightWave);
        ctx.quadraticCurveTo(left+width*u-8,top+height*.60+dragonBend(u,age,false)+heightWave+5,
          left+width*u-19,top+height*.61+dragonBend(Math.max(0,u-.07),age,false)+heightWave);
        ctx.stroke();
      }
    }
  }
}

export function drawPilotProjectile(ctx,p,quiet) {
  if(r01Shot(ctx,p,quiet))return true;
  if(r03Blade(ctx,p,quiet))return true;
  if(p.kind==="thorn_field" && r05Field(ctx,p,quiet)) return true;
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
    if (falling) {
      const angle=Math.atan2(-(p.vz||-580),Math.abs(p.vx)||1);
      const hover=skillMotion && p.delay>0 ? (quiet?0:Math.sin(p.delay*.28)*.13)-.52*ease(p.delay/15) : 0;
      ctx.rotate(angle+hover);
    }
    ctx.globalAlpha = p.delay>0 ? .7 : 1;
    const width = kind==="skyblade_final"?100:kind==="floating_blade"?76:62;
    if(skillMotion && !quiet && !(p.delay>0)){
      ctx.save();
      ctx.globalAlpha*=.24;
      pilotSprite(ctx,art,-22,0,width*1.1,width*.20,.73);
      ctx.restore();
    }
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
    if(skillMotion && dragon) drawDragon(ctx,age,quiet);
    else {
      const extension=skillMotion ? .78+.22*ease(age/5) : 1;
      pilotSprite(ctx,art,0,0,dragon?284:138*extension,dragon?167:70,dragon?.84:.77,dragon?.52:.48);
    }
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

export function drawPilotCast(ctx,f,x,y,z,quiet,anchors) {
  const art=castSprites[f.id]?.[f.moveKey];
  if (!atlas?.naturalWidth || !art || !f.move || f.hp<=0) return;
  const {age,move,face}=f;
  const prep=age<move.start;
  const active=age>=move.start && age<move.activeEnd;
  const motion=skillMotion && castMotion(f);
  const recovery=motion?.phase==="recover";
  if (!prep && !recovery && (!active || move.projectiles || move.projectile || move.spawnDecoy)) return;
  const ramp=prep?Math.min(1,(age+1)/Math.max(1,move.start)):1;
  const aura = quiet ? .35 : prep ? .24+.57*ramp : .86;
  const ground=art==="vine" || art==="crystal" || art==="decoy";
  const selfBarrier = f.id==="qi" && f.moveKey==="skill2";
  const forward = face * (selfBarrier ? 2 : ground ? 43 : 29);
  const width=art==="crystal"?(f.moveKey==="awaken"?141:100):art==="decoy"?43:art==="vine"?93:art==="dragon"?112:art==="sword"?68:79;
  ctx.save();
  const recoil=motion ? prep ? -16*motion.t : recovery ? -23*motion.t : 17*motion.t : 0;
  const anchor=skillPolish && anchors && (art==="sword" && f.moveKey==="skill1" ? anchors.tip : anchors.grip);
  const mount=anchor ? ground ? prep ? (1-ramp)*.6 : 0 : 1 : 0;
  const dx=(forward+face*recoil)*(1-mount)+(anchor ? anchor[0]*mount : 0);
  const dy=(ground?0:-60)*(1-mount)+(anchor ? anchor[1]*mount : 0);
  ctx.translate(x+dx,y-z+dy);
  ctx.scale(face,1);
  ctx.globalAlpha=recovery ? aura*.38*(1-motion.t) : aura;
  if (f.id==="xuan" && motion && r05CastCue(ctx,f.moveKey,motion.phase,motion.t,quiet)){
    ctx.restore();
    return;
  }
  if (f.id==="qi" && motion && r04Cue(ctx,f.moveKey,motion.phase,motion.t)){
    ctx.restore();
    return;
  }
  if (f.id==="xiang" && motion && r03Cue(ctx,f.moveKey,motion.phase,motion.t,quiet)){
    ctx.restore();
    return;
  }
  if (f.id==="fu" && motion && r01Cue(ctx,f.moveKey,motion.phase,motion.t,quiet)){
    ctx.restore();
    return;
  }
  if (motion && art==="fist") ctx.rotate(prep?-.22*motion.t:recovery?.22*motion.t:0);
  if (anchor && art==="sword" && f.moveKey==="skill1"){
    ctx.rotate(Math.atan2(anchors.tip[1]-anchors.grip[1],face*(anchors.tip[0]-anchors.grip[0])));
  } else if (art==="sword") ctx.rotate(f.moveKey==="skill1"?(prep?-.75+.3*ramp:-.16):f.moveKey==="awaken"?.7:-.42);
  if (active && f.id==="fu" && f.moveKey==="skill2") pilotSprite(ctx,"ember",-10,56,144,47,.35,1);
  const drawWidth=motion && art==="fist" ? width*(prep?.69+.31*ramp:recovery?1-.32*motion.t:1) : width;
  pilotSprite(ctx,art,0,0,drawWidth,art==="sword"?width*.293:ground?width*(.65+.4*ramp):width*.55,.5,ground?1:.5);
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

const telegraphColor={fu:"#e7925b",xiang:"#99cef5",xuan:"#a0bb77",qi:"#bda0ef"};
export function drawPilotTelegraph(ctx,f,quiet,layer) {
  const art=castSprites[f.id]?.[f.moveKey];
  if(!skillPolish || !skillMotion || !atlas?.naturalWidth || !art || !f.move || f.age>=f.move.start)return;
  const {t}=castMotion(f);
  const projectile=f.move.projectile ?? f.move.projectiles?.[0];
  const near=projectile?Math.max(0,projectile.offset??20):f.move.box[0];
  const far=projectile?near+Math.min(145,(projectile.radius??20)*2.5):f.move.box[1];
  ctx.save();
  ctx.translate(f.x,f.y);
  ctx.scale(f.face,1);
  ctx.globalAlpha=quiet?.42:.29+.28*t;
  ctx.strokeStyle=telegraphColor[f.id];
  ctx.lineWidth=1.5;
  const lane=layer==="behind"?-7:7;
  ctx.beginPath();
  ctx.moveTo(near,lane*.65);ctx.lineTo(near+9,lane);
  ctx.lineTo(near+(far-near)*(.38+.62*t),lane);
  ctx.stroke();
  ctx.restore();
}
