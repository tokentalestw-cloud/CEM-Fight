import {authoredMotion} from "./visual-motion41.mjs";
import {drawSceneArt} from "./scene-art.mjs";
import {ease} from "./skill-motion.mjs";

const frames={
  seal:[0,0,332,124], rear:[350,0,330,265], front:[690,0,324,139],
  cube:[0,270,174,192], wall:[184,270,210,309], shards:[405,275,307,267]
};
const enabled=typeof Image!=="undefined" && new URLSearchParams(globalThis.location?.search).get("r04Art")!=="0";
let atlas;

function ready(){
  if(!enabled)return false;
  if(!atlas){
    atlas=new Image();
    atlas.src="/duel/art/vfx/r04-production.webp";
    atlas.decode?.().catch(()=>{});
  }
  return atlas.complete && atlas.naturalWidth===1024;
}
export function preloadR04Art(){ready();}
export function usesR04Art(){return ready();}
function sprite(ctx,key,x,y,w,h,pivot=.5){
  drawSceneArt(ctx,atlas,"effect",...frames[key],x-w*.5,y-h*pivot,w,h);
}
function rise(ctx,key,x,y,w,h,amount){
  ctx.save();
  ctx.beginPath();
  ctx.rect(x-w*.51,y-h,w*1.02,h+1);
  ctx.clip();
  sprite(ctx,key,x,y+(1-amount)*h,w,h,1);
  ctx.restore();
}

const fallbackJoints=[[-19,-64],[19,-64],[-29,-81],[29,-81],[-13,-39],[13,-39],[-17,-13],[17,-13]];

export function r04Bind(ctx,kind,joints,face,remaining,quiet,age,behind){
  if(!kind || !ready())return false;
  const growth=ease((age+1)/10), breakup=ease(1-remaining/10);
  ctx.save();
  ctx.globalAlpha*=Math.min(1,remaining/6);
  if(kind==="prison"){
    const width=quiet?110:141;
    if(behind){
      sprite(ctx,"seal",0,4,width+19,34,.75);
      if (growth>.8 || !authoredMotion(ctx,"crystal",quiet?.5:growth*.72,0,0,width,130,.5,1)) {
        rise(ctx,"rear",0,0,width,136,growth);
      }
    }else{
      rise(ctx,"front",0,3,width,64,growth);
      if(breakup>0 && !quiet && !authoredMotion(ctx,"crystal",1,0,-45,88+64*breakup,85)) {
        sprite(ctx,"shards",0,-45,88+64*breakup,85);
      }
    }
  }else if(behind){
    sprite(ctx,"seal",0,4,108,28,.75);
  }else{
    const points=joints??fallbackJoints;
    for(let i=0;i<points.length;i++){
      const [x,y]=points[i];
      const lock=ease((age+1-i*.45)/5);
      const size=(quiet?16:26)*(.4+.6*lock);
      ctx.save();
      ctx.globalAlpha*=.45+.55*lock;
      sprite(ctx,"cube",joints?x:x*face,y,size,size*1.09);
      ctx.restore();
    }
    if(breakup>0 && !quiet)sprite(ctx,"shards",0,-53,80+45*breakup,76);
  }
  ctx.restore();
  return true;
}

export function r04Wall(ctx,f,tick,quiet){
  if(!ready())return false;
  const remaining=f.shieldUntil-tick;
  ctx.save();
  ctx.globalAlpha*=Math.min(quiet?.45:.67,remaining/12);
  const elapsed=60-remaining;
  const height=115-62*ease((elapsed-14)/8);
  rise(ctx,"wall",f.face*29,-4,59,height,ease(elapsed/11));
  ctx.restore();
  return true;
}

export function r04Cue(ctx,key,phase,t){
  if(!ready())return false;
  const frame=key==="awaken"?"cube":key==="skill2"?"wall":"seal";
  if(phase==="release")return true;
  ctx.save();
  ctx.globalAlpha*=phase==="prep"?.73:.5*(1-t);
  sprite(ctx,frame,0,0,frame==="seal"?75:38,frame==="seal"?22:46);
  ctx.restore();
  return true;
}

export function r04Impact(ctx,width,progress,guarded){
  if(!ready())return false;
  const size=width*(guarded?.75:1.35);
  if(!guarded && authoredMotion(ctx,"crystal",.5+progress*.5,0,-10*progress,size,size*.85))return true;
  sprite(ctx,guarded?"cube":"shards",0,-10*progress,size,size*.85);
  return true;
}

export function r04Release(ctx,style,width,progress){
  if(!ready())return false;
  if(style==="shards"){
    const size=width*(.84+progress*.55);
    sprite(ctx,"shards",15*progress,-13*progress,size,size*.86);
  }
  // The prison and guard wall are rendered at their sustained state anchors.
  return true;
}
