import {createLook,settleTarget,followPose} from "./follow-through.mjs";
import {largeHeads} from "../training/depth.mjs";
import {skillGesture,skillPolish,skillMotion} from "../training/skill-motion.mjs";
import {groundContact} from "./ground-contact.mjs";
import {trackRigBounds,rigQuad} from "./rig-bounds.mjs";
import {atlasManifest} from "../training/atlas-manifest.mjs";
import {choosePose} from "../training/clips.mjs";
import {SkinManager,connectSkinControls} from "./skins.mjs";
import {drawRig,samplePose,settleGroundPose} from "./rig.mjs";
import {createReviewMotion,supportsReview} from "./locomotion.mjs";

import {pilotRigs} from "./pilot-rigs.mjs";

function canvas(width,height){
  const node=document.createElement("canvas");
  node.width=width;node.height=height;
  return node;
}

export function cleanReference(image){
  const source=canvas(image.width,image.height);
  const ctx=source.getContext("2d",{willReadFrequently:true});
  ctx.drawImage(image,0,0);
  const pixels=ctx.getImageData(0,0,source.width,source.height);
  const {data,width,height}=pixels;
  const alpha=new Uint8Array(width*height);
  for(let i=0;i<alpha.length;i++)alpha[i]=data[i*4+3];
  for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
    const k=y*width+x,p=k*4;
    const edge=alpha[k]<250||[k-1,k+1,k-width,k+width].some(n=>alpha[n]<200);
    const neutral=Math.max(data[p],data[p+2]);
    if(edge&&alpha[k]&&data[p+1]>neutral+25)data[p+1]=neutral+8;
  }
  ctx.putImageData(pixels,0,0);
  return source;
}

// Source-space padding measured across clips including rolled ground poses.
// Only the offscreen origin moves. px/py compensate in both the projected quad
// and the world-space joints, so neither stance nor skill anchors drift.
const envelopes={
  xiang:[204,308,1056,960],
  fu:[110,190,800,768], sheng:[110,190,800,784], qi:[110,210,848,864],
  xuan:[300,110,800,816], chi:[310,110,816,848], min:[310,110,832,848],
  wei:[270,110,896,832], yun:[310,110,816,832]
};
export function rigSurface(character,sourceHeight){
  return largeHeads && Object.hasOwn(envelopes,character)
    ? envelopes[character] : [110,190,1024,sourceHeight>450?sourceHeight+260:640];
}

export function createRigPainter(source,wardrobe,{network=false,character="xiang"}={}){
  const params=new URLSearchParams(location.search);
  // Work in asset pixels, resolving into a smaller intermediate surface only in
  // the network-rendering experiment. Physics and attachment coordinates stay native.
  const density=network && params.get("rigSurface")==="low" ? .65 : 1;
  const [ox,oy,logicalWidth,logicalHeight]=rigSurface(character,source.height);
  const offset=[ox,oy];
  const width=Math.ceil(logicalWidth*density),height=Math.ceil(logicalHeight*density);
  const frame=Object.assign(canvas(width,height),{complete:true,naturalWidth:width,naturalHeight:height});
  const frameCtx=frame.getContext("2d");
  const bounds=(params.get("rigCrop")==="1" || params.get("visualHarmony")==="60")?trackRigBounds(frameCtx,width,height):null;
  let srcRect=null;
  const base=atlasManifest[character].frames.action_main;
  const pilot=pilotRigs[character];
  const px=offset[0]+(pilot?.pivot??source.width*base.pivot[0]),py=offset[1]+source.height;
  const refine=largeHeads && params.get("motion")!=="62" ? settleTarget : null;
  const look=createLook();
  let motion=createReviewMotion(refine),lastFighter,lastKey,jointPose,jointTransform;
  function renderPose(f,worldScale,pitch=0){
    const identity=network?f.slot:f;
    const key=[pitch,f.state,f.age,f.moveKey,f.walkPhase,f.vx,f.vy,f.face,f.bindKind,f.state==="Turn"?f.x:0,f.state==="Turn"?f.y:0,worldScale,wardrobe.revision].join(":");
    if(lastFighter!==identity||lastKey!==key){
      if(lastFighter!==identity)motion=createReviewMotion(refine);
      lastFighter=identity;lastKey=key;
      frameCtx.setTransform(1,0,0,1,0,0);
      frameCtx.clearRect(0,0,width,height);
      bounds?.reset();
      frameCtx.setTransform(density,0,0,density,offset[0]*density,offset[1]*density);
      const raw=pilot?.target(f,worldScale);
      const target=raw && refine ? refine(f,raw,pilot,worldScale) : raw;
      let pose=target?{...samplePose(0,{...target,params:skillGesture(f,target.params,target.feet,target.rig)}),roll:target.roll}:motion(f,worldScale);
      if(refine)followPose(pose,f,pitch);
      if(pose.roll&&["Defeat","Knockdown","GetUp"].includes(f.state)){
        pose=settleGroundPose(pose);
        const contact=groundContact(pose);
        frameCtx.translate(0,-contact.lift);
        frameCtx.translate(contact.x,contact.y);
        frameCtx.rotate(contact.radians);
        frameCtx.translate(-contact.x,-contact.y);
      }else if(pose.roll){
        frameCtx.translate(px-offset[0],source.height);
        frameCtx.rotate(pose.roll*Math.PI/180);
        frameCtx.translate(offset[0]-px,-source.height);
      }
      jointPose=pose;
      jointTransform=f.bindKind==="crystal" || (skillPolish && skillMotion && (f.bindKind==="roots" || f.move)) ? frameCtx.getTransform() : null;
      if(!wardrobe.draw(frameCtx,pose)&&character==="xiang")drawRig(frameCtx,source,0,{pose});
      srcRect=bounds?.rect()??null;
    }
  }
  const sprite=(f,anim,x,y,z,scale,matrix,opacity,charScale,actors)=>{
    const eligible=pilot?f.id===character&&(network||f.slot===0)&&Object.hasOwn(pilot.actions,f.state):supportsReview(f,network?f.slot:0);
    if(!eligible){
      if((network?f.slot:f)===lastFighter){lastFighter=null;lastKey=null;}
      return null;
    }
    const worldScale=base.worldH*anim.stature(f)/source.height;
    renderPose(f,worldScale*charScale,refine?look(f,actors):0);
    const size=worldScale*scale;
    const left=x*scale+matrix.e-f.face*px*size;
    const top=(y-z)*scale+matrix.f-py*size;
    const worldJoint=([jx,jy])=>{
      const p=jointTransform.transformPoint({x:jx,y:jy});
      return [(p.x/density-px)*worldScale*charScale*f.face,(p.y/density-py)*worldScale*charScale];
    };
    const bindJoints=jointTransform && f.bindKind && [
      jointPose.grip,jointPose.backGrip,jointPose.elbow,jointPose.backElbow,
      jointPose.front.knee,jointPose.back.knee,jointPose.front.ankle,jointPose.back.ankle
    ].map(worldJoint);
    const castAnchor=jointTransform && f.move && {
      grip:worldJoint(jointPose.grip), tip:worldJoint(jointPose.tip)
    };
    return {image:frame,transient:true,srcRect,bindJoints,castAnchor,quad:rigQuad(srcRect,width,height,left,top,size/density,f.face),
      opacity,flash:0,tint:[1,1,1]};
  };
  return {sprite,renderPose,frame,base,px,py,width,height,get srcRect(){return srcRect;}};
}

export async function setupSandbox({camera,getGame,reset,queueAttack,controls,character="xiang"}){
  const {toggle,compare,view,status,scenario,apply,opponent,health}=controls;
  const image=new Image();
  image.src="/duel/art/"+character+"_action.png";
  await image.decode();
  const source=cleanReference(image);
  const wardrobe=new SkinManager({approved:source,character});
  if(controls.wardrobe)await connectSkinControls(wardrobe,controls.wardrobe).catch(()=>{
    controls.wardrobe.status.textContent="換裝載入失敗，使用原版";
  });
  camera.reviewSkinStats=()=>({retainedBytes:wardrobe.memoryBytes,activeBytes:wardrobe.active?.activeBytes,
    sources:wardrobe.images.size,ids:wardrobe.active?.definitions.map(def=>def.id)});

  const painter=createRigPainter(source,wardrobe,{character});
  const {renderPose,frame,base,px,py,width,height}=painter;
  camera.reviewSprite=(...args)=>toggle.checked?painter.sprite(...args):null;
  apply.onclick=()=>{
    opponent.value=scenario.value==="guard"?"guard":"dummy";
    health.checked=false;
    reset();
    const [a,b]=getGame().players;
    Object.assign(a,{x:470,y:375,face:1});
    Object.assign(b,{x:scenario.value==="miss"?720:550,y:375,face:-1});
    apply.blur();queueAttack();
  };
  const ctx=view.getContext("2d");
  let previous=null;
  compare.onchange=()=>{view.hidden=!compare.checked;previous=null;};
  toggle.onchange=()=>toggle.blur();
  return f=>{
    const eligible=pilotRigs[character]?f.id===character&&Object.hasOwn(pilotRigs[character].actions,f.state):supportsReview(f);
    const state=eligible&&toggle.checked?"骨骼原型":"原版 Atlas";
    if(status.textContent!==state)status.textContent=state;
    const tick=eligible?f.state+":"+f.age+":"+wardrobe.revision:-1;
    if(!compare.checked||previous===tick)return;
    previous=tick;
    ctx.fillStyle="#101d2d";ctx.fillRect(0,0,view.width,view.height);
    ctx.fillStyle="#def3ff";ctx.font="14px system-ui";
    ctx.fillText("原版",10,16);ctx.fillText("骨骼原型",180,16);
    if(!eligible)return;
    const anim=camera.animation(character);
    const pose=choosePose({...f,legacyAnimation:true});
    const sprite=atlasManifest[character].frames[pose.pose]??base;
    const s=.15, h=s*source.height*sprite.worldH/base.worldH, w=sprite.w/sprite.h*h;
    if(anim.atlasImage.complete&&anim.atlasImage.naturalWidth)ctx.drawImage(anim.atlasImage,
      sprite.x,sprite.y,sprite.w,sprite.h,68-w*sprite.pivot[0],110-h*sprite.pivot[1],w,h);
    renderPose(f,base.worldH*anim.stature(f)/source.height);
    ctx.drawImage(frame,238-px*s,110-py*s,width*s,height*s);
  };
}
