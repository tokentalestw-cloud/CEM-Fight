import {drawHazardFootprint} from "./hazard-footprint.mjs";
import {FAB_ATTACKS,MEETING_LINES} from "./fab-boss.mjs";
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const TAU=Math.PI*2;
const executiveArt=typeof Image==="undefined"?null:new Image();
if(executiveArt){executiveArt.src="/duel/art/chapter2/boss/fab-supervisors.webp";executiveArt.decode?.().catch(()=>{});}
function txt(ctx,s,x,y,size,color,align="center",max=300){
 ctx.font="800 "+size+"px system-ui,sans-serif";ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(s,x,y,max);
}
function ellipse(ctx,x,y,rx,ry,fill,stroke){
 ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}
}
const waferCache=new Map();
function waferTexture(index){
 if(waferCache.has(index))return waferCache.get(index);
 if(typeof document==="undefined")return null;
 const c=document.createElement("canvas");c.width=c.height=180;const p=c.getContext("2d");
 const g=p.createLinearGradient(15,10,164,170);["#d6e6ed","#7fb7d1","#a7cbb1","#e8b6a1","#716cba","#e1e9d5"].forEach((v,i)=>g.addColorStop(i/5,v));
 p.save();p.beginPath();p.arc(90,90,82,0,TAU);p.clip();p.fillStyle=g;p.fillRect(0,0,180,180);
 for(let y=12;y<180;y+=12)for(let x=12;x<180;x+=12){
  p.fillStyle=(x+y)%24===0?"#21375135":"#fff6c42b";p.fillRect(x+1,y+1,10,10);p.strokeStyle="#14223a55";p.strokeRect(x,y,12,12);
 }
 p.restore();p.lineWidth=3;p.strokeStyle="#e5f6ff";p.beginPath();p.arc(90,90,81,0,TAU);p.stroke();
 p.strokeStyle="#253f55";p.lineWidth=2;p.beginPath();p.arc(90,90,74,0,TAU);p.stroke();p.fillStyle="#1d2e3d";p.beginPath();p.moveTo(83,173);p.lineTo(97,173);p.lineTo(90,165);p.fill();
 waferCache.set(index,c);return c;
}
function wafer(ctx,z,t,a){
 const age=t-a.start,warning=a.hitAt-a.start,remaining=a.hitAt-t,progress=clamp(age/warning);
 drawHazardFootprint(ctx,z,progress,"wafer",t);
 if(remaining>0){
   const height=140*(1-progress)+22;
   ctx.save();ctx.translate(z.x,z.y-height);ctx.rotate(age*.06);
   const art=waferTexture(0);
   if(art)ctx.drawImage(art,-39,-39,78,78);
   else ellipse(ctx,0,0,39,39,"#a2b4d0","#def6ff");
   ctx.restore();
   txt(ctx,"WAFER "+Math.ceil(remaining/6)/10+"s",z.x,z.y+4,11,"#fff2cd");
 }else{
   const fade=clamp((a.end-t)/35);
   ctx.save();ctx.globalAlpha=fade;const art=waferTexture(0);
   ctx.translate(z.x,z.y-5);ctx.scale(1,.38);ctx.rotate(age*.08);
   if(art)ctx.drawImage(art,-58,-58,116,116);
   ctx.restore();
 }
}
function alarm(ctx,z,t,a,meeting){
 const stand=a.kind==="stand";
 const remaining=a.hitAt-t,progress=clamp((t-a.start)/(a.hitAt-a.start));
 drawHazardFootprint(ctx,z,progress,meeting?"meeting":stand?"stand":"mo",t);
 txt(ctx,meeting?"緊急召集":stand?"強制罰站":"⚠ MO ALARM",z.x,z.y-5,15,meeting?"#fff2d0":"#ffead2");
 txt(ctx,remaining>0?"離開警戒區 "+(Math.ceil(remaining/6)/10).toFixed(1)+"s":meeting?"會議召集":stand?"原地罰站":"機台異常",z.x,z.y+12,12,"#ffffff");
}
export function drawFabFloor(ctx,game){
 const f=game.fabEncounter;if(!f||game.result!==null)return;
 const a=f.attack,t=game.tick,hero=game.players[0];ctx.save();
 if(a)for(const z of a.zones)if(a.kind==="wafer")wafer(ctx,z,t,a);else alarm(ctx,z,t,a,a.kind==="meeting");
 if(["mo","stand"].includes(hero?.fabLockKind)&&hero.fabLockUntil>t){
   const x=hero.x,y=hero.y;ctx.lineWidth=2;
   drawHazardFootprint(ctx,{x,y,rx:43,ry:19},1,hero.fabLockKind,t,true);
   ctx.strokeStyle="#ed655a9c";ctx.fillStyle="#fa594b19";ctx.fillRect(x-40,y-100,80,100);
   for(let dx=-36;dx<=36;dx+=12){ctx.beginPath();ctx.moveTo(x+dx,y-100);ctx.lineTo(x+dx,y);ctx.stroke();}
   ellipse(ctx,x,y-100,43,19,null,"#ff93849c");
   txt(ctx,hero.fabLockKind==="stand"?"罰站中":"MO · HOLD",x,y-115,12,"#ffe0c4");
 }
 ctx.restore();
}
function frame(ctx,x,y,w,h,edge){
 ctx.beginPath();ctx.moveTo(x+8,y);ctx.lineTo(x+w-12,y);ctx.lineTo(x+w,y+12);ctx.lineTo(x+w,y+h-8);ctx.lineTo(x+w-8,y+h);ctx.lineTo(x,y+h);ctx.lineTo(x,y+8);ctx.closePath();
 ctx.fillStyle="#101b2ded";ctx.fill();ctx.strokeStyle=edge;ctx.lineWidth=1.4;ctx.stroke();
 ctx.fillStyle=edge;ctx.fillRect(x+8,y+3,Math.min(45,w*.25),2);
}
// Stylized supervisor hologram silhouettes and large animated dialogue, not real people.
function supervisor(ctx,x,y,flip,idx,t){
 ctx.save();ctx.translate(x,y);ctx.scale(flip,1);
 const suits=["#28354c","#3c2c39","#39414f","#303e43"],skin=["#d6a185","#c58c71","#e1ad92","#d3a085"];
 const move=Math.sin(t*.18+idx)*2;
 ctx.translate(0,move);
 ctx.beginPath();ctx.moveTo(-31,73);ctx.lineTo(-35,24);ctx.quadraticCurveTo(-30,7,-12,4);ctx.lineTo(13,4);ctx.quadraticCurveTo(33,8,36,23);ctx.lineTo(32,73);ctx.closePath();
 const g=ctx.createLinearGradient(-25,0,30,70);g.addColorStop(0,suits[idx]);g.addColorStop(1,"#0c1725");ctx.fillStyle=g;ctx.fill();ctx.strokeStyle="#8ea0b2";ctx.lineWidth=1;ctx.stroke();
 ctx.fillStyle="#e3e5e8";ctx.beginPath();ctx.moveTo(-11,6);ctx.lineTo(0,28);ctx.lineTo(12,6);ctx.closePath();ctx.fill();
 ctx.fillStyle="#bd6160";ctx.beginPath();ctx.moveTo(-3,16);ctx.lineTo(3,16);ctx.lineTo(5,42);ctx.lineTo(0,48);ctx.lineTo(-5,42);ctx.closePath();ctx.fill();
 ctx.fillStyle="#151d2b";ctx.beginPath();ctx.moveTo(-22,9);ctx.lineTo(-12,6);ctx.lineTo(0,41);ctx.lineTo(-20,22);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(22,9);ctx.lineTo(12,6);ctx.lineTo(0,41);ctx.lineTo(20,22);ctx.closePath();ctx.fill();
 ctx.fillStyle=skin[idx];ctx.fillRect(-8,-3,16,12);ellipse(ctx,0,-16,17,22,skin[idx],"#4b342f");
 ctx.fillStyle=idx===1?"#6b6061":"#252b36";ctx.beginPath();ctx.moveTo(-17,-18);ctx.quadraticCurveTo(-21,-39,1,-40);ctx.quadraticCurveTo(22,-39,16,-20);ctx.lineTo(8,-30);ctx.lineTo(-12,-25);ctx.closePath();ctx.fill();
 ctx.strokeStyle="#432f30";ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(-12,-20);ctx.lineTo(-3,-15);ctx.moveTo(12,-20);ctx.lineTo(3,-15);ctx.stroke();
 ellipse(ctx,-7,-13,2.4,2.3,"#18202b",null);ellipse(ctx,7,-13,2.4,2.3,"#18202b",null);
 ellipse(ctx,0,-3,7,3+Math.abs(Math.sin(t*.33+idx))*3,"#52292d",null);
 ctx.fillStyle="#f4ddd2";ctx.fillRect(-4,-7,8,2);
 if(idx===0||idx===2){ctx.strokeStyle="#b1c0cb";ctx.lineWidth=1.3;ctx.strokeRect(-13,-18,11,10);ctx.strokeRect(2,-18,11,10);ctx.beginPath();ctx.moveTo(-2,-14);ctx.lineTo(2,-14);ctx.stroke();}
 // Pointing arm.
 ctx.strokeStyle=suits[idx];ctx.lineWidth=14;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(23,17);ctx.lineTo(42,23);ctx.lineTo(54,5);ctx.stroke();
 ctx.strokeStyle=skin[idx];ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(53,5);ctx.lineTo(64,-7);ctx.stroke();
 ctx.restore();
}
// Eight individual engineer reaction cards; lightweight Canvas art, no extra network requests.
function engineer(ctx,x,y,i,t){
 ctx.save();ctx.translate(x,y);
 const colors=["#607b90","#5d7570","#7b6c85","#50677d"],skin=["#d6a58b","#c58e76","#e0b197","#ba886f"];
 frame(ctx,-24,-36,48,53,"#8ba9b5");
 ctx.beginPath();ctx.roundRect(-22,-34,44,49,5);ctx.clip();
 const c=colors[i%4],s=skin[i%4],bob=Math.sin(t*.05+i)*.65;
 ctx.translate(0,bob);
 const g=ctx.createLinearGradient(-20,-9,20,21);g.addColorStop(0,c);g.addColorStop(1,"#233246");
 ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(-23,21);ctx.lineTo(-20,-1);ctx.quadraticCurveTo(-14,-9,-6,-9);ctx.lineTo(7,-9);ctx.quadraticCurveTo(18,-8,21,0);ctx.lineTo(24,21);ctx.closePath();ctx.fill();
 ctx.fillStyle="#a6b6bf";ctx.beginPath();ctx.moveTo(-8,-7);ctx.lineTo(0,2);ctx.lineTo(9,-7);ctx.lineTo(5,-10);ctx.lineTo(-5,-10);ctx.fill();
 ellipse(ctx,0,-18,10,12,s,"#513e3a");
 ctx.fillStyle=i%3===0?"#55515c":"#202b39";ctx.beginPath();ctx.moveTo(-11,-18);ctx.quadraticCurveTo(-13,-33,1,-32);ctx.quadraticCurveTo(15,-30,10,-18);ctx.lineTo(5,-26);ctx.lineTo(-8,-23);ctx.closePath();ctx.fill();
 ctx.strokeStyle="#4e3434";ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(-7,-19);ctx.lineTo(-2,-18);ctx.moveTo(2,-18);ctx.lineTo(7,-20);ctx.moveTo(-2,-12);ctx.lineTo(3,-12);ctx.stroke();
 if(i%2===0){ctx.strokeStyle="#c5d2da";ctx.lineWidth=1;ctx.strokeRect(-9,-21,8,5);ctx.strokeRect(1,-21,8,5);ctx.beginPath();ctx.moveTo(-1,-19);ctx.lineTo(1,-19);ctx.stroke();}
 ctx.strokeStyle="#c0b295";ctx.beginPath();ctx.moveTo(-5,-7);ctx.lineTo(3,6);ctx.lineTo(8,-7);ctx.stroke();
 ctx.fillStyle="#e1e4e3";ctx.fillRect(1,5,7,9);ctx.fillStyle="#6e8fa6";ctx.fillRect(2,6,5,2);
 ctx.save();ctx.translate(i%2?-12:10,10);ctx.rotate(i%2?.14:-.14);ctx.fillStyle="#1b2534";ctx.fillRect(-8,-7,16,14);ctx.strokeStyle="#89a7b9";ctx.strokeRect(-8,-7,16,14);ctx.fillStyle="#9fbbca";for(let k=0;k<3;k++)ctx.fillRect(-5,-4+k*3,10,1);ctx.restore();
 ctx.restore();
}
export function drawFabMeetingWorld(ctx,game){
 const m=game.fabEncounter?.meeting;if(!m||game.result!==null)return;
 const t=game.tick-m.start,remaining=m.until-game.tick;
 ctx.save();ctx.globalAlpha=Math.min(1,(t+1)/10,remaining/10);
 const x=m.x,y=m.y;
 drawHazardFootprint(ctx,{x,y,rx:105,ry:42},1,"meeting",t,true);
 // Place eight witnesses at the sides, clear of the central player and dialogue.
 const center=Math.max(285,Math.min(675,x));
 const engineerOffsets=[-244,-192,-244,-192,192,244,192,244];
 for(let i=0;i<8;i++){
   const py=Math.max(225,Math.min(420,y-76+(i%4>=2?60:0)));
   ctx.save();ctx.globalAlpha*=.82;engineer(ctx,center+engineerOffsets[i],py,i,t);ctx.restore();
 }
 const positions=[[-111,-38,1],[111,-38,-1],[-111,25,1],[111,25,-1]];
 for(const [i,[dx,dy,flip]] of positions.entries()){
   ctx.save();ctx.globalAlpha*=i===Math.floor(t/75)%4?1:.66;
   const px=Math.max(85,Math.min(875,center+dx)),py=y+dy-70;
   const active=i===Math.floor(t/75)%4;
   if(executiveArt?.complete&&executiveArt.naturalWidth){
     const w=86,h=67,ox=px-w/2,oy=py-42;
     frame(ctx,ox-4,oy-4,w+8,h+17,active?"#ffb16b":"#6bb5e8");
     ctx.drawImage(executiveArt,i*144,0,144,144,ox+10,oy,w-20,h-1);
     ctx.fillStyle=active?"#48251de8":"#0a172ae8";ctx.fillRect(ox-2,oy+h-3,w+4,13);
     txt(ctx,MEETING_LINES[i].role,px,oy+h+7,10,active?"#ffdaa5":"#c7edff");
     if(active){ctx.lineWidth=2;ctx.strokeStyle="#ffc58f";ctx.beginPath();ctx.moveTo(px,oy+h+10);ctx.lineTo(px+flip*12,oy+h+18);ctx.lineTo(px+flip*23,oy+h+10);ctx.stroke();}
   }else supervisor(ctx,px,py,flip,i,t);
   ctx.restore();
 }
 txt(ctx,"原地罰站 "+(Math.ceil(remaining/6)/10).toFixed(1)+"s",x,y+53,16,"#ffe3a8");
 ctx.restore();
}
export function drawFabHud(ctx,game){
 const f=game.fabEncounter;if(!f||game.result!==null)return;
 const m=f.meeting,a=f.attack,hero=game.players[0];
 const mo=["mo","stand"].includes(hero?.fabLockKind)&&hero.fabLockUntil>game.tick;
 if(!m&&!a&&!mo)return;
 ctx.save();
 if(m){
   const t=game.tick-m.start,remaining=m.until-game.tick,idx=Math.floor(t/75)%MEETING_LINES.length;
   const line=MEETING_LINES[idx];
   frame(ctx,185,145,590,62,"#ffb773");
   txt(ctx,"緊急生產會議 · "+line.role,480,165,14,"#ffbc82");
   txt(ctx,line.line,480,189,20,"#fff2dc", "center",560);
   txt(ctx,"究責中 · "+(Math.ceil(remaining/6)/10).toFixed(1)+"s",480,203,10,"#ffc88e");
 }else if(mo){
   frame(ctx,310,140,340,31,"#ff876a");
   txt(ctx,(hero.fabLockKind==="stand"?"強制原地罰站 ":"MO 停線・原地待命 ")+(Math.ceil((hero.fabLockUntil-game.tick)/6)/10).toFixed(1)+"s",480,160,15,"#ffe2ce","center",320);
 }else if(a&&game.tick<a.hitAt){
   const spec=FAB_ATTACKS[a.kind],remaining=a.hitAt-game.tick;
   frame(ctx,310,140,340,28,a.kind==="wafer"?"#e9c889":"#ff876a");
   txt(ctx,spec.name+"  "+(Math.ceil(remaining/6)/10).toFixed(1)+"s",480,159,14,"#fff1d9", "center",320);
 }
 ctx.restore();
}
