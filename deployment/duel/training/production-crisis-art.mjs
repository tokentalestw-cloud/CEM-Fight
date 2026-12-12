import {crisisPatterns} from "./production-crisis.mjs";
const tau=Math.PI*2;
let supervisors;
function supervisorTexture(){if(!supervisors&&typeof Image!=="undefined"){supervisors=new Image();supervisors.src="/duel/art/chapter2/boss/production-supervisors.webp";}return supervisors;}
const palette={wafer:"#bde8ff",mo:"#ffb75b",stand:"#f9d07b",meeting:"#ff8e91"};
function text(ctx,s,x,y,size=15,color="#fff",align="center"){
 ctx.font="800 "+size+"px system-ui,sans-serif";ctx.textAlign=align;ctx.fillStyle=color;ctx.fillText(s,x,y);
}
function plate(ctx,x,y,w,h,edge){
 ctx.fillStyle="#0e1724ed";ctx.strokeStyle=edge;ctx.lineWidth=1.2;
 ctx.beginPath();ctx.roundRect(x,y,w,h,5);ctx.fill();ctx.stroke();
}
function wafer(ctx,x,y,r,angle){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);
 ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.clip();
 const g=ctx.createLinearGradient(-r,-r,r,r);
 for(const [a,c] of [[0,"#4b6387"],[.22,"#a5bedb"],[.46,"#b4a5da"],[.62,"#83c4c8"],[.83,"#c8b9a6"],[1,"#475978"]])g.addColorStop(a,c);
 ctx.fillStyle=g;ctx.fillRect(-r,-r,r*2,r*2);
 ctx.strokeStyle="#24384c88";ctx.lineWidth=.7;
 for(let i=-r;i<=r;i+=r/5){ctx.beginPath();ctx.moveTo(i,-r);ctx.lineTo(i,r);ctx.stroke();ctx.beginPath();ctx.moveTo(-r,i);ctx.lineTo(r,i);ctx.stroke();}
 ctx.strokeStyle="#e6f3ff";ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,r-1,0,tau);ctx.stroke();
 ctx.restore();
}
function alarm(ctx,x,y,t,active){
 ctx.save();ctx.translate(x,y);
 ctx.fillStyle="#202b36";ctx.fillRect(-23,-65,46,58);
 ctx.strokeStyle="#74899f";ctx.strokeRect(-23,-65,46,58);
 ctx.fillStyle="#0b1824";ctx.fillRect(-17,-59,34,20);
 text(ctx,"MO",0,-44,14,"#ffb75b");
 ctx.fillStyle="#495867";ctx.fillRect(-8,-82,16,17);
 for(let i=0;i<3;i++){
  ctx.fillStyle=["#d74645","#e7ad48","#507c6e"][i];ctx.globalAlpha=active?.85+.15*Math.sin(t*.2+i):.85;ctx.fillRect(-9,-82+i*6,18,5);
 }
 ctx.restore();
}
export function drawCrisisFloor(ctx,game){
 const s=game.productionCrisis,a=s?.active??s?.visual;if(!a)return;
 const active=!s.active,p=crisisPatterns[a.kind],color=palette[a.kind],t=game.tick;
 ctx.save();
 for(const z of a.zones){
  const progress=active?1:Math.max(0,Math.min(1,(t-a.start)/(a.at-a.start)));
  ctx.globalAlpha=active?.6*Math.max(0,(a.until-t)/42):.75;
  ctx.fillStyle=active?color:"#381d27";ctx.strokeStyle=color;ctx.lineWidth=2;
  ctx.beginPath();ctx.ellipse(z.x,z.y,z.rx,z.ry,0,0,tau);ctx.fill();ctx.stroke();
  ctx.globalAlpha=.85;ctx.setLineDash([7,5]);ctx.beginPath();ctx.ellipse(z.x,z.y,z.rx-5,z.ry-4,0,0,tau);ctx.stroke();ctx.setLineDash([]);
  if(!active){ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(z.x,z.y,z.rx,z.ry,0,-Math.PI/2,-Math.PI/2+tau*progress);ctx.stroke();}
  if(a.kind==="wafer"){ctx.globalAlpha=active?.95:.65;wafer(ctx,z.x,z.y-18-(active?18:progress*36),29,t*.045);}
  if(a.kind==="mo"){alarm(ctx,z.x-z.rx*.66,z.y-6,t,active);alarm(ctx,z.x+z.rx*.66,z.y-6,t,active);}
  if(a.kind==="stand"||a.kind==="meeting"){
    ctx.globalAlpha=.95;ctx.strokeStyle=color;ctx.lineWidth=2;ctx.strokeRect(z.x-23,z.y-11,46,22);
    ctx.beginPath();ctx.moveTo(z.x-10,z.y-8);ctx.lineTo(z.x-10,z.y+8);ctx.moveTo(z.x+10,z.y-8);ctx.lineTo(z.x+10,z.y+8);ctx.stroke();
  }
  text(ctx,active?"異常發生":a.kind==="wafer"?"WAFER":a.kind==="mo"?"MO ALARM":"離開警戒區",z.x,z.y+z.ry+15,12,color);
 }
 ctx.restore();
}
// Fictional executives, not likenesses of actual employees.
function executive(ctx,x,y,scale,flip,t,index){
 ctx.save();ctx.translate(x,y);ctx.scale(scale*flip,scale);
 const skin=["#cfa58c","#bc8d76","#d9b298"][index%3],suit=["#263c50","#3a3448","#283a40"][index%3];
 ctx.fillStyle="#080d16a0";ctx.beginPath();ctx.ellipse(0,0,35,9,0,0,tau);ctx.fill();
 ctx.fillStyle=suit;ctx.strokeStyle="#9b9ca5";ctx.lineWidth=1.3;
 ctx.beginPath();ctx.moveTo(-31,-2);ctx.lineTo(-29,-62);ctx.quadraticCurveTo(-26,-79,-13,-80);ctx.lineTo(14,-80);ctx.quadraticCurveTo(32,-77,34,-56);ctx.lineTo(28,-2);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.fillStyle="#e7e4d9";ctx.beginPath();ctx.moveTo(-12,-78);ctx.lineTo(12,-78);ctx.lineTo(0,-29);ctx.closePath();ctx.fill();
 ctx.fillStyle="#b7494e";ctx.beginPath();ctx.moveTo(0,-75);ctx.lineTo(6,-67);ctx.lineTo(3,-36);ctx.lineTo(-4,-36);ctx.lineTo(-6,-67);ctx.closePath();ctx.fill();
 ctx.fillStyle=skin;ctx.beginPath();ctx.ellipse(0,-95,19,25,0,0,tau);ctx.fill();
 ctx.fillStyle="#252b33";ctx.beginPath();ctx.moveTo(-20,-98);ctx.quadraticCurveTo(-23,-126,0,-124);ctx.quadraticCurveTo(24,-122,19,-99);ctx.lineTo(10,-108);ctx.lineTo(-8,-111);ctx.closePath();ctx.fill();
 ctx.strokeStyle="#412b2e";ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(-14,-101);ctx.lineTo(-3,-96);ctx.moveTo(14,-101);ctx.lineTo(3,-96);ctx.stroke();
 ctx.fillStyle="#6c3438";ctx.beginPath();ctx.ellipse(0,-86,6,5+2*Math.sin(t*.5+index),0,0,tau);ctx.fill();
 // Animated pointed finger / raised hand, clearly outside the player's body.
 ctx.strokeStyle=suit;ctx.lineWidth=13;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(25,-60);ctx.lineTo(40,-42);ctx.lineTo(64,-65+4*Math.sin(t*.25));ctx.stroke();
 ctx.strokeStyle=skin;ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(61,-65+4*Math.sin(t*.25));ctx.lineTo(72,-70+4*Math.sin(t*.25));ctx.stroke();
 ctx.restore();
}
const reprimands=["良率為什麼又掉了？！","MO 怎麼還沒解除？！","這批 Wafer 誰負責？！","不要解釋，給我改善對策！","今天的產出呢？！"];
export function drawCrisisMeeting(ctx,game){
 const s=game.productionCrisis,f=game.players[0];
 if(!s||!f||f.hp<=0||f.productionLockKind!=="meeting"||s.meetingUntil<=game.tick)return;
 ctx.save();
 const t=game.tick, x=f.x,y=f.y, positions=[[-112,-10,1],[112,-10,-1],[-66,33,1],[66,33,-1]];
 for(const [i,[dx,dy,flip]] of positions.entries()){
   const art=supervisorTexture(),px=x+dx,py=y+dy;
   if(art?.complete&&art.naturalWidth){
     const size=90,sy=py-119;
     ctx.save();ctx.fillStyle="#151c2bea";ctx.strokeStyle=i===1?"#ffae88":"#bb747b";ctx.lineWidth=2;
     ctx.beginPath();ctx.roundRect(px-size/2,sy,size,size+20,5);ctx.fill();ctx.stroke();
     ctx.drawImage(art,i*144,0,144,144,px-size/2+3,sy+3,size-6,size-6);
     text(ctx,i===1?"大老闆":"主管 "+(i+1),px,sy+size+11,11,"#ffddd0");
     ctx.restore();
   }else executive(ctx,px,py,.86,flip,t,i);
 }
 ctx.restore();
}
export function drawCrisisNotice(ctx,game,w,h){
 const s=game.productionCrisis,f=game.players[0];if(!s||!f||f.hp<=0||game.result!==null)return;
 const locked=f.productionLockKind&&f.immobilizedUntil>game.tick;
 const a=s.active??s.visual;
 if(!a&&!locked)return;
 const kind=locked?f.productionLockKind:a.kind,color=palette[kind],p=crisisPatterns[kind];
 ctx.save();ctx.scale(w/960,w/960);
 const y=Math.min(156,h*960/w*.39);
 if(locked&&kind==="meeting"){
  ctx.fillStyle="#06101b33";ctx.fillRect(0,0,960,h*960/w);
  const i=Math.floor((game.tick-(s.meetingUntil-p.lock))/34);
  plate(ctx,278,y,404,50,color);
  text(ctx,"生產會議 · 大老闆緊急檢討",480,y+17,13,color);
  text(ctx,reprimands[Math.max(0,i)%reprimands.length],480,y+39,18,"#fff2e9");
 }else{
  plate(ctx,315,y,330,43,color);
  text(ctx,p.name,480,y+17,15,color);
  const message=locked?"罰站中 · "+(Math.ceil((f.immobilizedUntil-game.tick)/6)/10).toFixed(1)+" 秒":s.active?"離開警戒區！ "+Math.max(0,(a.at-game.tick)/60).toFixed(1)+"s":"異常衝擊";
  text(ctx,message,480,y+34,12,"#f1e9dd");
 }
 ctx.restore();
}
