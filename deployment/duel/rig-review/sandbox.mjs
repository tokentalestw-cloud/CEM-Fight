import {labIdle,labCache} from "./render-lab.mjs";
import {atlasManifest} from "../training/atlas-manifest.mjs";
import {choosePose} from "../training/clips.mjs";
import {SkinManager,connectSkinControls} from "./skins.mjs";
import {drawRig,samplePose} from "./rig.mjs";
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

export function createRigPainter(source,wardrobe,{network=false,character="xiang"}={}){
  const offset=[110,190], width=1024,height=640;
  const makeFrame=()=>Object.assign(canvas(width,height),{complete:true,naturalWidth:width,naturalHeight:height,rigRevision:0});
  let frame=makeFrame();
  const composed=new Map();
  let cacheHits=0,cacheMisses=0;
  const base=atlasManifest[character].frames.action_main;
  const pilot=pilotRigs[character];
  const px=offset[0]+(pilot?.pivot??source.width*base.pivot[0]),py=offset[1]+source.height;
  let motion=createReviewMotion(),lastFighter,lastKey;
  function renderPose(f,worldScale){
    const identity=network?f.slot:f;
    const age=labIdle&&f.state==="Idle"?Math.min(f.age??0,4):f.age;
    const key=(labIdle||labCache?[f.state,age,f.moveKey,f.walkPhase,f.vx,f.vy,f.face,worldScale,wardrobe.revision]:
      [f.state,f.age,f.walkPhase,f.vx,f.vy,wardrobe.revision]).join(":");
    if(lastFighter!==identity||lastKey!==key){
      if(lastFighter!==identity)motion=createReviewMotion();
      lastFighter=identity;lastKey=key;
      const target=pilot?.target(f);
      const pose=target?{...samplePose(0,target),roll:target.roll}:motion(f,worldScale);
      if(labCache){
        const costume=wardrobe.active?.definitions.map(def=>def.id).join("/");
        const composedKey=JSON.stringify([character,costume,worldScale,pose]);
        const cached=composed.get(composedKey);
        if(cached){
          cacheHits++;
          composed.delete(composedKey);
          composed.set(composedKey,cached);
          frame=cached;
          return;
        }
        cacheMisses++;
        if(composed.size===3){
          const earliest=composed.keys().next().value;
          frame=composed.get(earliest);
          composed.delete(earliest);
        }else if(composed.size>0)frame=makeFrame();
        composed.set(composedKey,frame);
      }
      frame.rigRevision++;
      const frameCtx=frame.getContext("2d");
      frameCtx.setTransform(1,0,0,1,0,0);
      frameCtx.clearRect(0,0,width,height);
      frameCtx.translate(...offset);
      if(pose.roll){
        frameCtx.translate(px-offset[0],source.height);
        frameCtx.rotate(pose.roll*Math.PI/180);
        frameCtx.translate(offset[0]-px,-source.height);
      }
      if(!wardrobe.draw(frameCtx,pose)&&character==="xiang")drawRig(frameCtx,source,0,{pose});
    }
  }
  const sprite=(f,anim,x,y,z,scale,matrix,opacity,charScale)=>{
    const eligible=pilot?f.id===character&&(network||f.slot===0)&&Object.hasOwn(pilot.actions,f.state):supportsReview(f,network?f.slot:0);
    if(!eligible){
      if((network?f.slot:f)===lastFighter){lastFighter=null;lastKey=null;}
      return null;
    }
    const worldScale=base.worldH*anim.stature(f)/source.height;
    renderPose(f,worldScale*charScale);
    const size=worldScale*scale;
    const left=x*scale+matrix.e-f.face*px*size,right=left+f.face*width*size;
    const top=(y-z)*scale+matrix.f-py*size,bottom=top+height*size;
    return {image:frame,transient:true,srcRect:null,quad:[left,top,right,top,left,bottom,right,bottom],
      opacity,flash:0,tint:[1,1,1]};
  };
  return {sprite,renderPose,get frame(){return frame;},base,px,py,width,height,
    get workingBytes(){return width*height*4*Math.max(1,composed.size);},
    get cacheHits(){return cacheHits;},get cacheMisses(){return cacheMisses;}};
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
  const {renderPose,base,px,py,width,height}=painter;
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
    ctx.drawImage(painter.frame,238-px*s,110-py*s,width*s,height*s);
  };
}
