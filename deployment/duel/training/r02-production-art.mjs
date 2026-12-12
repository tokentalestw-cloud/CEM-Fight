import {drawSceneArt} from "./scene-art.mjs";
import {ease} from "./skill-motion.mjs";

const frames={
  charge:[0,0,175,342],counter:[185,0,283,264],tower:[478,0,260,318],
  debris:[0,355,318,149],impact:[329,355,270,267],shock:[611,355,385,160]
};
const enabled=typeof Image!=="undefined" && new URLSearchParams(globalThis.location?.search).get("r02Art")!=="0";
let atlas;

export function preloadR02Art(){
  if(!enabled || atlas)return;
  atlas=new Image();
  atlas.src="/duel/art/vfx/r02-production.webp";
  atlas.decode?.().catch(()=>{});
}
export function usesR02Art(){
  preloadR02Art();
  return Boolean(atlas?.complete && atlas.naturalWidth===1024);
}
function sprite(ctx,key,x,y,w,h,feet=false){
  drawSceneArt(ctx,atlas,"effect",...frames[key],x-w*.5,y-h*(feet?1:.5),w,h);
}

export function r02Charge(ctx,f,x,y,z,anchor,quiet){
  if(f.moveKey!=="skill1" || !f.move || !usesR02Art())return;
  const {age,move,face}=f;
  const active=age>=move.start && age<move.activeEnd;
  const brace=ease(age/Math.max(1,move.start));
  const retract=ease((age-move.activeEnd)/Math.max(1,move.end-move.activeEnd));
  ctx.save();
  ctx.translate(x+(anchor?.grip[0]??face*29)+face*10*brace,y-z+(anchor?.grip[1]??-62));
  ctx.scale(face,1);
  ctx.rotate(quiet?0:(active?-.19:.18*(1-brace)));
  ctx.globalAlpha*=1-retract*.9;
  sprite(ctx,"charge",0,0,48+brace*8,108);
  ctx.restore();
}

export function r02Floor(ctx,f,x,y,tick,quiet){
  if(f.id!=="sheng" || f.hp<=0 || !usesR02Art())return;
  const {face,age,move}=f;
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(face,1);
  if(f.moveKey==="skill1" && move && age>=move.start && age<move.activeEnd){
    ctx.globalAlpha*=quiet?.49:.72;
    sprite(ctx,"debris",-36,2,quiet?93:124,35,true);
  }
  if(f.shieldArt==="fortress" && f.shieldUntil>tick){
    const elapsed=90-(f.shieldUntil-tick);
    const growth=ease((elapsed+1)/9);
    const fold=ease((elapsed-22)/14);
    const h=137-79*fold;
    ctx.globalAlpha*=Math.min(1,(f.shieldUntil-tick)/10);
    // Back panels are grounded. The wider middle plate is drawn in front.
    sprite(ctx,"tower",-92,-7,91,h*growth,true);
    sprite(ctx,"tower",92,-7,91,h*growth,true);
  }
  ctx.restore();
}

export function r02Wall(ctx,f,tick,quiet){
  if(!f.shieldArt || !usesR02Art())return false;
  const remaining=f.shieldUntil-tick;
  ctx.save();
  ctx.scale(f.face,1);
  ctx.globalAlpha*=Math.min(quiet?.87:1,remaining/10);
  if(f.shieldArt==="fortress"){
    const elapsed=90-remaining;
    const h=157-87*ease((elapsed-22)/14);
    sprite(ctx,"tower",4,5,105,h*ease((elapsed+1)/9),true);
  }else{
    const size=75+12*ease((126-remaining)/6);
    sprite(ctx,"counter",39,-66,size,size*.93);
  }
  ctx.restore();
  return true;
}

export function r02Event(ctx,style,t,quiet){
  if(style==="r02Slam"){
    sprite(ctx,"shock",27*t,3,146+83*t,56+11*t,true);
    if(!quiet)sprite(ctx,"debris",25+42*t,-9-14*t,116+45*t,54,true);
  }else{
    const size=(style==="r02Counter"?97:71)*(1+.48*t);
    sprite(ctx,"impact",12*t,-14*t,size,size);
  }
}
