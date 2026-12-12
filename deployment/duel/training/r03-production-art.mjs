import {authoredMotion} from "./visual-motion41.mjs";
import {drawSceneArt} from "./scene-art.mjs";
import {ease} from "./skill-motion.mjs";

const frames={
  blade:[0,0,432,115], final:[445,0,456,176], slash:[0,191,336,256],
  trail:[350,194,415,96], impact:[350,301,296,232], chips:[670,301,326,192]
};
const enabled=typeof Image!=="undefined" && new URLSearchParams(globalThis.location?.search).get("r03Art")!=="0";
let atlas;

export function preloadR03Art(){
  if(!enabled || atlas)return;
  atlas=new Image();
  atlas.src="/duel/art/vfx/r03-production.webp";
  atlas.decode?.().catch(()=>{});
}
export function usesR03Art(){
  preloadR03Art();
  return Boolean(atlas?.complete && atlas.naturalWidth===1024);
}
function sprite(ctx,key,x,y,w,h,pivotX=.5,pivotY=.5){
  drawSceneArt(ctx,atlas,"effect",...frames[key],x-w*pivotX,y-h*pivotY,w,h);
}
export function awaitingR03Blade(p){
  return p.delay>0 && (p.kind==="skyblade" || p.kind==="skyblade_final") && usesR03Art();
}
export function r03Blade(ctx,p,quiet){
  const falling=p.kind==="skyblade" || p.kind==="skyblade_final";
  if((!falling && p.kind!=="floating_blade") || !usesR03Art())return false;
  const final=p.kind==="skyblade_final", queued=falling && p.delay>0;
  const width=final?128:falling?112:101;
  const face=Math.sign(p.vx)||1;
  // Separate the warning silhouettes by volley, then converge on the
  // authoritative spawn coordinates as each blade becomes collision-active.
  const spread=queued?ease(p.delay/18)*(p.visualWave??0):0;
  const slope=falling?Math.atan2(-p.vz,Math.abs(p.vx)):0;
  ctx.save();
  // Existing depth and altitude offsets nearly cancel in screen projection.
  // Keep the three horizontal silhouettes apart without moving collision.
  const lane=falling?0:(p.visualLane??0)*11;
  ctx.translate(p.x-face*spread*19,p.y-p.z-spread*12+lane);
  ctx.scale(face,1);
  ctx.rotate(slope-(quiet?0:ease((p.delay??0)/18)*.25));
  if(queued)ctx.globalAlpha*=quiet?.58:.57+.2*(1-ease(p.delay/18));
  if(!queued && !quiet){
    ctx.save();
    ctx.globalAlpha*=.56;
    sprite(ctx,"trail",-23,0,width*1.03,24,.86);
    ctx.restore();
  }
  sprite(ctx,final?"final":"blade",0,0,width,width*(final?.38:.266),.76);
  ctx.restore();
  return true;
}

export function r03Cue(ctx,key,phase,progress,quiet){
  if(!usesR03Art())return false;
  if(phase==="release")return true;
  ctx.save();
  ctx.globalAlpha*=phase==="recover" ? .54*(1-progress) : quiet?.75:1;
  const width=key==="awaken"?88:phase==="prep"?65+19*progress:68;
  sprite(ctx,key==="awaken"?"final":"blade",0,0,width,key==="awaken"?30:22,.60);
  ctx.restore();
  return true;
}

export function r03Slash(ctx,progress,quiet){
  if(!usesR03Art())return false;
  const size=115+44*progress;
  if(authoredMotion(ctx,"blade",quiet?.49:progress,27*progress,0,size,size*.73,.43))return true;
  sprite(ctx,"slash",27*progress,0,size,size*.73,.43);
  if(!quiet){
    ctx.globalAlpha*=.5;
    sprite(ctx,"trail",-19,8,131,24,.73);
  }
  return true;
}

export function r03Impact(ctx,width,progress,guarded,quiet){
  if(!usesR03Art())return false;
  const size=width*(guarded?.86:1.28);
  sprite(ctx,guarded?"chips":"impact",12*progress,-11*progress,size,size*.76);
  if(!quiet && !guarded){
    ctx.globalAlpha*=.5*(1-progress);
    sprite(ctx,"chips",15+39*progress,-9-23*progress,size,size*.60);
  }
  return true;
}
