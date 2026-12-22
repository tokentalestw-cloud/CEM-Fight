import {drawPortrait} from "./depth.mjs";
import {portraitCrop,edgeCleanPortrait} from "./portrait.mjs";
import {controlTheme} from "./control-themes.mjs";
import {skillResource,skillHardLock} from "./skill-resource.mjs";

const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
export function healthTrail(cache,key,hp,dt){
 hp=clamp(hp);
 const prev=cache.get(key)??hp;
 const next=Math.max(hp,prev-Math.max(0,Math.min(.1,dt||0))*.42);
 cache.set(key,next);return next;
}
export function hudStatuses(f,tick){
 const tags=[];
 if(f.immobilizedUntil>tick)tags.push([f.fabLockUntil>tick?"罰站":"束縛","#e6b5ff"]);
 if(f.shieldUntil>tick||f.shieldTicks>0)tags.push(["護盾","#a7eaff"]);
 if(f.defenseWeakUntil>tick)tags.push(["易傷","#ffb0ad"]);
 if(/^Guard(Start|Loop|Hit)$/.test(f.state))tags.push(["防禦","#a8e6df"]);
 if(f.move&&f.age<f.move.activeEnd&&(f.move.armor||(f.moveKey==="awaken"&&f.state==="Skill3"&&f.hp>0)))tags.unshift(["霸體","#f8d492"]);
 return tags.slice(0,3);
}
const gradients=new WeakMap();
function gradient(ctx,y,h,colors){
 let cache=gradients.get(ctx);
 if(!cache){cache=new Map();gradients.set(ctx,cache);}
 const key=[y,h,...colors].join("|");
 if(!cache.has(key)){
   if(cache.size>100)cache.clear();
   const g=ctx.createLinearGradient(0,y,0,y+h);
   colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
   cache.set(key,g);
 }
 return cache.get(key);
}
function panel(ctx,x,y,w,h,edge,core="#0b1724"){
 ctx.beginPath();ctx.moveTo(x+8,y);ctx.lineTo(x+w-10,y);ctx.lineTo(x+w,y+10);ctx.lineTo(x+w,y+h-8);ctx.lineTo(x+w-8,y+h);ctx.lineTo(x+10,y+h);ctx.lineTo(x,y+h-10);ctx.lineTo(x,y+8);ctx.closePath();
 ctx.fillStyle=core;ctx.fill();ctx.strokeStyle=edge;ctx.lineWidth=1;ctx.stroke();
 ctx.fillStyle=edge;ctx.fillRect(x+12,y+2,Math.min(40,w*.2),1);ctx.fillRect(x+w-42,y+h-3,30,1);
}
function txt(ctx,s,x,y,color,size=11,align="left",max=300){
 ctx.fillStyle=color;ctx.font="700 "+size+"px system-ui, sans-serif";ctx.textAlign=align;ctx.fillText(String(s),x,y,max);
}
function bar(ctx,x,y,w,h,value,trail,colors,mirror=false,segments=[]){
 ctx.fillStyle="#030a12";ctx.fillRect(x,y,w,h);
 const inside=w-2;
 const fill=(v,color)=>{const n=inside*clamp(v);ctx.fillStyle=color;ctx.fillRect(mirror?x+w-1-n:x+1,y+1,n,h-2);};
 fill(trail,"#c98a47");
 fill(value,gradient(ctx,y,h,colors));
 ctx.strokeStyle="#788a99";ctx.lineWidth=.7;ctx.strokeRect(x+.35,y+.35,w-.7,h-.7);
 for(const n of segments){ctx.fillStyle="#07101c";ctx.fillRect(x+Math.round(w*n),y+1,2,h-2);}
}
const paths=new Map();
function emblem(ctx,path,x,y,size,color){
 if(typeof Path2D==="undefined")return;
 let p=paths.get(path);if(!p){p=new Path2D(path);paths.set(path,p);}
 ctx.save();ctx.translate(x,y);ctx.scale(size/64,size/64);ctx.strokeStyle=color;ctx.lineWidth=3;ctx.lineJoin="round";ctx.lineCap="round";ctx.stroke(p);ctx.restore();
}
// Each card and its in-world gauge share a fixed slot number even after a KO.
export function drawSquadCard(ctx,f,portrait,x,label,local,tint,dt,cache,tick){
  const hp=clamp(f.hp/Math.max(1,f.maxHp)),energy=clamp(f.energy/Math.max(1,f.maxEnergy));
  const trail=healthTrail(cache,'squad:'+f.slot+':'+f.id,hp,dt);
  ctx.save();
  if(!hp)ctx.globalAlpha=.55;
  panel(ctx,x,7,194,49,local?'#e6fbff':tint,'#09192bee');
  const crop=portraitCrop(f.id);
  if(portrait?.complete&&portrait.naturalWidth&&crop){
    ctx.save();ctx.beginPath();ctx.arc(x+26,31,21,0,Math.PI*2);ctx.clip();
    if(!drawPortrait(ctx,f.id,x+5,10,42))ctx.drawImage(edgeCleanPortrait(portrait),crop[0],crop[1],crop[2],crop[2],x+5,10,42,42);
    ctx.restore();
  }
  ctx.fillStyle=tint;ctx.fillRect(x+36,10,16,16);
  txt(ctx,f.slot+1,x+44,23,'#071527',13,'center');
  txt(ctx,label+(local?' · 你':''),x+57,23,'#effaff',13,'left',82);
  txt(ctx,hp?Math.ceil(f.hp):'KO',x+184,23,hp<=.25?'#ff9385':'#fff',13,'right',42);
  bar(ctx,x+53,28,132,12,hp,trail,hp<=.25?['#ffcbb2','#da473f']:[tint,'#44858a']);
  bar(ctx,x+53,43,93,5,energy,0,['#c9f0ff','#479ee8']);
  const tags=hudStatuses(f,tick);
  txt(ctx,tags[0]?.[0]??('氣 '+Math.floor(f.energy)),x+184,50,
    tags[0]?.[1]??'#ecdb91',10,'right',36);
  ctx.restore();
}
export function drawPlayerHUD(ctx,f,profile,portrait,x,wide,delta,label,compact,local,mirror,tick,unit,cache,key){
 const theme=controlTheme(profile), hp=clamp(f.hp/Math.max(1,f.maxHp)), energy=clamp(f.energy/Math.max(1,f.maxEnergy)), w=wide+49;
 const low=hp<=.25,edge=low?"#fb8b82":theme.metal;
 const crop=!f.enemyArt && portraitCrop(f.id);
 const radius=crop?(compact?20:23):16.5, extra=radius-16.5;
 const cx=mirror?x+w-28-extra:x+22+extra, bx=mirror?x+6:x+48+2*extra,bw=w-58-2*extra;
 ctx.save();
 panel(ctx,x-4,9,w,65,edge,gradient(ctx,9,65,["#1b2a3c","#0b1421","#0a1220"]));
 ctx.fillStyle=theme.metal;ctx.fillRect(mirror?x+w-8:x-3,19,2,44);
 ctx.beginPath();ctx.arc(cx,40,radius+2,0,Math.PI*2);ctx.fillStyle=theme.core;ctx.fill();ctx.strokeStyle=theme.light;ctx.lineWidth=1.4;ctx.stroke();
 if(portrait?.complete&&portrait.naturalWidth&&portrait.naturalHeight){
   ctx.save();ctx.beginPath();ctx.arc(cx,40,radius,0,Math.PI*2);ctx.clip();
   const size=Math.min(portrait.naturalWidth,portrait.naturalHeight);
   const [sx,sy,side]=crop || [(portrait.naturalWidth-size)/2,0,size];
   if(!crop || !drawPortrait(ctx,f.id,cx-radius,40-radius,radius*2))ctx.drawImage(crop?edgeCleanPortrait(portrait):portrait,sx,sy,side,side,cx-radius,40-radius,radius*2,radius*2);
   ctx.restore();
 }else emblem(ctx,theme.icons[0],cx-14,26,28,theme.light);
 if(!crop) emblem(ctx,theme.shape,cx-20,20,40,theme.light);
 txt(ctx,label,mirror?bx+bw:bx,23,theme.light,compact?12:15,mirror?"right":"left",bw);
 const trail=healthTrail(cache,key,hp,delta);
 bar(ctx,bx,28,bw,13,hp,trail,low?["#ffaaa0","#d14d53","#742938"]:["#c0edb7","#4eae77","#1c654d"],mirror);
 txt(ctx,Math.ceil(f.hp)+"/"+f.maxHp,bx+bw/2,38,"#ffffff",10,"center",bw);
 if(!profile?.encounterOnly&&!profile?.isBoss){
   const guard=clamp(f.guard/100);
   bar(ctx,bx,44,bw,7,energy,0,[theme.light,theme.metal,theme.core],mirror);
   bar(ctx,bx,54,bw,4,guard,0,["#a8d8e7","#548ca5"],mirror);
   const r=skillResource(profile?.moves?.awaken,f.cooldown?.awaken??0,f.energy,unit);
   const lock=skillHardLock(f,tick);
   const ready=r.ready&&!lock;
   txt(ctx,"氣 "+Math.floor(f.energy)+"/"+f.maxEnergy,bx,69,theme.light,9,"left",bw*.52);
   txt(ctx,ready?"◆ 大絕就緒":lock|| (r.seconds>0?"ULT "+r.countdown+"s":"缺 "+Math.ceil(r.deficit)+" 氣"),bx+bw,69,ready?"#ffdfa0":"#b9c9d7",9,"right",bw*.48);
 }else txt(ctx,"HP "+Math.ceil(f.hp),bx,57,"#d3e2e9",11,"left",bw);
 const tags=hudStatuses(f,tick);
 if(tags.length){const tw=bw/tags.length;tags.forEach(([name,color],i)=>{const tx=bx+i*tw;ctx.fillStyle="#101b29";ctx.fillRect(tx,77,tw-2,13);txt(ctx,name,tx+tw/2,87,color,10,"center",tw-4);});}
 ctx.restore();
}
export function drawEnemyHUD(ctx,f,x,y,delta,cache,key){
 const elite=f.isElite===true||f.elite===true;
 const boss=f.id==="hy"||f.id==="ch2_boss_zephyr_x";
 if(boss)return;
 const w=elite?92:80,hp=clamp(f.hp/Math.max(1,f.maxHp)),trail=healthTrail(cache,key,hp,delta);
 ctx.save();
 panel(ctx,x-w/2,y-15,w,22,elite?"#d4b1ef":"#8095a4","#0a1423e8");
 txt(ctx,(elite?"◆ ":"")+(f.displayName??f.id),x,y-4,"#e9f2fa",10,"center",w-8);
 ctx.fillStyle="#02070e";ctx.fillRect(x-w/2+4,y,w-8,5);
 ctx.fillStyle="#b97d46";ctx.fillRect(x-w/2+4,y,(w-8)*trail,5);
 ctx.fillStyle=elite?"#bf9adf":"#78c5b2";ctx.fillRect(x-w/2+4,y,(w-8)*hp,5);
 ctx.restore();
}
export function drawBossHUD(ctx,f,game,delta,cache,key,phaseName="",forward=false){
 const taichung=game.chapter===4,miaoli=game.chapter===3,zephyr=game.chapter===2, phase=game.bossPhase??1;
 const accent=taichung?'#ffa365':miaoli?"#ffd489":zephyr?(phase===3?"#f4a6d3":phase===2?"#a1eaff":"#d4b6ff"):"#80dbea";
 const hp=clamp(f.hp/Math.max(1,f.maxHp)),trail=healthTrail(cache,key,hp,delta);
 // In a forward view distant targets occupy the old centre bar.
 const x=forward?606:180,y=forward?14:86,w=forward?329:600;
 ctx.save();panel(ctx,x,y,w,43,accent,gradient(ctx,y,43,["#24314a","#101524","#090f19"]));
 emblem(ctx,taichung||miaoli||zephyr?"M32 4 L58 32 L32 60 L6 32 Z M32 4 V60 M6 32 H58":"M19 10 H45 V19 H51 V54 H13 V19 H19 Z M25 30 H39 M32 23 V37",x+8,y+4,34,accent);
 txt(ctx,taichung?"金鼓神將":miaoli?"桐雪石虎王":zephyr?"天晶總裁 · Zephyr-X":"HY · 電化學首領",x+48,y+15,accent,14,"left",forward?148:270);
 const status=(taichung?(phase===2?"金鼓齊鳴":"鎮守廟埕"):miaoli?(phase===2?"桐雪暴起":"守橋伏擊"):phaseName)+(f.shieldTicks>0?" · 護盾中":"");
 txt(ctx,status,x+w-15,y+15,accent,11,"right",forward?114:235);
 bar(ctx,x+48,y+22,w-65,15,hp,trail,zephyr?["#ead0ff","#a86bc9","#653c91"]:["#aef7ff","#399db6","#1e596d"],false,taichung||miaoli?[.5]:zephyr?[.3,.7]:[.2]);
 txt(ctx,Math.ceil(f.hp)+" / "+f.maxHp,x+w/2+20,y+33,"#fff",11,"center",w-80);
 ctx.restore();
}
