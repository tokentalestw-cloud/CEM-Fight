import {authoredMotion,motion41Ready} from "./visual-motion41.mjs";
import {drawSceneArt} from "./scene-art.mjs";
import {ease} from "./skill-motion.mjs";

const frames={
  blade:[0,0,348,185],fragments:[358,0,305,241],palm:[673,0,315,282],
  finger:[0,253,106,350],thumb:[119,253,277,219],slam:[409,294,515,262]
};
const enabled=typeof Image!=="undefined" && new URLSearchParams(globalThis.location?.search).get("r06Art")!=="0";
let atlas;

export function preloadR06Art(){
  if(!enabled || atlas)return;
  atlas=new Image();
  atlas.src="/duel/art/vfx/r06-production.webp";
  atlas.decode?.().catch(()=>{});
}
export function usesR06Art(){
  preloadR06Art();
  return Boolean(atlas?.complete && atlas.naturalWidth===1024);
}
function sprite(ctx,key,x,y,w,h,px=.5,py=.5){
  drawSceneArt(ctx,atlas,"effect",...frames[key],x-w*px,y-h*py,w,h);
}

export function r06Blade(ctx,p,quiet){
  if(p.kind!=="magnetic_blade" || !usesR06Art())return false;
  const age=p.age??0;
  const formed=ease(age/6);
  ctx.save();
  ctx.translate(p.x,p.y-p.z);
  ctx.scale(Math.sign(p.vx)||1,1);
  if(!quiet && formed<1){
    ctx.save();
    ctx.globalAlpha*=.81*(1-formed);
    sprite(ctx,"fragments",-20,0,117-45*formed,75-38*formed);
    ctx.restore();
  }
  sprite(ctx,"blade",0,0,102*(.76+.24*formed),54,.72);
  ctx.restore();
  return true;
}

const fingerHinges=[[-41,-24],[-15,-39],[12,-41],[41,-31]];
function digits(ctx,closure){
  for(let i=0;i<fingerHinges.length;i++){
    const [x,y]=fingerHinges[i];
    const spread=(i-1.5)*.19;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(spread*(1-.62*closure)+(i-1.5)*.28*closure);
    const bend=ease(closure);
    sprite(ctx,"finger",0,-6*bend,22+2*bend,68-24*Math.sin(Math.PI*bend),.5,.93-.69*bend);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(-44,13);
  ctx.rotate(-.22+closure*.72);
  sprite(ctx,"thumb",0,0,61,47,.21,.67);
  ctx.restore();
}

export function r06Bind(ctx,facing,age,remain,quiet,behind){
  if(!usesR06Art())return false;
  const close=ease((age+1)/11);
  const dissolve=ease(remain/7);
  const slam=ease((age-18)/9);
  ctx.save();
  ctx.scale(facing,1);
  ctx.translate(4,-57+slam*24);
  ctx.globalAlpha*=dissolve*(quiet?.76:1);
  if(behind){
    if(!authoredMotion(ctx,"fingers",quiet?.38:close,0,7,140,130))sprite(ctx,"palm",0,7,125,112);
  }else{
    if(!motion41Ready())digits(ctx,close);
    if(!quiet && slam>0)sprite(ctx,"fragments",0,41,88+37*slam,50);
  }
  ctx.restore();
  return true;
}

export function r06CastCue(ctx,f,x,y,z,anchor,quiet){
  if(f.id!=="chi" || !f.move || !["skill1","skill2","awaken"].includes(f.moveKey) ||
     f.age>=f.move.start || !usesR06Art())return;
  const t=ease((f.age+1)/Math.max(1,f.move.start));
  ctx.save();
  ctx.translate(x+(anchor?.grip[0]??f.face*28),y-z+(anchor?.grip[1]??-67));
  ctx.scale(f.face,1);
  ctx.globalAlpha*=quiet?.7:.78+.22*t;
  if(f.moveKey==="awaken"){
    ctx.scale(.62+.38*t,.62+.38*t);
    sprite(ctx,"palm",0,7,90,81);
    digits(ctx,t*.3);
  }else{
    sprite(ctx,"fragments",f.moveKey==="skill2"?37:0,0,113-44*t,74-28*t);
  }
  ctx.restore();
}

export function r06Impact(ctx,style,t,quiet){
  if(style==="r06Slam"){
    sprite(ctx,"slam",9*t,4,146+89*t,79+23*t,.52,1);
    return;
  }
  const width=style==="r06Pull"?156-95*t:style==="r06Field"?108-57*t:68+37*t;
  if(!quiet && style==="r06Pull")ctx.rotate(t*.55);
  sprite(ctx,"fragments",0,0,width,width*.79);
}
