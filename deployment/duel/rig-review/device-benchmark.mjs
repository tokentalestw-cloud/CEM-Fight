import {setupDuelSkins} from "./duel-skins.mjs";
import {reviewFighter} from "./actions.mjs";
import {pilotRigs} from "./pilot-rigs.mjs";

const $=id=>document.getElementById(id);
const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
const newCanvas=(w,h)=>Object.assign(document.createElement("canvas"),{width:w,height:h});
const roster=[
  ["xiang","adventure","energy"],["fu","fu-rescue","fu-unarmed"],
  ["sheng","sheng-alt","sheng-equipment"],["qi","qi-alt","qi-equipment"]
];
const coords=[{stature:()=>1},0,0,0,1,{e:0,f:0},1,1];
let exports=[], presets, photo;

function snapshots(image){
  const full=newCanvas(image.width,image.height);
  const scan=full.getContext("2d",{willReadFrequently:true});
  scan.drawImage(image,0,0);
  const {width:w,height:h}=full;
  const {data}=scan.getImageData(0,0,w,h);
  let left=w,top=h,right=0,bottom=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    if(!data[(y*w+x)*4+3])continue;
    left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x+1);bottom=Math.max(bottom,y+1);
  }
  if(right<=left||bottom<=top)throw new Error("Empty actor pose");
  // Preserve transparent texels alongside the silhouette for bilinear sampling.
  left=Math.max(0,left-2);top=Math.max(0,top-2);
  right=Math.min(w,right+2);bottom=Math.min(h,bottom+2);
  const tight=newCanvas(right-left,bottom-top);
  tight.getContext("2d").drawImage(full,left,top,tight.width,tight.height,0,0,tight.width,tight.height);
  return {full,tight,left,top};
}

async function prepare(){
  const camera={};
  const sync=await setupDuelSkins(camera);
  const fighters=roster.map(([id,skin,weapon],slot)=>({
    ...(pilotRigs[id]?.fighter("Idle",0)??reviewFighter("Idle",0)),slot,
    cosmetics:{skin,weapon,accessory:"default"}
  }));
  sync(fighters);
  const deadline=performance.now()+12000;
  while(!fighters.every(f=>camera.reviewSprite(f,...coords))){
    if(performance.now()>deadline)throw new Error("角色材質載入逾時");
    await frame();
  }
  photo=new Image();
  photo.src="/duel/art/nthu-lawn.jpg";
  await photo.decode();
  return fighters.map(f=>[["Idle",12],["Attack1",5],["Skill1",10]].map(([state,age])=>{
    const pose=(pilotRigs[f.id]?.fighter??reviewFighter)(state,age);
    const command=camera.reviewSprite({...f,...pose,slot:f.slot},...coords);
    return snapshots(command.image);
  }));
}

function scene(options){
  const front=$("front"),back=$("back");
  const width=Math.round(720*options.tier),height=width/2|0;
  for(const canvas of [front,back])Object.assign(canvas,{width,height});
  const ctx=front.getContext("2d"), bg=back.getContext("2d");
  const scale=width/720;
  const cover=Math.max(width/photo.width,height/photo.height);
  const stage=context=>context.drawImage(photo,(width-photo.width*cover)/2,(height-photo.height*cover)/2,photo.width*cover,photo.height*cover);
  if(options.background==="layered")stage(bg);
  return (tick,measure)=>{
    const counters={drawImage:0,sourcePixels:0,destinationPixels:0,alphaBlits:0,scaledBlits:0,
      actors:0,backgroundMs:0,actorsMs:0,vfxMs:0,hudMs:0};
    const mark=(key,step)=>{
      const before=measure?performance.now():0;
      step();
      if(measure)counters[key]=performance.now()-before;
    };
    const blit=(image,x,y,w,h,alpha=1)=>{
      ctx.globalAlpha=alpha;
      ctx.drawImage(image,x,y,w,h);
      counters.drawImage++;
      counters.sourcePixels+=image.width*image.height;
      counters.destinationPixels+=Math.abs(w*h);
      if(alpha<1)counters.alphaBlits++;
      if(w!==image.width||h!==image.height)counters.scaledBlits++;
    };
    ctx.globalAlpha=1;
    ctx.clearRect(0,0,width,height);
    mark("backgroundMs",()=>{
      if(options.background==="inline")
        blit(photo,(width-photo.width*cover)/2,(height-photo.height*cover)/2,photo.width*cover,photo.height*cover);
    });
    mark("actorsMs",()=>{
      if(options.buffer==="off")return;
      for(let i=0;i<options.count;i++){
        const pose=presets[i][Math.floor(tick/24+i)%3];
        const tight=options.buffer==="tight",source=pose[options.buffer];
        const s=.28*scale;
        const left=(20+i*151+Math.sin(tick/25+i)*20)*scale;
        const top=(120+i%2*30)*scale;
        blit(source,left+(tight?pose.left*s:0),top+(tight?pose.top*s:0),source.width*s,source.height*s,i%2?0.92:1);
        counters.actors++;
      }
    });
    mark("vfxMs",()=>{
      if(!options.effects)return;
      ctx.globalAlpha=.55;
      ctx.strokeStyle="#89dfff";
      for(let i=0;i<8;i++){
        ctx.beginPath();ctx.ellipse((70+i*75)*scale,250*scale,
          (8+(tick+i*9)%42)*scale,6*scale,0,0,Math.PI*2);ctx.stroke();
      }
    });
    mark("hudMs",()=>{
      if(!options.hud)return;
      ctx.globalAlpha=.82;ctx.fillStyle="#132c46";ctx.fillRect(12*scale,12*scale,196*scale,28*scale);
      ctx.globalAlpha=1;ctx.fillStyle="#e3f6ff";ctx.font=14*scale+"px system-ui";
      ctx.fillText("CEM LAB · Rig submission",20*scale,31*scale);
    });
    return counters;
  };
}

async function sample(draw){
  const durations=[], totals={};
  const start=await frame();
  let previous=start,baseTick=-1,updates=0;
  while(previous-start<6000){
    const now=await frame();
    if(document.hidden)throw new Error("量測中斷，頁面已離開前景");
    const tick=Math.floor((now-start)*.06);
    if(tick!==baseTick){updates++;baseTick=tick;}
    const counters=draw(tick,true);
    for(const [key,value] of Object.entries(counters))totals[key]=(totals[key]??0)+value;
    durations.push(now-previous);previous=now;
  }
  const sorted=durations.slice().sort((a,b)=>a-b);
  const p=q=>sorted[Math.ceil(sorted.length*q)-1];
  return {frames:durations.length,poseUpdates:updates,ms:previous-start,
    fps:durations.length*1000/(previous-start),p95:p(.95),p99:p(.99),over33:durations.filter(ms=>ms>33.34).length,
    totals,heapBytes:performance.memory?.usedJSHeapSize??null};
}
$("compare").onclick=()=>{
  const options={count:4,tier:Number($("tier").value),background:"off",effects:false,hud:false};
  const canvas=$("front");
  const pixels=buffer=>{
    scene({...options,buffer})(72,false);
    return canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height).data;
  };
  const full=pixels("full"),tight=pixels("tight");
  let difference=0;
  for(let i=0;i<full.length;i++)difference+=Math.abs(full[i]-tight[i]);
  const mean=difference/full.length;
  $("comparison").dataset.mean=String(mean);
  $("comparison").textContent="同姿勢畫面平均通道差 "+mean.toFixed(4)+"／255";
};
$("run").onclick=async()=>{
  $("status").textContent="暖機中";
  $("run").disabled=true;
  $("compare").disabled=true;
  try{
    const options={count:Number($("actor-count").value),tier:Number($("tier").value),
      background:$("background").value,buffer:$("buffer").value,effects:$("effects").checked,hud:$("hud").checked};
    const draw=scene(options);
    const start=await frame();
    for(let now=start;now-start<1500;now=await frame())draw(Math.floor((now-start)*.06),false);
    const rounds=[];
    for(let i=1;i<=3;i++){
      $("status").textContent="量測 "+i+"／3";
      rounds.push(await sample(draw));
    }
    exports.push({time:new Date().toISOString(),renderer:"Canvas 2D",options,rounds,warmupMs:1500,
      viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,canvas:[$("front").width,$("front").height],
      browser:navigator.userAgent,logicalCPUs:navigator.hardwareConcurrency,hostLoad:"unavailable in browser"});
    $("report").textContent=JSON.stringify(exports.at(-1),null,2);
    $("export").disabled=false;
    $("status").textContent="量測完成";
  }catch(error){$("status").textContent=error.message;}
  finally{$("run").disabled=false;$("compare").disabled=false;}
};
$("export").onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(exports,null,2)],{type:"application/json"}));
  const link=document.createElement("a");link.href=url;link.download="cem-device-benchmark.json";link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$("run").disabled=true;
$("compare").disabled=true;
try{presets=await prepare();$("status").textContent="可開始量測";$("run").disabled=false;$("compare").disabled=false;}
catch(error){$("status").textContent=error.message;}
