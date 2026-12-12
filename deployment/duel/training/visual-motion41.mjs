import {depthPreview} from "./depth.mjs";
const rows = Object.freeze({
  roots:[0,4],crystal:[1,3],fingers:[2,3],blade:[3,3],dragon:[4,3]
});
const enabled = typeof Image!=="undefined" &&
  (new URLSearchParams(globalThis.location?.search).get("visualHarmony")==="41" || depthPreview);
let atlas, decoded;

export function preloadHarmonyMotion() {
  if (!enabled || atlas) return decoded;
  atlas=new Image();
  atlas.src="/duel/art/vfx/harmony-motion41.webp";
  decoded=atlas.decode?.().catch(()=>{});
  return decoded;
}

export function motion41Ready() {
  if (!enabled) return false;
  preloadHarmonyMotion();
  return atlas.complete && atlas.naturalWidth===1024;
}

export function authoredMotion(ctx,name,progress,x,y,w,h,anchorX=.5,anchorY=.5) {
  if (!motion41Ready()) return false;
  const [row,count]=rows[name];
  const frame=Math.max(0,Math.min(count-1,Math.floor(progress*count)));
  ctx.drawImage(atlas,frame*256,row*176,256,176,x-w*anchorX,y-h*anchorY,w,h);
  return true;
}
