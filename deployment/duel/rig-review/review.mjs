import {choosePose, resolveMoveStage} from "../training/clips.mjs";
import {atlasManifest} from "../training/atlas-manifest.mjs";
import {drawRig,move,poseIndex,seamRegions} from "./rig.mjs";

const $=id=>document.getElementById(id);
const image=src=>{
  const result=new Image();
  result.src=src;
  return result.decode().then(()=>result);
};
const atlas=atlasManifest.xiang;
const [sprite,source]=await Promise.all([
  image("/duel/art/"+atlas.image),
  image("/duel/art/xiang_action.png"),
]);
const timeline=$("tick");
timeline.max=move.end-1;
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
function redraw() {
  const age=Math.min(move.end-1,Math.floor(cursor));
  const state={id:"xiang",state:"Attack1",move,age,legacyAnimation:true};
  const frame=atlas.frames[choosePose(state).pose];
  const i=poseIndex(age);
  stage(legacy);stage(hybrid);
  const displayScale=1.65;
  const h=frame.worldH*displayScale,w=frame.w/frame.h*h;
  const action=atlas.frames.action_main;
  const cutoutScale=action.worldH*displayScale/source.height;
  legacy.drawImage(sprite,frame.x,frame.y,frame.w,frame.h,233-w*frame.pivot[0],309-h*frame.pivot[1],w,h);
  hybrid.save();
  hybrid.translate(233-source.width*action.pivot[0]*cutoutScale,309-source.height*cutoutScale);
  hybrid.scale(cutoutScale,cutoutScale);
  const p=drawRig(hybrid,source,i,{repaired:$("repair").checked});
  if($("seams").checked){
    hybrid.lineWidth=2;
    hybrid.strokeStyle="#ffba73";
    for(const {id,center,radii,angle} of seamRegions(p)){
      hybrid.beginPath();hybrid.ellipse(...center,...radii,angle,0,Math.PI*2);hybrid.stroke();
      hybrid.fillStyle="#ffe4bd";hybrid.font="17px system-ui";
      hybrid.fillText(id,center[0]+radii[0]+3,center[1]+6);
    }
  }
  if($("overlay").checked){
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
  $("status").textContent=`第 ${i+1}／10 個姿勢 · Tick ${age} · ${phases[phase]}`;
  $("status").dataset.pose=String(i);
  $("status").dataset.phase=phase;
}
function stop(){playing=false;$("play").textContent="播放";}
function seek(next){stop();cursor=Number(next);redraw();}
function step(direction){
  const target=poseIndex(cursor)+direction;
  if(target<0||target>=10)return;
  const tick=Array.from({length:move.end},(_,age)=>age).find(age=>poseIndex(age)===target);
  seek(tick);
}
$("play").onclick=()=>{if(playing)stop();else{playing=true;previous=undefined;$("play").textContent="暫停";}};
$("prev").onclick=()=>step(-1);
$("next").onclick=()=>step(1);
for(const id of ["overlay","repair","seams"])$(id).onchange=redraw;
timeline.oninput=()=>seek(timeline.value);
function animate(now) {
  if(playing){
    if(previous!==undefined)cursor=(cursor+Math.min(50,now-previous)*.06*Number($("speed").value))%move.end;
    previous=now;redraw();
  }
  requestAnimationFrame(animate);
}
redraw();
requestAnimationFrame(animate);
