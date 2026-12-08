import {atlasManifest} from "../training/atlas-manifest.mjs";
import {choosePose} from "../training/clips.mjs";
import {drawRig,poseIndex,poses} from "./rig.mjs";

export const rigEligible = f => f?.slot===0 && f.id==="xiang" && f.moveKey==="Attack1" && f.state==="Attack1" && Boolean(f.move);

function canvas(width,height){
  const node=document.createElement("canvas");
  node.width=width;node.height=height;
  return node;
}

function cleanReference(image){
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

export async function setupSandbox({camera,getGame,reset,queueAttack,controls}){
  const {toggle,compare,view,status,scenario,apply,opponent,health}=controls;
  const image=new Image();
  image.src="/duel/art/xiang_action.png";
  await image.decode();
  const source=cleanReference(image);
  const offset=[110,190], width=1024,height=640;
  const frames=poses.map((_,index)=>{
    const frame=canvas(width,height);
    const ctx=frame.getContext("2d");
    ctx.translate(...offset);drawRig(ctx,source,index);
    return Object.assign(frame,{complete:true,naturalWidth:width,naturalHeight:height});
  });
  const base=atlasManifest.xiang.frames.action_main;
  const px=offset[0]+source.width*base.pivot[0],py=offset[1]+source.height;
  camera.reviewSprite=(f,anim,x,y,z,scale,matrix,opacity)=>{
    if(!toggle.checked||!rigEligible(f))return null;
    const size=base.worldH*anim.stature(f)*scale/source.height;
    const left=x*scale+matrix.e-f.face*px*size,right=left+f.face*width*size;
    const top=(y-z)*scale+matrix.f-py*size,bottom=top+height*size;
    return {image:frames[poseIndex(f.age)],srcRect:null,quad:[left,top,right,top,left,bottom,right,bottom],
      opacity,flash:0,tint:[1,1,1]};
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
  toggle.onchange=()=>toggle.blur();
  return f=>{
    const eligible=rigEligible(f);
    const state=eligible&&toggle.checked?"骨骼原型":"原版 Atlas";
    if(status.textContent!==state)status.textContent=state;
    const tick=eligible?f.age:-1;
    if(!compare.checked||previous===tick)return;
    previous=tick;
    ctx.fillStyle="#101d2d";ctx.fillRect(0,0,view.width,view.height);
    ctx.fillStyle="#def3ff";ctx.font="14px system-ui";
    ctx.fillText("原版",10,16);ctx.fillText("骨骼原型",180,16);
    if(!eligible)return;
    const anim=camera.animation("xiang");
    const pose=choosePose({...f,legacyAnimation:true});
    const sprite=atlasManifest.xiang.frames[pose.pose]??base;
    const s=.15, h=s*source.height*sprite.worldH/base.worldH, w=sprite.w/sprite.h*h;
    if(anim.atlasImage.complete&&anim.atlasImage.naturalWidth)ctx.drawImage(anim.atlasImage,
      sprite.x,sprite.y,sprite.w,sprite.h,68-w*sprite.pivot[0],110-h*sprite.pivot[1],w,h);
    ctx.drawImage(frames[poseIndex(tick)],238-px*s,110-py*s,width*s,height*s);
  };
}
