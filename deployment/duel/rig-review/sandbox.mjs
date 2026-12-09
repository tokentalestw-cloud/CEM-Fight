import {loadOfflineAtlas,offlineFrame,offlineSelection} from "./offline-atlas.mjs";
import {createRigBake} from "./rig-atlas-bake.mjs";
import {actions,reviewFighter} from "./actions.mjs";
import {trackRigBounds,rigQuad} from "./rig-bounds.mjs";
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

export function createRigPainter(source,wardrobe,{network=false,character="xiang",baked=false}={}){
  const offset=[110,190], width=1024,height=source.height>450?offset[1]+source.height+70:640;
  const frame=Object.assign(canvas(width,height),{complete:true,naturalWidth:width,naturalHeight:height});
  const frameCtx=frame.getContext("2d");
  const bounds=new URLSearchParams(location.search).get("rigCrop")==="1"?trackRigBounds(frameCtx,width,height):null;
  let srcRect=null;
  const base=atlasManifest[character].frames.action_main;
  const pilot=pilotRigs[character];
  const px=offset[0]+(pilot?.pivot??source.width*base.pivot[0]),py=offset[1]+source.height;
  let motion=createReviewMotion(),lastFighter,lastKey,paintedPose,lastPose;
  function paint(ctx,pose){
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,width,height);
    ctx.translate(...offset);
    if(pose.roll){
      ctx.translate(px-offset[0],source.height);
      ctx.rotate(pose.roll*Math.PI/180);
      ctx.translate(offset[0]-px,-source.height);
    }
    if(!wardrobe.draw(ctx,pose)&&character==="xiang")drawRig(ctx,source,0,{pose});
  }
  function solve(f,worldScale){
    const identity=network?f.slot:f;
    const key=[f.state,f.age,f.moveKey,f.walkPhase,f.vx,f.vy,f.face,worldScale,wardrobe.revision].join(":");
    if(lastFighter!==identity||lastKey!==key){
      if(lastFighter!==identity)motion=createReviewMotion();
      lastFighter=identity;lastKey=key;
      const target=pilot?.target(f);
      lastPose=target?{...samplePose(0,target),roll:target.roll}:motion(f,worldScale);
    }
    return lastPose;
  }
  function renderPose(f,worldScale,pose=solve(f,worldScale)){
    if(paintedPose!==pose){
      bounds?.reset();
      paint(frameCtx,pose);
      srcRect=bounds?.rect()??null;
      paintedPose=pose;
    }
  }
  const cache=baked?createRigBake({width,height,render:paint,bounds:trackRigBounds,
    keyOf:({bind,...pose})=>JSON.stringify(pose)}):null;
  let bakeRevision=-1;
  function prepareBake(){
    if(!cache||!wardrobe.active)return Promise.resolve(false);
    bakeRevision=wardrobe.revision;
    const clips=pilot?.actions??actions;
    const make=pilot?.fighter??reviewFighter;
    const states=["Idle","GuardLoop","Attack1","Skill1"];
    const poses=[];
    for(const state of states){
      const fresh=createReviewMotion();
      const duration=clips[state].ticks;
      for(let age=0;age<duration;age++){
        if((state==="Idle"||state==="GuardLoop")&&age>4)break;
        const f={...make(state,age),vx:0,vy:0,walkPhase:0};
        const target=pilot?.target(f);
        poses.push(target?{...samplePose(0,target),roll:target.roll}:fresh(f,base.worldH/source.height));
      }
    }
    return cache.prepare(poses);
  }
  let offlineBook=null,offlineError=null,offlineRevision=-1;
  function prepareOffline(selection){
    offlineBook=null;
    offlineError=null;
    const revision=wardrobe.revision;
    if(!offlineSelection(character,selection))return Promise.resolve();
    return loadOfflineAtlas(character).then(book=>{
      if(wardrobe.revision===revision){offlineBook=book;offlineRevision=revision;}
    }).catch(error=>{
      if(wardrobe.revision===revision)offlineError=error.message;
    });
  }
  const sprite=(f,anim,x,y,z,scale,matrix,opacity,charScale)=>{
    const eligible=pilot?f.id===character&&(network||f.slot===0)&&Object.hasOwn(pilot.actions,f.state):supportsReview(f,network?f.slot:0);
    if(!eligible){
      if((network?f.slot:f)===lastFighter){lastFighter=null;lastKey=null;}
      return null;
    }
    const worldScale=base.worldH*anim.stature(f)/source.height;
    const pose=solve(f,worldScale*charScale);
    const offline=offlineRevision===wardrobe.revision?offlineFrame(offlineBook,f):null;
    const entry=offline??(cache&&bakeRevision===wardrobe.revision?cache.get(pose):null);
    if(!entry)renderPose(f,worldScale*charScale,pose);
    const size=worldScale*scale;
    const left=x*scale+matrix.e-f.face*px*size;
    const top=(y-z)*scale+matrix.f-py*size;
    return {image:entry?.image??frame,transient:!offline,srcRect:entry?.rect??srcRect,baked:Boolean(entry),offline:Boolean(offline),
      quad:rigQuad(entry?.source??srcRect,width,height,left,top,size,f.face),
      opacity,flash:0,tint:[1,1,1]};
  };
  return {sprite,renderPose,frame,base,px,py,width,height,prepareBake,prepareOffline,
    get offlineStats(){return offlineBook?{bytes:offlineBook.bytes,manifestMs:offlineBook.manifestMs,pageLoadDecodeMs:offlineBook.pageLoadDecodeMs}:offlineError?{error:offlineError}:null;},
    clearBake:()=>cache?.clear(),get bakeStatus(){return cache?.status;},get srcRect(){return srcRect;}};
}

export async function setupSandbox({camera,getGame,reset,queueAttack,controls,character="xiang"}){
  const {toggle,compare,view,status,scenario,apply,opponent,health,mode,cancel,bakeOutput}=controls;
  const image=new Image();
  image.src="/duel/art/"+character+"_action.png";
  await image.decode();
  const source=cleanReference(image);
  const wardrobe=new SkinManager({approved:source,character});
  const requested=new URLSearchParams(location.search).get("rigMode");
  if(mode&&["atlas","live","baked","offline"].includes(requested)){
    mode.value=requested;
    toggle.checked=requested!=="atlas";
  }
  const painter=createRigPainter(source,wardrobe,{character});
  let bakingPainter;
  let offlinePainter;
  let activeMode=mode?.value??"live",lastCommand=null;
  const updateMode=()=>{
    lastCommand=null;
    activeMode=mode?.value??"live";
    if(activeMode==="offline"){
      offlinePainter??=createRigPainter(source,wardrobe,{character});
      const selection=Object.fromEntries(wardrobe.active?.definitions.map(({kind,id})=>[kind,id])??[]);
      offlinePainter.prepareOffline(selection);
    }
    if(activeMode==="baked"&&toggle.checked){
      bakingPainter??=createRigPainter(source,wardrobe,{character,baked:true});
      bakingPainter.prepareBake();
    }else bakingPainter?.clearBake();
  };
  if(controls.wardrobe)await connectSkinControls(wardrobe,controls.wardrobe,updateMode).catch(()=>{
    controls.wardrobe.status.textContent="換裝載入失敗，使用原版";
  });
  camera.reviewSkinStats=()=>({retainedBytes:wardrobe.memoryBytes,activeBytes:wardrobe.active?.activeBytes,
    sources:wardrobe.images.size,ids:wardrobe.active?.definitions.map(def=>def.id),bake:bakingPainter?.bakeStatus,
    offline:offlinePainter?.offlineStats,rendered:lastCommand?.offline?"offline":lastCommand?.baked?"baked":lastCommand?"live":"atlas"});
  camera.reviewBakePending=()=>activeMode==="baked"&&toggle.checked&&bakingPainter?.bakeStatus.state==="baking";
  const {renderPose,frame,base,px,py,width,height}=painter;
  camera.reviewSprite=(fighter,...args)=>{
    if(fighter.slot!==0)return null;
    lastCommand=toggle.checked&&activeMode!=="atlas"?
      (activeMode==="offline"?offlinePainter:activeMode==="baked"&&bakingPainter?bakingPainter:painter).sprite(fighter,...args):null;
    return lastCommand;
  };
  if(mode)mode.onchange=()=>{
    toggle.checked=mode.value!=="atlas";
    const url=new URL(location.href);
    url.searchParams.set("rigMode",mode.value);
    history.replaceState(null,"",url);
    updateMode();
  };
  if(cancel)cancel.onclick=()=>{
    if(mode){mode.value="live";mode.onchange();}
    else updateMode();
  };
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
  toggle.onchange=()=>{toggle.blur();updateMode();};
  return f=>{
    const eligible=pilotRigs[character]?f.id===character&&Object.hasOwn(pilotRigs[character].actions,f.state):supportsReview(f);
    const progress=bakingPainter?.bakeStatus??{done:0,total:0,packed:0,bytes:0};
    const pending=camera.reviewBakePending();
    apply.disabled=pending;
    if(cancel)cancel.hidden=!pending;
    const progressLabel=activeMode==="offline"?(offlinePainter?.offlineStats?.error??"原版服裝的已收錄姿勢使用離線圖集，其餘由即時骨骼繪製"):activeMode!=="baked"?"":
      pending?`烘焙 ${progress.done}／${progress.total}`:
      progress.state==="error"?"烘焙失敗 · 使用即時骨骼":
      `已封裝 ${progress.packed} 格 · ${(progress.bytes/1048576).toFixed(1)} MiB · 未封裝姿勢即時繪製`;
    if(bakeOutput&&bakeOutput.textContent!==progressLabel)bakeOutput.textContent=progressLabel;
    const state=eligible&&toggle.checked&&activeMode!=="atlas"?
      (activeMode==="offline"?(lastCommand?.offline?"離線圖集":"即時骨骼（離線模式）"):activeMode==="baked"?(lastCommand?.baked?"烘焙 Atlas":"即時骨骼（烘焙模式）"):"骨骼原型"):"原版 Atlas";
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
