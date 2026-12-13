// A client-only art variant. Never serialize presentation choices into a match.
const options=new URLSearchParams(globalThis.location?.search);
const mode=options.get("visualHarmony");
// Ship the battle rig on player-facing routes. Keep explicit A/B modes and
// instrumented studio sessions independent of the live release.
const playerRoute=["/training/","/alpha/","/duel/","/solo/","/characters/"].includes(globalThis.location?.pathname);
const studio=options.has("mastery") || [...options.keys()].some(k=>/^r0[1-9]rig$/.test(k));
export const depthPreview=mode==="60" || (mode===null && playerRoute && !studio);
export const pilots=Object.freeze({
  xiang:{x:132,scale:1.12}, fu:{x:852,scale:1.10}, yun:{x:1604,scale:1.11}
});
export const pilotFor=id=>Object.hasOwn(pilots,id)?pilots[id]:null;
// Only the live rig uses this scale. Keep the portrait sheet and world units independent.
const battleHeads=Object.freeze({
  fu:1.06, sheng:1.04, xiang:1.06, qi:1.04, xuan:1.04,
  chi:1.05, min:1.06, wei:1.04, yun:1.05
});
export const largeHeads=depthPreview && new URLSearchParams(globalThis.location?.search).get("heads")!=="classic";
export const headFactor=id=>largeHeads && Object.hasOwn(battleHeads,id)
  ? battleHeads[id] : depthPreview ? pilotFor(id)?.scale ?? 1 : 1;

// Authoring sheet measures 2172x724. Never sample into the draft uniform patches.
let sheet;
export function highPortrait(id){
  if(!depthPreview || !pilotFor(id))return null;
  if(!sheet){
    sheet=new Image();
    sheet.decoding="async";
    sheet.src="/duel/art/portraits-depth.webp";
  }
  return sheet;
}
export function drawPortrait(ctx,id,x,y,diameter) {
  const image=highPortrait(id);
  if(!image?.complete || image.naturalWidth!==2172)return false;
  ctx.drawImage(image,pilotFor(id).x,0,504,504,x,y,diameter,diameter);
  return true;
}

// Decode once, removing residual light matte from the canopy at working resolution.
let pending, canopy;
export function preloadCanopy(){
  if(pending)return pending;
  const source=new Image();
  source.src="/duel/art/camphor-depth.webp";
  pending=source.decode().then(()=>{
    const layer=document.createElement("canvas");
    layer.width=1086;layer.height=210;
    const ctx=layer.getContext("2d");
    ctx.drawImage(source,0,0,2172,420,0,0,1086,210);
    const rgba=ctx.getImageData(0,0,1086,210),d=rgba.data;
    for(let i=0;i<d.length;i+=4){
      const chroma=Math.max(d[i],d[i+1],d[i+2])-Math.min(d[i],d[i+1],d[i+2]);
      d[i+3]*=Math.min(1,Math.max(0,(chroma-14)/25,(135-d[i+2])/60));
    }
    ctx.putImageData(rgba,0,0);
    canopy=layer;
  }).catch(()=>{pending=null;});
  return pending;
}

export function canopyPass(ctx,w,h,x,tick,ground){
  if(!canopy)return;
  const span=Math.min(w*.69,h*1.46);
  const wind=Math.sin(tick*.021), drift=(480-x)/960;
  ctx.save();
  ctx.resetTransform();
  if(ground){
    ctx.globalCompositeOperation="multiply";
    ctx.globalAlpha=.14;
    ctx.drawImage(canopy,span*(-.14+drift*.44+wind*.005),h*.84,span,h*.18);
  }else{
    ctx.drawImage(canopy,span*(-.085+drift*.21+wind*.003),span*(-.038+wind*.003),span,span*210/1086);
    // Scattered leaves at different depths. No changes to the simulation clock.
    for(let i=0;i<6;i++){
      const time=(tick*(.00093+i*.00008)+i*.372)%1;
      const size=h*(.009+.001*i);
      ctx.save();
      ctx.translate(w*((i*.357)%1+time*.17+.028*Math.sin(time*13+i)+drift*.1),h*(time*.83+.05));
      ctx.rotate(time*8+i+wind*.35);
      ctx.scale(size,size*(.32+.25*Math.cos(22*time)));
      ctx.globalAlpha=.72*Math.sin(Math.PI*time);
      ctx.fillStyle=i%2?"#ad922b":"#717c2e";
      ctx.beginPath();ctx.moveTo(-1,0);ctx.quadraticCurveTo(.1,-1.7,1,0);
      ctx.quadraticCurveTo(.2,1.4,-1,0);ctx.fill();
      ctx.fillStyle="#ffdf79";ctx.beginPath();ctx.moveTo(-1,0);
      ctx.quadraticCurveTo(.1,-1.7,1,0);ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

// Project the current posed silhouette, including mirrored weapons, onto the floor.
let stamp;
export function castPose(ctx,{image,srcRect,quad:q,foot}){
  if(!stamp){
    stamp=document.createElement("canvas");
    stamp.width=96;stamp.height=96;
  }
  const s=stamp.getContext("2d");
  const r=srcRect??{x:0,y:0,w:image.width,h:image.height};
  s.clearRect(0,0,96,96);
  s.drawImage(image,r.x,r.y,r.w,r.h,0,0,96,96);
  s.globalCompositeOperation="source-in";
  s.fillStyle="#252633";s.fillRect(0,0,96,96);
  s.globalCompositeOperation="source-over";
  ctx.save();
  ctx.globalAlpha=.22/(1+foot.z/65);
  ctx.setTransform(1,0,-.52,-.22,foot.y*.52,foot.y*1.22);
  ctx.transform((q[2]-q[0])/96,(q[3]-q[1])/96,(q[4]-q[0])/96,(q[5]-q[1])/96,q[0],q[1]);
  ctx.drawImage(stamp,0,0);
  ctx.restore();
}
