import {authoredMotion} from "./visual-motion41.mjs";
import {drawSceneArt,sceneArt} from "./scene-art.mjs";
import {ease} from "./skill-motion.mjs";

const frames={
  rupture:[0,0,340,226], rear:[350,0,340,258], front:[700,0,322,170],
  decoy:[0,260,270,412], cuff:[282,272,300,330], debris:[590,274,320,315]
};
const enabled=typeof Image!=="undefined" && new URLSearchParams(globalThis.location?.search).get("r05Art")!=="0";
export const optimizeR05 = new URLSearchParams(globalThis.location?.search).get("r05Optimize")!=="0";
let atlas;

function ready(){
  if(!enabled)return false;
  if(!atlas){
    atlas=new Image();
    atlas.src="/duel/art/vfx/r05-production.webp";
    atlas.decode?.().catch(()=>{});
  }
  return atlas.complete && atlas.naturalWidth===1024;
}

export function usesR05Art(){return ready();}

export function preloadR05Art(){
  ready();
}

function sprite(ctx,key,x,y,width,height,pivotY=.5){
  drawSceneArt(ctx,atlas,"plant",...frames[key],x-width*.5,y-height*pivotY,width,height);
}

function growFromGround(ctx,key,x,y,w,h,growth){
  if(optimizeR05){
    // Clip at ground using the atlas source rectangle, with no Canvas path.
    if(growth<=0)return;
    const [sx,sy,sw,sh]=frames[key];
    drawSceneArt(ctx,atlas,"plant",sx,sy,sw,sh*growth,x-w*.5,y-h*growth,w,h*growth);
    return;
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(x-w*.51,y-h,w*1.02,h+1);
  ctx.clip();
  sprite(ctx,key,x,y+h*(1-growth),w,h,1);
  ctx.restore();
}

export function r05Decoy(ctx,remaining){
  if(!ready())return false;
  const growth=ease((270-remaining)/19);
  ctx.save();
  ctx.globalAlpha*=ease(remaining/13);
  sprite(ctx,"rupture",0,4,89,48,.9);
  growFromGround(ctx,"decoy",0,0,81,139,growth);
  ctx.restore();
  return true;
}

// A plant is a world object: put the body in the same sorted sprite batch as fighters.
export function emitR05Decoy(ctx,p,tick,scale,matrix,out){
 if(!ready())return false;
 const remaining=(p.until??tick+270)-tick;
 const growth=ease((270-remaining)/19),opacity=ease(remaining/13);
 ctx.save();ctx.globalAlpha*=opacity;
 sprite(ctx,"rupture",p.x,p.y+4,89,48,.9);
 ctx.restore();
 if(growth>0){
   const [sx,sy,sw,sh]=frames.decoy;
   const x0=(p.x-40.5)*scale+matrix.e,x1=(p.x+40.5)*scale+matrix.e;
   const y1=p.y*scale+matrix.f,y0=y1-139*growth*scale;
   out.push({image:sceneArt(ctx,atlas,"plant"),srcRect:{x:sx,y:sy,w:sw,h:sh*growth},
     quad:[x0,y0,x1,y0,x0,y1,x1,y1],opacity,flash:0,tint:[1,1,1]});
 }
 return true;
}

export function r05Field(ctx,p,quiet){
  if(!ready())return false;
  const growth=ease(((p.age??0)+1)/15);
  ctx.save();
  ctx.globalAlpha*=Math.min(quiet?.83:1,(p.life??15)/15);
  if (!authoredMotion(ctx,"roots",quiet?.62:Math.min(.70,growth*.70),p.x,p.y+8,157,110,.5,1)) {
    if(quiet) sprite(ctx,"rupture",p.x,p.y+7,152,96,.89);
    else growFromGround(ctx,"rupture",p.x,p.y+10,170,122,growth);
  }
  ctx.restore();
  return true;
}

export function r05Bind(ctx,joints,face,remaining,quiet,behind){
  if(!ready())return false;
  const growth=ease((47-remaining)/13);
  const release=ease(1-remaining/11);
  const width=(quiet?113:130)+18*release;
  const waist=joints?.length?(joints[2][0]+joints[3][0])*.5:face*4;
  const wristA=joints?.[0]??[face*17,-72];
  const wristB=joints?.[1]??[-face*18,-65];
  ctx.save();
  ctx.globalAlpha*=Math.min(1,remaining/6)*(quiet?.87:1);
  if(behind){
    if(!authoredMotion(ctx,"roots",remaining<9?1:Math.min(.70,growth*.70),waist*.36,4,width,116,.5,1))growFromGround(ctx,"rear",waist*.36,4,width,116,growth);
  }else{
    const wrap=ease((44-remaining)/15);
    sprite(ctx,"front",waist*.52,4-37*wrap+18*release,width,38+10*wrap,1);
    if(!quiet){
      const cuffSize=12+20*wrap;
      for(const [x,y] of [wristA,wristB])sprite(ctx,"cuff",x,y+9*release,cuffSize,cuffSize);
      if(release>0)sprite(ctx,"debris",waist,-33,90+50*release,73);
    }
  }
  ctx.restore();
  return true;
}

export function r05RootImpact(ctx,width){
  if(!ready())return false;
  if(!authoredMotion(ctx,"roots",1,0,0,width*1.18,width*.86))sprite(ctx,"debris",0,0,width*1.18,width*.86);
  return true;
}

export function r05CastCue(ctx,key,phase,progress,quiet){
  if(!ready())return false;
  if(phase==="release" && key!=="awaken")return true;
  ctx.save();
  ctx.globalAlpha*=phase==="recover" ? .58*(1-progress) : .78;
  const reach=quiet?0:12*progress;
  if(key==="skill1"){
    sprite(ctx,"debris",reach,-10,45+15*progress,37);
  }else if(key==="skill2"){
    sprite(ctx,"rupture",reach,2,77,29,.9);
  }else{
    sprite(ctx,phase==="recover"?"debris":"cuff",reach,-10,42+12*progress,46);
  }
  ctx.restore();
  return true;
}
