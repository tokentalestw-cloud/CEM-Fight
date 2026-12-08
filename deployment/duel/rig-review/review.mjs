import {choosePose, resolveMoveStage} from "../training/clips.mjs";
import {atlasManifest} from "../training/atlas-manifest.mjs";
import {drawRig,poseIndex,seamRegions,samplePose} from "./rig.mjs";

import {actions as xiangActions,reviewFighter as xiangFighter} from "./actions.mjs";
import {pilotRigs} from "./pilot-rigs.mjs";
import {motionTarget} from "./locomotion.mjs";
import {SkinManager,connectSkinControls} from "./skins.mjs";
import {setupSkinEditor} from "./skin-editor.mjs";
import {cleanReference} from "./sandbox.mjs";

const $=id=>document.getElementById(id);
const image=src=>{
  const result=new Image();
  result.src=src;
  return result.decode().then(()=>result);
};
const requested=new URLSearchParams(location.search).get("fighter");
const character=Object.hasOwn(pilotRigs,requested)?requested:"xiang";
const pilot=pilotRigs[character];
const actions=pilot?.actions??xiangActions;
const reviewFighter=pilot?.fighter??xiangFighter;
const targetFor=(fighter,scale)=>pilot?pilot.target(fighter):motionTarget(fighter,scale);
const atlas=atlasManifest[character];
const arena=new URL("/training/",location.origin);
arena.searchParams.set(({xiang:"r03",fu:"r01",sheng:"r02",qi:"r04",xuan:"r05",chi:"r06",min:"r07",wei:"r08",yun:"r09"})[character]+"rig","1");
$("sandbox-link").href=arena;
arena.searchParams.set("rigMode","baked");
$("baked-sandbox-link").href=arena;
const nav=document.querySelector("nav");
for(const [id,entry] of Object.entries(pilotRigs)){
  if(!entry.title)continue;
  const link=document.createElement("a");link.href="?fighter="+id;link.textContent=entry.title;nav.append(link);
}
const titles={fu:"R01 福哥",sheng:"R02 阿盛",qi:"R04 阿棋"};
if(pilot){
  const title=pilot.title??titles[character];
  document.title="CEM Fight · "+title+" 換裝原型";
  document.querySelector("h1").textContent=title+"｜換裝與動作比較";
}
const [sprite,reference]=await Promise.all([
  image("/duel/art/"+atlas.image),
  image("/duel/art/"+character+"_action.png"),
]);
const source=cleanReference(reference);
const wardrobe=new SkinManager({approved:source,character});
const timeline=$("tick");
const actionSelect=$("action");
for(const [state,clip] of Object.entries(actions))actionSelect.add(new Option(clip.name,state));
const current=()=>actions[actionSelect.value];
timeline.max=current().ticks-1;
let cursor=0, playing=false, previous;
const phases={startup:"前搖",active:"有效",recovery:"後搖"};

function stage(ctx) {
  ctx.clearRect(0,0,600,365);
  const glow=ctx.createLinearGradient(0,0,0,365);
  glow.addColorStop(0,"#1c2e42");glow.addColorStop(1,"#111b26");
  ctx.fillStyle=glow;ctx.fillRect(0,0,600,365);
  ctx.strokeStyle="#5d8196";ctx.beginPath();ctx.moveTo(32,309);ctx.lineTo(568,309);ctx.stroke();
}
const legacy=$("legacy").getContext("2d"),hybrid=$("hybrid").getContext("2d");
function marker(ctx,point,name,color) {
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(...point,5,0,2*Math.PI);ctx.fill();
  ctx.font="16px system-ui";
  ctx.fillText(name,point[0]+8,point[1]-7);
}
let imported=null;
function redraw() {
  const clip=current();
  const age=Math.min(clip.ticks-1,Math.floor(cursor));
  const state=reviewFighter(actionSelect.value,age);
  const frame=atlas.frames[choosePose(state).pose]??atlas.frames.idle_0;
  const i=!pilot&&state.state==="Attack1"?poseIndex(age):age;
  stage(legacy);stage(hybrid);
  const displayScale=1.65;
  const h=frame.worldH*displayScale,w=frame.w/frame.h*h;
  const action=atlas.frames.action_main;
  const cutoutScale=action.worldH*displayScale/source.height;
  const drawLegacy=ctx=>ctx.drawImage(sprite,frame.x,frame.y,frame.w,frame.h,233-w*frame.pivot[0],309-h*frame.pivot[1],w,h);
  drawLegacy(legacy);
  if(!$("show-hybrid").checked)drawLegacy(hybrid);
  hybrid.save();
  hybrid.translate(233-(pilot?.pivot??source.width*action.pivot[0])*cutoutScale,309-source.height*cutoutScale);
  hybrid.scale(cutoutScale,cutoutScale);
  const target=targetFor(state,.25);
  const p=samplePose(0,target);
  if(target.roll){
    const anchor=(pilot?.pivot??source.width*action.pivot[0]);
    hybrid.translate(anchor,source.height);
    hybrid.rotate(target.roll*Math.PI/180);
    hybrid.translate(-anchor,-source.height);
  }
  if($("show-hybrid").checked&&!(imported??wardrobe).draw(hybrid,p,{repaired:$("repair").checked})){
    drawRig(hybrid,source,0,{repaired:$("repair").checked,pose:p});
  }
  if($("show-hybrid").checked&&!pilot&&$("seams").checked){
    hybrid.lineWidth=2;
    hybrid.strokeStyle="#ffba73";
    for(const {id,center,radii,angle} of seamRegions(p)){
      hybrid.beginPath();hybrid.ellipse(...center,...radii,angle,0,Math.PI*2);hybrid.stroke();
      hybrid.fillStyle="#ffe4bd";hybrid.font="17px system-ui";
      hybrid.fillText(id,center[0]+radii[0]+3,center[1]+6);
    }
  }
  if($("show-hybrid").checked&&$("overlay").checked){
    hybrid.strokeStyle="#89ead5";hybrid.lineWidth=2;
    for(const chain of [[p.front.hip,p.front.knee,p.front.ankle],[p.back.hip,p.back.knee,p.back.ankle],[p.shoulder,p.elbow,p.grip,p.tip]]){
      hybrid.beginPath();hybrid.moveTo(...chain[0]);
      for(const joint of chain.slice(1))hybrid.lineTo(...joint);
      hybrid.stroke();
    }
    marker(hybrid,p.grip,"grip","#fff8b9");
    marker(hybrid,p.tip,"tip","#8aeaff");
    marker(hybrid,p.contact,"contact","#ff9690");
    marker(hybrid,p.front.ankle,"lead foot","#99eab4");
    marker(hybrid,p.back.ankle,"rear foot","#99eab4");
  }
  hybrid.restore();
  timeline.value=age;
  const phase=resolveMoveStage(state).stage;
  $("status").textContent=!pilot&&state.state==="Attack1" ? `第 ${i+1}／10 個姿勢 · Tick ${age} · ${phases[phase]}`
    : `${clip.name} · Tick ${age}／${clip.ticks-1} · ${phases[phase]??"姿勢預覽"}`;
  $("status").dataset.pose=String(i);
  $("status").dataset.phase=phase;
}
function stop(){playing=false;$("play").textContent="播放";}
function seek(next){stop();cursor=Number(next);redraw();}
function step(direction){
  if(pilot||actionSelect.value!=="Attack1"){
    seek(Math.min(current().ticks-1,Math.max(0,Math.floor(cursor)+direction)));
    return;
  }
  const target=poseIndex(cursor)+direction;
  if(target<0||target>=10)return;
  const tick=Array.from({length:current().ticks},(_,age)=>age).find(age=>poseIndex(age)===target);
  seek(tick);
}
$("play").onclick=()=>{if(playing)stop();else{playing=true;previous=undefined;$("play").textContent="暫停";}};
$("prev").onclick=()=>step(-1);
$("next").onclick=()=>step(1);
for(const id of ["overlay","repair","seams","show-hybrid"])$(id).onchange=redraw;
actionSelect.onchange=()=>{timeline.max=current().ticks-1;seek(0);};
timeline.oninput=()=>seek(timeline.value);
function animate(now) {
  if(playing){
    if(previous!==undefined)cursor=(cursor+Math.min(50,now-previous)*.06*Number($("speed").value))%current().ticks;
    previous=now;redraw();
  }
  requestAnimationFrame(animate);
}
await connectSkinControls(wardrobe,{
  skin:$("skin"),weapon:$("weapon"),accessory:$("accessory"),status:$("skin-status")
},()=>{imported=null;redraw();}).catch(()=>{$("skin-status").textContent="換裝載入失敗，使用原版";});
setupSkinEditor({source,actions,character,drawPreview(ctx,state,age,manager){
  const fighter=reviewFighter(state,age);
  const target=targetFor(fighter,.25);
  const anchor=pilot?.pivot??source.width*atlas.frames.action_main.pivot[0];
  ctx.save();
  ctx.translate(99,92);
  const scale=.17;
  ctx.scale(scale,scale);
  ctx.rotate((target.roll??0)*Math.PI/180);
  ctx.translate(-anchor,-source.height);
  manager.draw(ctx,samplePose(0,target));
  ctx.restore();
},onPreview(manager){imported=manager;redraw();}});
redraw();
requestAnimationFrame(animate);
