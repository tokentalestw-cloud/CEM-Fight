import {animationManifest,atlasManifest} from "../training/atlas-manifest.mjs";
import {animationStates} from "../training/clips.mjs";
import {anchors,bounds,eventTypes,frameAt,packPages,phases,readRig,sampleRig} from "./format.mjs";

const ui = Object.fromEntries([...document.querySelectorAll("[id]")].map(el=>[el.id,el]));
const images = new Map();
const project = {frames:[]};
let reference=[],idle=[],current=0,cursor=0,playing=false,last=0,busy=false,previewUntil=0;
const option = (select,value,label=value) => select.add(new Option(label,value));
for(const atlas of Object.values(atlasManifest)) if(/^R\d{2}$/.test(atlas.code)) option(ui.fighter,atlas.id,atlas.code+" "+atlas.name);
for(const state of animationStates) option(ui.action,state);
for(const phase of phases) option(ui.phase,phase,phase||"無");
for(const anchor of anchors) option(ui.anchor,anchor);
ui.fighter.value="xiang";

function bitmap(url){
  if(!images.has(url)){
    const img=new Image();
    img.src=url;
    images.set(url,img.decode().then(()=>img).catch(error=>{images.delete(url);throw error;}));
  }
  return images.get(url);
}
function canvas(w,h){
  const node=document.createElement("canvas");
  node.width=w;node.height=h;
  return node;
}
function inspect(img,rect,name){
  const {x,y,w,h}=rect;
  if (![x,y,w,h].every(Number.isInteger)||x<0||y<0||w<1||h<1||x+w>img.width||y+h>img.height||w*h>8_000_000) throw new Error("圖片裁切範圍無效");
  const original=canvas(w,h);
  const ctx=original.getContext("2d",{willReadFrequently:true});
  ctx.drawImage(img,x,y,w,h,0,0,w,h);
  const crop=bounds(ctx.getImageData(0,0,w,h).data,w,h);
  if(!crop)return null;
  const cropped=canvas(crop.w,crop.h);
  cropped.getContext("2d").drawImage(original,-crop.x,-crop.y);
  return {image:cropped,name,width:crop.w,height:crop.h,sourceWidth:w,sourceHeight:h,
    sourceOffset:[crop.x,crop.y],edge:crop.partial,opaque:crop.w===w&&crop.h===h&&ctx.getImageData(0,0,1,1).data[3]===255,
    duration:6,phase:"",anchors:{foot:[w/2-crop.x,h-crop.y]},root:[0,0],hitbox:[],hurtbox:[],events:[]};
}
function referenceFrames(img,atlas,clip){
  return (clip?.frames??[]).map(frame=>{
    const rect=atlas.frames[frame.frame];
    if(!rect)return null;
    return {image:img,rect,width:rect.w,height:rect.h,name:frame.frame,duration:frame.duration,
      phase:frame.phase??"",anchors:{foot:[rect.w*rect.pivot[0],rect.h*rect.pivot[1]],
      ...(rect.weaponTip?{tip:[rect.w*rect.weaponTip[0],rect.h*rect.weaponTip[1]]}:{})},
      root:[0,0],hitbox:[],hurtbox:[],events:[],worldH:rect.worldH};
  }).filter(Boolean);
}
async function loadReference(useAsDraft=true){
  const fighter=ui.fighter.value, action=ui.action.value;
  const atlas=atlasManifest[fighter];
  const img=await bitmap("/duel/art/"+atlas.image);
  if(fighter!==ui.fighter.value||action!==ui.action.value)return;
  reference=referenceFrames(img,atlas,animationManifest[fighter].states[action]);
  idle=referenceFrames(img,atlas,animationManifest[fighter].states.Idle);
  if(useAsDraft){
    delete project.rig;
    project.frames=reference.map(frame=>({...frame,anchors:{...frame.anchors}}));
    select(0);
    ui.status.textContent="已載入既有姿勢。After 可獨立編輯或匯入新畫格。";
  }
}
function position(frame){
  const referenceHeight=Math.max(1,Number(ui.nativeHeight.value)||620);
  const scale=(frame.worldH ? frame.worldH/frame.height : 166/referenceHeight)*2/3*(ui.zoom.checked?2:1);
  const foot=frame.anchors.foot;
  return {scale,x:250-foot[0]*scale,y:322-foot[1]*scale};
}
function drawFrame(ctx,frame,opacity=1){
  if(!frame)return;
  const {scale,x,y}=position(frame);
  const rect=frame.rect??{x:0,y:0,w:frame.width,h:frame.height};
  ctx.globalAlpha=opacity;
  ctx.drawImage(frame.image,rect.x,rect.y,rect.w,rect.h,x,y,frame.width*scale,frame.height*scale);
  ctx.globalAlpha=1;
}
function panel(node,frame,frames,index,editable){
  const ctx=node.getContext("2d");
  ctx.clearRect(0,0,500,400);
  ctx.strokeStyle="#638da5";
  ctx.beginPath();ctx.moveTo(30,322);ctx.lineTo(470,322);ctx.stroke();
  if(editable&&ui.onion.checked){
    drawFrame(ctx,frames[index-1],.23);
    drawFrame(ctx,frames[index+1],.23);
  }
  drawFrame(ctx,frame);
  if(!frame)return;
  const {x,y,scale}=position(frame);
  for(const [name,p] of Object.entries(frame.anchors)){
    ctx.fillStyle=name==="foot"?"#ffe49a":"#7fe9dd";
    ctx.fillRect(x+p[0]*scale-2,y+p[1]*scale-2,5,5);
    ctx.fillText(name,x+p[0]*scale+6,y+p[1]*scale);
  }
  for(const [box,color] of [[frame.hitbox,"#ff8a79"],[frame.hurtbox,"#72c5ff"]]){
    if(box?.length!==4)continue;
    ctx.strokeStyle=color;
    ctx.strokeRect(x+box[0]*scale,y+box[1]*scale,box[2]*scale,box[3]*scale);
  }
  ctx.strokeStyle="#8aecdc";
  ctx.beginPath();
  let first=true;
  for(const part of frames){
    if(!part.anchors.tip)continue;
    const pos=position(part);
    const px=pos.x+part.anchors.tip[0]*pos.scale, py=pos.y+part.anchors.tip[1]*pos.scale;
    if(first)ctx.moveTo(px,py);else ctx.lineTo(px,py);
    first=false;
  }
  ctx.stroke();
  if(editable&&project.rig&&ui.rigOverlay.checked){
    const points=sampleRig(project.rig,cursor);
    ctx.strokeStyle="#ffb464";
    ctx.fillStyle="#ffb464";
    for(const bone of project.rig.bones){
      const [bx,by]=points.get(bone.name);
      const parent=points.get(bone.parent);
      if(parent){
        ctx.beginPath();
        ctx.moveTo(x+parent[0]*scale,y+parent[1]*scale);
        ctx.lineTo(x+bx*scale,y+by*scale);
        ctx.stroke();
      }
      ctx.fillRect(x+bx*scale-2,y+by*scale-2,4,4);
    }
  }
}
function redraw(){
  const oldIndex=frameAt(reference,cursor);
  panel(ui.before,reference[oldIndex],reference,oldIndex,false);
  panel(ui.after,previewUntil>performance.now()?idle[0]:project.frames[current],project.frames,current,true);
}
function total(){return project.frames.reduce((n,f)=>n+f.duration,0);}
function mark(){
  [...ui.frames.children].forEach((el,i)=>{
    el.setAttribute("aria-current",String(i===current));
    el.textContent=project.frames[i].name+" · "+project.frames[i].duration+"t";
  });
  ui.scrub.max=Math.max(0,total()-1);
  ui.scrub.value=cursor;
  redraw();
}
function fields(){
  const frame=project.frames[current];
  if(!frame)return;
  for(const key of ["name","duration","phase"])ui[key].value=frame[key];
  for(const key of ["root","hitbox","hurtbox"])ui[key].value=frame[key].join(",");
  ui.pulse.value=frame.pulse??"";
  ui.events.value=JSON.stringify(frame.events);
}
function select(index,seek=true){
  current=Math.max(0,Math.min(project.frames.length-1,index));
  if(seek)cursor=project.frames.slice(0,current).reduce((n,frame)=>n+frame.duration,0);
  ui.frames.replaceChildren(...project.frames.map((frame,i)=>{
    const button=document.createElement("button");
    button.onclick=()=>{stop();select(i);};
    return button;
  }));
  fields();mark();
}
function stop(){playing=false;ui.play.textContent="播放";}
function scrub(tick){
  cursor=tick;
  const next=frameAt(project.frames,cursor);
  if(next!==current){current=next;fields();}
  mark();
}
function play(now){
  if(playing&&total()){
    cursor+=(now-last)*.06*Number(ui.speed.value)*(ui.reverse.checked?-1:1);
    if(cursor<0||cursor>=total()){
      if(ui.loop.checked)cursor=((cursor%total())+total())%total();
      else{cursor=Math.max(0,Math.min(total()-1,cursor));stop();}
    }
    scrub(cursor);
  }
  last=now;
  requestAnimationFrame(play);
}
requestAnimationFrame(play);
ui.play.onclick=()=>{if(playing)stop();else{playing=true;ui.play.textContent="暫停";}};
ui.prev.onclick=()=>{stop();select(current-1);};
ui.next.onclick=()=>{stop();select(current+1);};
ui.scrub.oninput=()=>{stop();scrub(Number(ui.scrub.value));};
ui.zoom.onchange=ui.onion.onchange=ui.nativeHeight.onchange=ui.rigOverlay.onchange=redraw;
function moveFrame(direction){
  const target=current+direction;
  if(target<0||target>=project.frames.length)return;
  stop();
  const [frame]=project.frames.splice(current,1);
  project.frames.splice(target,0,frame);
  select(target);
}
ui.moveLeft.onclick=()=>moveFrame(-1);
ui.moveRight.onclick=()=>moveFrame(1);
ui.remove.onclick=()=>{
  if(!project.frames.length)return;
  stop();
  project.frames.splice(current,1);
  select(current);
};
ui.fighter.onchange=ui.action.onchange=()=>{
  stop();
  project.frames=[];
  reference=[];
  idle=[];
  select(0);
  loadReference().catch(showError);
};
ui.transition.onclick=()=>{
  stop();
  select(project.frames.length-1);
  setTimeout(()=>{
    previewUntil=performance.now()+700;
    redraw();
    setTimeout(redraw,710);
  },250);
};
ui.after.onpointerdown=event=>{
  const frame=project.frames[current];
  if(!frame)return;
  const box=ui.after.getBoundingClientRect();
  const {x,y,scale}=position(frame);
  frame.anchors[ui.anchor.value]=[
    Math.round(((event.clientX-box.left)*500/box.width-x)/scale),
    Math.round(((event.clientY-box.top)*400/box.height-y)/scale)
  ];
  redraw();
};
for(const key of ["name","duration","phase","pulse","root","hitbox","hurtbox","events"])ui[key].onchange=()=>{
  const frame=project.frames[current];
  if(!frame)return;
  const input=ui[key].value.trim();
  try{
    let value=input;
    if(key==="duration")value=Math.max(1,Math.min(600,Math.round(Number(input)||1)));
    if(key==="pulse"){
      value=input==="" ? undefined : Number(input);
      if(value!==undefined&&(frame.phase!=="active"||!Number.isInteger(value)||value<0||value>99))throw new Error("段號限有效攻擊格，介於 0 到 99");
    }
    if(key==="phase"&&value!=="active")delete frame.pulse;
    if(["root","hitbox","hurtbox"].includes(key)){
      value=input?input.split(",").map(Number):[];
      if((key==="root"?value.length!==2:![0,4].includes(value.length))||!value.every(Number.isFinite))throw new Error("請輸入有效座標");
    }
    if(key==="events"){
      value=JSON.parse(input||"[]");
      if(!Array.isArray(value)||value.some(e=>!eventTypes.includes(e?.type)))throw new Error("事件類型："+eventTypes.join("、"));
    }
    frame[key]=value;fields();mark();
  }catch(error){showError(error);fields();}
};
ui.rename.onclick=()=>{project.frames.forEach((frame,i)=>{frame.name=(ui.prefix.value.trim()||"frame")+"_"+String(i+1).padStart(3,"0");});fields();mark();};
function showError(error){ui.status.textContent=error.message;}
function sourceRect(frame){return frame.rect??{x:0,y:0,w:frame.width,h:frame.height};}
function serialize(){
  if(!project.frames.length)throw new Error("請先匯入畫格");
  const pages=packPages(project.frames);
  const atlases=pages.map(({width,height})=>canvas(width,height));
  const slots=pages.flatMap(({rects},page)=>rects.map(rect=>({page,rect})));
  const fingerprints=new Set();
  let duplicates=0,small=0,edge=0,drift=0;
  const frames=project.frames.map((frame,i)=>{
    const {image,rect,...meta}=frame;
    const src=sourceRect(frame),{rect:dest,page}=slots[i];
    atlases[page].getContext("2d").drawImage(image,src.x,src.y,src.w,src.h,dest.x,dest.y,dest.w,dest.h);
    if(frame.height<512)small++;
    if(frame.edge||frame.opaque)edge++;
    const cell=canvas(frame.width,frame.height);
    cell.getContext("2d").drawImage(image,src.x,src.y,src.w,src.h,0,0,src.w,src.h);
    const fingerprint=cell.toDataURL();
    if(fingerprints.has(fingerprint))duplicates++;
    fingerprints.add(fingerprint);
    const foot=frame.anchors.foot.map((v,index)=>v+(frame.sourceOffset?.[index]??0));
    const first=project.frames[0].anchors.foot.map((v,index)=>v+(project.frames[0].sourceOffset?.[index]??0));
    if(Math.hypot(foot[0]-first[0],foot[1]-first[1])>4)drift++;
    return {...meta,rect:dest,page};
  });
  ui.status.textContent=`${frames.length} 格 · ${duplicates} 重複 · ${small} 低於 512px · ${edge} 透明邊緣警告 · ${drift} 腳底偏移警告`;
  return {schema:1,fighter:ui.fighter.value,action:ui.action.value,loop:ui.loop.checked,nativeHeight:Number(ui.nativeHeight.value)||620,atlases:atlases.map(image=>image.toDataURL("image/png")),frames,rig:project.rig};
}
async function openProject(data){
  const pages=data.atlases??[data.atlas];
  if(data.schema!==1||!Array.isArray(pages)||!pages.length||!pages.every(page=>/^data:image\/png;base64,/.test(page??""))||
    !atlasManifest[data.fighter]||!animationStates.includes(data.action)||!Array.isArray(data.frames)||!data.frames.length||
    data.frames.some(f=>!Number.isInteger(f.duration)||f.duration<1||f.duration>600||f.anchors?.foot?.length!==2||
      !f.anchors.foot.every(Number.isFinite)))throw new Error("工作檔格式無效");
  const imported=await Promise.all(pages.map(async page=>{
    const img=await bitmap(page);
    images.delete(page);
    return img;
  }));
  for(const {rect:r,page=0} of data.frames) {
    const img=imported[page];
    if(!img||!r||![r.x,r.y,r.w,r.h].every(Number.isInteger)||r.x<0||r.y<0||r.w<1||r.h<1||r.x+r.w>img.width||r.y+r.h>img.height)throw new Error("工作檔 atlas 區域無效");
  }
  ui.fighter.value=data.fighter;
  ui.action.value=data.action;
  ui.loop.checked=Boolean(data.loop);
  ui.nativeHeight.value=data.nativeHeight??620;
  await loadReference(false);
  project.rig=data.rig ? readRig(data.rig) : undefined;
  project.frames=data.frames.map(frame=>({...frame,image:imported[frame.page??0],width:frame.rect.w,height:frame.rect.h}));
  select(0);
}
function download(name,text){
  const url=URL.createObjectURL(new Blob([text],{type:"application/json"}));
  const link=document.createElement("a");
  link.href=url;link.download=name;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
ui.export.onclick=()=>{try{const data=serialize();download(`${data.fighter}-${data.action}.cem.json`,JSON.stringify(data));}catch(error){showError(error);}};
const savedKey=()=>"cem-animation:"+ui.fighter.value+":"+ui.action.value;
ui.snapshot.onclick=()=>{
  try{
    const key=savedKey(),versions=JSON.parse(localStorage.getItem(key)??"[]");
    versions.unshift(serialize());
    localStorage.setItem(key,JSON.stringify(versions.slice(0,3)));
    ui.status.textContent+=" · 已儲存版本";
  }catch(error){showError(error);}
};
ui.restore.onclick=async()=>{
  try{
    const versions=JSON.parse(localStorage.getItem(savedKey())??"[]");
    if(!versions.length)throw new Error("此角色和動作沒有本機版本");
    const index=Number(prompt(`選擇版本 1–${versions.length}（1 為最新）`,"1"))-1;
    if(versions[index])await openProject(versions[index]);
  }catch(error){showError(error);}
};
async function inspectFile(file,meta){
  const url=URL.createObjectURL(file);
  try{
    const img=await bitmap(url);
    if(meta?.frames){
      return Object.entries(meta.frames).map(([name,entry])=>inspect(img,entry.frame??entry,name)).filter(Boolean);
    }
    const cols=Math.max(1,Math.min(16,Number(ui.columns.value)||1));
    const rows=Math.max(1,Math.min(16,Number(ui.rows.value)||1));
    if(img.width%cols||img.height%rows)throw new Error("Sprite Sheet 尺寸無法被列數及欄數整除");
    const w=img.width/cols,h=img.height/rows;
    return Array.from({length:cols*rows},(_,i)=>inspect(img,{x:i%cols*w,y:Math.floor(i/cols)*h,w,h},
      file.name.replace(/\.[^.]+$/,"")+"_"+(i+1))).filter(Boolean);
  }finally{
    URL.revokeObjectURL(url);
    images.delete(url);
  }
}
ui.files.onchange=async()=>{
  if(busy)return;
  busy=true;stop();
  const files=[...ui.files.files].sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
  try{
    const metaFile=files.find(f=>f.name.endsWith(".json"));
    const meta=metaFile?JSON.parse(await metaFile.text()):null;
    if(meta?.schema===1)await openProject(meta);
    else if(meta?.bones){
      project.rig=readRig(meta);
      ui.rigOverlay.checked=true;
      redraw();
      ui.status.textContent="已讀取 CEM 骨骼時間軸與定位線。";
    }else{
      const pictures=files.filter(f=>f!==metaFile);
      if(!pictures.length)throw new Error("請同時選擇 Atlas 圖片與 JSON");
      const frames=(await Promise.all(pictures.map(file=>inspectFile(file,meta)))).flat();
      if(!frames.length)throw new Error("沒有可見畫格");
      const first=ui.append.checked?project.frames.length:0;
      project.frames=first?[...project.frames,...frames]:frames;
      select(first);
      ui.status.textContent=`已裁切及匯入 ${frames.length} 格`;
    }
  }catch(error){showError(error);}finally{ui.files.value="";busy=false;}
};
loadReference().catch(showError);
