import {authoredMotion} from "./visual-motion41.mjs";
import {drawSceneArt} from "./scene-art.mjs";
import {ease} from "./skill-motion.mjs";

const frames={
  fist:[0,0,347,235], head:[358,0,306,267], jaw:[675,0,248,130],
  body:[0,280,350,193], tail:[363,280,325,152], fire:[0,485,414,238]
};
const enabled=typeof Image!=="undefined" && new URLSearchParams(globalThis.location?.search).get("r01Art")!=="0";
let atlas;

export function preloadR01Art(){
  if(!enabled || atlas)return;
  atlas=new Image();
  atlas.src="/duel/art/vfx/r01-production.webp";
  atlas.decode?.().catch(()=>{});
}
export function usesR01Art(){
  preloadR01Art();
  return Boolean(atlas?.complete && atlas.naturalWidth===1024);
}
function sprite(ctx,key,x,y,w,h,px=.5,py=.5){
  drawSceneArt(ctx,atlas,"effect",...frames[key],x-w*px,y-h*py,w,h);
}

function dragon(ctx,age,quiet){
  const amp=quiet?.37:1;
  const bend=Math.sin(age*.31)*8*amp;
  const bodyTurn=Math.sin(age*.26-.8)*.092*amp;
  const tailTurn=Math.sin(age*.26-1.6)*.23*amp;
  ctx.save();
  ctx.translate(-217,15-15*bodyTurn);
  ctx.rotate(tailTurn+bodyTurn);
  sprite(ctx,"tail",0,0,130,65,.91,.52);
  ctx.restore();

  ctx.save();
  ctx.translate(-91,13);
  ctx.rotate(bodyTurn);
  sprite(ctx,"body",0,0,152,84,.93,.50);
  ctx.restore();

  ctx.save();
  ctx.translate(-98,bend*.35);
  ctx.rotate(Math.sin(age*.31)*.056*amp);
  // The jaw hinges under the cheek; the head runs over its base.
  ctx.save();
  ctx.translate(78,-3);
  ctx.rotate(.1+(.075+.10*Math.sin(age*.39))*amp);
  sprite(ctx,"jaw",0,0,51,21,.14,.24);
  ctx.restore();
  sprite(ctx,"head",0,0,130,115,0,.72);
  ctx.restore();
}

export function r01Shot(ctx,p,quiet){
  const isDragon=p.kind==="fire_dragon";
  if((!isDragon && p.kind!=="flame_fist") || !usesR01Art())return false;
  const age=p.age??0;
  const face=Math.sign(p.vx)||1;
  ctx.save();
  ctx.translate(p.x,p.y-p.z);
  ctx.scale(face,1);
  if(isDragon){
    const wave=quiet ? .5 : (age%15)/15;
    if (!authoredMotion(ctx,"dragon",wave,-4,1,320,142,.91,.59)) dragon(ctx,age,quiet);
  }
  else sprite(ctx,"fist",0,0,119*(.88+.12*ease(age/4)),77,.81,.50);
  ctx.restore();
  return true;
}

export function r01Cue(ctx,key,phase,t,quiet){
  if(!usesR01Art())return false;
  if(phase==="release" && key!=="skill2")return true;
  ctx.save();
  ctx.globalAlpha*=phase==="recover"?.52*(1-t):quiet?.72:1;
  if(key==="skill2" && phase==="release"){
    sprite(ctx,"fire",-14,12,129,74,.80,.62);
  }else{
    const width=phase==="prep"?53+32*t:67;
    sprite(ctx,key==="awaken"?"head":"fist",0,0,width,width*.67,.70,.5);
  }
  ctx.restore();
  return true;
}

export function r01DashTrail(ctx,f,x,y,z,quiet){
  if(f.id!=="fu" || f.moveKey!=="skill2" || !f.move ||
     f.age<f.move.start || f.age>=f.move.activeEnd || !usesR01Art())return;
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(f.face,1);
  ctx.globalAlpha*=quiet?.52:.73;
  sprite(ctx,"fire",-11,-Math.min(18,z),quiet?117:170,quiet?44:58,.78,.96);
  ctx.restore();
}

export function r01Impact(ctx,width,t,guarded){
  if(!usesR01Art())return false;
  const w=width*(guarded?.8:1.29);
  sprite(ctx,"fire",12*t,-9*t,w,w*.57,.52,.54);
  return true;
}
