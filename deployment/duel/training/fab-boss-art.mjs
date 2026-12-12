import {FAB_ATTACKS,MEETING_LINES,MEETING_ENGINEERS,fabMeetingSpeaker,fabZoneOutline} from "./fab-boss.mjs";
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const TAU=Math.PI*2;
const image=name=>{
 const img=typeof Image==="undefined"?null:new Image();
 if(img){img.src="/duel/art/chapter2/boss/"+name;img.decode?.().catch(()=>{});}
 return img;
};
const executiveArt=image("fab-supervisors.webp");
const factoryArt=image("fab-engineers.webp");
const chairmanArt=image("redraw-zephyr-executive.webp");
const loaded=im=>Boolean(im?.complete&&im.naturalWidth);
const seconds=t=>(Math.ceil(Math.max(0,t)/6)/10).toFixed(1);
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
function trace(ctx,points){
 ctx.beginPath();ctx.moveTo(...points[0]);
 for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
 ctx.closePath();
}
const palettes={
 wafer:["#ffc68a","#792e1b","#a84f32","#f5d9a0"],
 mo:["#ff906e","#701c26","#b64333","#ffe0b8"],
 stand:["#f0b4ff","#4f2264","#88588f","#ffe7fa"],
 meeting:["#ffd179","#704b21","#9c7639","#fff1cc"]
};
// Real footprint edge + high-contrast pattern; the strip direction is not a second hitbox.
function hazardSurface(ctx,z,t,a){
 const points=fabZoneOutline(z),[edge,dark,tone,ink]=palettes[a.kind];
 const remain=a.hitAt-t,progress=clamp((t-a.start)/(a.hitAt-a.start)),active=remain<=0;
 const fade=active?clamp((a.end-t)/18):1;
 if(!fade)return;
 const {x,y,rx,ry}=z;
 ctx.save();ctx.globalAlpha*=fade;
 trace(ctx,points);ctx.fillStyle=dark+"8c";ctx.fill();
 ctx.save();ctx.clip();
 if(a.kind==="wafer"){
  // Silicon die streets echo the incoming physical wafer, without looking like a circle.
  ctx.strokeStyle=edge+"60";ctx.lineWidth=1;
  for(let dx=-rx;dx<=rx;dx+=13){ctx.beginPath();ctx.moveTo(x+dx,y-ry);ctx.lineTo(x+dx+17,y+ry);ctx.stroke();}
  for(let dy=-ry;dy<=ry;dy+=9){ctx.beginPath();ctx.moveTo(x-rx,y+dy);ctx.lineTo(x+rx,y+dy);ctx.stroke();}
 }else if(a.kind==="mo"){
  ctx.strokeStyle=tone;ctx.lineWidth=4;
  for(let dx=-rx-ry*2;dx<rx+ry;dx+=16){ctx.beginPath();ctx.moveTo(x+dx,y+ry);ctx.lineTo(x+dx+ry*1.7,y-ry);ctx.stroke();}
 }else if(a.kind==="stand"){
  ctx.strokeStyle=edge+"a8";ctx.lineWidth=1.7;ctx.setLineDash([5,4]);
  for(const sy of [-.51,.51]){ctx.beginPath();ctx.moveTo(x-rx,y+sy*ry);ctx.lineTo(x+rx,y+sy*ry);ctx.stroke();}
  ctx.setLineDash([]);ctx.fillStyle=edge+"8a";
  for(const side of [-1,1])for(let i=0;i<2;i++)ctx.fillRect(x+side*(rx-18-i*7)-2,y-12,3,24);
 }else{
  ctx.strokeStyle=tone;ctx.lineWidth=2.5;
  for(let dx=-rx-ry;dx<rx+ry;dx+=24){ctx.beginPath();ctx.moveTo(x+dx-7,y-ry);ctx.lineTo(x+dx+ry*.55,y);ctx.lineTo(x+dx-7,y+ry);ctx.stroke();}
 }
 if(!active){
  const scanX=x-rx+2*rx*progress;
  const wash=ctx.createLinearGradient(scanX-18,0,scanX+18,0);
  wash.addColorStop(0,edge+"00");wash.addColorStop(.55,edge+"8e");wash.addColorStop(1,edge+"00");
  ctx.fillStyle=wash;ctx.fillRect(scanX-18,y-ry,36,2*ry);
 }else{
  ctx.fillStyle=edge+"5e";ctx.fillRect(x-rx,y-ry,rx*2,ry*2);
 }
 ctx.restore();
 trace(ctx,points);ctx.strokeStyle="#1b121c";ctx.lineWidth=4.6;ctx.stroke();
 ctx.strokeStyle=edge;ctx.lineWidth=2;ctx.stroke();
 // Dark backing and corner marks are visible at a glance on both bright and dark maps.
 for(const [px,py] of points){ctx.fillStyle=ink;ctx.fillRect(px-1.8,py-1.8,3.6,3.6);}
 ctx.restore();
}
function wafer(ctx,z,t,a){
 const age=t-a.start,remaining=a.hitAt-t,progress=clamp(age/(a.hitAt-a.start));
 hazardSurface(ctx,z,t,a);
 if(remaining>0){
   const height=140*(1-progress)+22;
   ctx.save();
   ctx.strokeStyle="#f9cd7f8e";ctx.lineWidth=1.4;
   ctx.beginPath();ctx.moveTo(z.x-17,z.y-height+17);ctx.lineTo(z.x-7,z.y-8);ctx.moveTo(z.x+17,z.y-height+17);ctx.lineTo(z.x+7,z.y-8);ctx.stroke();
   ctx.translate(z.x,z.y-height);ctx.rotate(age*.06);
   const art=waferTexture(0);
   if(art)ctx.drawImage(art,-36,-36,72,72);
   else ellipse(ctx,0,0,36,36,"#a2b4d0","#def6ff");
   ctx.restore();
   ctx.fillStyle="#22131ddc";ctx.fillRect(z.x-25,z.y-7,50,15);
   txt(ctx,seconds(remaining)+"s",z.x,z.y+4,10,"#fff2cd");
 }else{
   const fade=clamp((a.end-t)/25);
   ctx.save();ctx.globalAlpha=fade;const art=waferTexture(0);
   const vertices=fabZoneOutline(z);trace(ctx,vertices);ctx.clip();
   ctx.translate(z.x,z.y-5);ctx.scale(1,.38);ctx.rotate(age*.08);
   if(art)ctx.drawImage(art,-52,-52,104,104);
   ctx.restore();
 }
}
function alarm(ctx,z,t,a){
 const remaining=a.hitAt-t,word=a.kind==="meeting"?"會議召集":a.kind==="stand"?"強制罰站":"MO ALARM";
 hazardSurface(ctx,z,t,a);
 if(remaining<=0)return;
 const w=a.kind==="mo"?113:100;
 frame(ctx,z.x-w/2,z.y-17,w,32,palettes[a.kind][0]);
 txt(ctx,word,z.x,z.y-3,11,palettes[a.kind][3],"center",w-7);
 txt(ctx,"離開警戒區 "+seconds(remaining)+"s",z.x,z.y+10,9,"#ffffff","center",w-7);
}
export function drawFabFloor(ctx,game){
 const f=game.fabEncounter;if(!f||game.result!==null)return;
 const a=f.attack,t=game.tick,hero=game.players[0];ctx.save();
 if(a)for(const z of a.zones)if(a.kind==="wafer")wafer(ctx,z,t,a);else alarm(ctx,z,t,a);
 if(["mo","stand"].includes(hero?.fabLockKind)&&hero.fabLockUntil>t){
   const x=hero.x,y=hero.y;ctx.lineWidth=2;
   const color=hero.fabLockKind==="stand"?"#efb1fd":"#ff917d";
   ctx.strokeStyle=color;ctx.fillStyle=color+"28";
   const cage=[[x-36,y],[x-28,y-11],[x+29,y-11],[x+38,y],[x+29,y+11],[x-28,y+11]];
   trace(ctx,cage);ctx.fill();ctx.stroke();
   for(const dx of [-29,-14,14,29]){ctx.strokeStyle=color+"85";ctx.beginPath();ctx.moveTo(x+dx,y-88);ctx.lineTo(x+dx,y-5);ctx.stroke();}
   trace(ctx,cage.map(([px,py])=>[px,py-88]));ctx.strokeStyle=color+"aa";ctx.stroke();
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
function meetingPortrait(ctx,source,rect,px,py,w,h){
 if(!loaded(source))return false;
 const [sx,sy,sw,sh]=rect;
 ctx.drawImage(source,sx,sy,sw,sh,px,py,w,h);
 return true;
}
function projectedCard(ctx,{px,py,w,h,label,edge,active=false,source=null,rect=null,index=0,time=0}){
 const ox=px-w/2,oy=py-h;
 frame(ctx,ox,oy,w,h,edge);
 ctx.save();
 ctx.beginPath();ctx.rect(ox+3,oy+3,w-6,h-13);ctx.clip();
 const scan=ctx.createLinearGradient(0,oy,0,oy+h);
 scan.addColorStop(0,edge+"2b");scan.addColorStop(1,"#070e1e");
 ctx.fillStyle=scan;ctx.fillRect(ox+3,oy+3,w-6,h-6);
 if(!meetingPortrait(ctx,source,rect,ox+5,oy+3,w-10,h-12)){
   ctx.translate(px,oy+h*.46);ctx.scale(.39,.39);supervisor(ctx,0,0,1,index%4,time);
 }
 ctx.restore();
 ctx.fillStyle=active?"#47251ef5":"#0b172ae9";ctx.fillRect(ox+1,py-13,w-2,12);
 txt(ctx,label,px,py-4,8,active?"#ffdaa5":"#ceecff","center",w-5);
 if(active){ctx.fillStyle=edge;ctx.fillRect(ox+5,oy+6,8,3);ctx.fillRect(ox+16,oy+6,4,3);}
}
export function drawFabMeetingWorld(ctx,game){
 const m=game.fabEncounter?.meeting;if(!m||game.result!==null)return;
 const t=game.tick-m.start,remaining=m.until-game.tick,penalty=m.controlUntil-game.tick;
 const speaker=fabMeetingSpeaker(t),locking=penalty>0;
 ctx.save();ctx.globalAlpha*=Math.min(1,(t+1)/14,remaining/28);
 const x=m.x,y=m.y,anchor=clamp(x,237,719);
 if(locking){
   const workstation=[[x-79,y-23],[x-66,y-31],[x+66,y-31],[x+79,y-23],[x+79,y+17],[x+67,y+25],[x-67,y+25],[x-79,y+17]];
   trace(ctx,workstation);ctx.fillStyle="#30243d82";ctx.fill();ctx.strokeStyle="#ffcc80";ctx.lineWidth=1.6;ctx.stroke();
   ctx.strokeStyle="#f3b7639a";ctx.setLineDash([4,4]);
   for(const sy of [-18,14]){ctx.beginPath();ctx.moveTo(x-65,y+sy);ctx.lineTo(x+65,y+sy);ctx.stroke();}
   ctx.setLineDash([]);
   txt(ctx,"原地罰站 "+seconds(penalty)+"s",x,y+39,12,"#ffe3a8");
 }
 const upper=[[-191,-19],[-120,-27],[-49,-26],[172,-21],[90,-21]];
 for(const [i,[dx,dy]] of upper.entries()){
   const active=i===speaker,px=anchor+dx,py=y+dy-21,w=i===4?82:69,h=i===4?79:63;
   ctx.save();ctx.globalAlpha*=active?1:locking?.74:.47;
   const chief=i===4, source=chief?chairmanArt:executiveArt;
   const sw=source?.naturalWidth??0,sh=source?.naturalHeight??0;
   const rect=chief?[sw*.14,0,sw*.72,sh*.38]:[i*144,0,144,144];
   projectedCard(ctx,{px,py,w,h,label:MEETING_LINES[i].role,edge:active?"#ffb16b":"#6bb5e8",active,source,rect,index:i,time:t});
   if(active&&locking){
    ctx.strokeStyle="#ffc487a0";ctx.lineWidth=1;ctx.setLineDash([4,5]);ctx.beginPath();
    ctx.moveTo(px,py+5);ctx.lineTo(x+(px-x)*.25,y-22);ctx.stroke();ctx.setLineDash([]);
   }
   ctx.restore();
 }
 const lower=[[-183,38],[-115,52],[115,52],[183,38]];
 for(const [i,[dx,dy]] of lower.entries()){
   // Four additional role-distinct observers; they never cover the hero or speak over the boss.
   const px=anchor+dx,py=y+dy,w=57,h=54;
   const sw=(factoryArt?.naturalWidth??0)/2,sh=(factoryArt?.naturalHeight??0)/2;
   ctx.save();ctx.globalAlpha*=locking?.72:.40;projectedCard(ctx,{
     px,py,w,h,label:MEETING_ENGINEERS[i],edge:"#64c8c1",source:factoryArt,
     rect:[i%2*sw,Math.floor(i/2)*sh,sw,sh],index:i,time:t});ctx.restore();
 }
 ctx.restore();
}
export function drawFabHud(ctx,game){
 const f=game.fabEncounter;if(!f||game.result!==null)return;
 const m=f.meeting,a=f.attack,hero=game.players[0];
 const mo=["mo","stand"].includes(hero?.fabLockKind)&&hero.fabLockUntil>game.tick;
 if(!m&&!a&&!mo)return;
 ctx.save();
 if(m){
   const t=game.tick-m.start,remaining=m.until-game.tick,idx=fabMeetingSpeaker(t);
   const line=MEETING_LINES[idx];
   frame(ctx,185,137,590,49,"#ffb773");
   txt(ctx,"緊急生產會議 · "+line.role,480,150,12,"#ffbc82");
   txt(ctx,line.line,480,170,19,"#fff2dc", "center",560);
   txt(ctx,(game.tick<m.controlUntil?"究責中":"已恢復操作")+" · "+seconds(remaining)+"s",480,182,9,"#ffc88e");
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
