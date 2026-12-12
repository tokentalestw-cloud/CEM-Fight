// Zephyr-X fab crisis: deterministic 60 Hz encounter. Rendering never decides damage.
const LIMIT={minX:48,maxX:912,minY:288,maxY:462};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const FAB_ATTACKS=Object.freeze({
 wafer:{name:"Wafer 晶圓飛刃",warning:66,damage:26,recovery:125},
 mo:{name:"機台 MO 異常警報",warning:84,damage:20,recovery:150},
 stand:{name:"強制原地罰站",warning:82,damage:8,recovery:150},
 meeting:{name:"緊急生產會議・原地罰站",warning:100,damage:0,recovery:200}
});
// These masks are the actual hit boundary; the visible floor art traces these same vertices.
const footprints=Object.freeze({
 wafer:[[-.96,0],[-.64,-.9],[.52,-.9],[.96,-.38],[.96,.38],[.52,.9],[-.64,.9]],
 mo:[[-.95,-.57],[-.75,-.94],[.75,-.94],[.95,-.57],[.95,.57],[.75,.94],[-.75,.94],[-.95,.57]],
 stand:[[-.99,0],[-.68,-.92],[.68,-.92],[.99,0],[.68,.92],[-.68,.92]],
 meeting:[[-.95,-.55],[-.74,-.93],[.74,-.93],[.95,-.55],[.95,.55],[.74,.93],[-.74,.93],[-.95,.55]]
});
export const FAB_MEETING_LOCK_TICKS=180;
export const FAB_MEETING_SCENE_TICKS=300;
const sequences={1:["wafer","wafer","mo"],2:["wafer","mo","stand"],3:["wafer","mo","meeting","stand"]};
export const MEETING_LINES=[
 {role:"製造處長",line:"這個 MO 怎麼還沒處理？！"},
 {role:"廠長",line:"今天的產出呢？誰來負責！"},
 {role:"整合大主管",line:"良率掉了，八點前給我原因！"},
 {role:"設備大主管",line:"為什麼機台還沒復機！"},
 {role:"天晶總裁",line:"報告先放下。誰把這批放行的？"}
];
export const MEETING_ENGINEERS=Object.freeze(["值班工程師","製程工程師","整合工程師","設備工程師"]);
export function fabMeetingSpeaker(elapsed){
 return Math.min(MEETING_LINES.length-1,Math.floor(Math.max(0,elapsed)/56));
}
export function resetFabEncounter(game){
 game.fabEncounter={index:0,nextAt:game.tick+100,phase:game.bossPhase??1,attack:null,meeting:null};
}
function position(x,y){return {x:clamp(x,LIMIT.minX+54,LIMIT.maxX-54),y:clamp(y,LIMIT.minY+30,LIMIT.maxY-30)};}
export function buildFabAttack(kind,hero,boss,tick){
 const spec=FAB_ATTACKS[kind],center=position(hero.x,hero.y);
 const zones=kind==="wafer"?[-112,0,112].map(dx=>({...position(center.x+dx,center.y),rx:45,ry:27})):
 kind==="mo"?[{...center,rx:98,ry:44}]:kind==="stand"?[{...center,rx:90,ry:36}]:[{...center,rx:132,ry:59}];
 return {kind,start:tick,hitAt:tick+spec.warning,end:tick+spec.warning+35,zones:zones.map(z=>({...z,kind})),hit:false,sourceSlot:boss.slot};
}
export function fabZoneOutline(zone){
 return (footprints[zone.kind]??footprints.wafer).map(([x,y])=>[zone.x+x*zone.rx,zone.y+y*zone.ry]);
}
export function inFabZone(hero,z){
 const poly=footprints[z.kind]??footprints.wafer;
 const x=(hero.x-z.x)/z.rx,y=(hero.y-z.y)/z.ry;
 return poly.every(([u,v],i)=>{
   const [a,b]=poly[(i+1)%poly.length];
   return (a-u)*(y-v)-(b-v)*(x-u)>=-1e-9;
 });
}
export function stepFabEncounter(game,applyDamage,enter){
 if(game.mode!=="solo"||game.chapter!==2||!game.isBossStage)return;
 const hero=game.players[0],boss=game.players[1];
 if(!hero||!boss||hero.hp<=0||boss.hp<=0)return;
 if(!game.fabEncounter)resetFabEncounter(game);
 const f=game.fabEncounter,t=game.tick,phase=game.bossPhase??1;
 if(f.meeting){
   if(t>=f.meeting.until){
     f.meeting=null;boss.fabBusy=false;
     f.nextAt=t+165;
   }else{
     boss.fabBusy=true;boss.vx=boss.vy=0;boss.queued?.clear();
     return;
   }
 }
 // Let an already announced warning finish even if a phase transition happens.
 if(f.phase!==phase&&!f.attack){f.phase=phase;f.index=0;f.nextAt=Math.max(f.nextAt,t+65);}
 if(!f.attack){
   if(t<hero.immobilizedUntil){boss.fabBusy=true;boss.vx=boss.vy=0;boss.queued?.clear();return;}
   boss.fabBusy=false;
   if(t<f.nextAt||boss.move||boss.freeze>0||boss.state==="Knockdown"||boss.state==="Defeat")return;
   const seq=sequences[phase]??sequences[1];
   const kind=seq[f.index++%seq.length];
   f.attack=buildFabAttack(kind,hero,boss,t);
   boss.fabBusy=true;boss.vx=boss.vy=0;
   game.events.push({kind:"fab-warning",attack:kind,x:hero.x,y:hero.y,z:0,sourceSlot:boss.slot});
 }
 const a=f.attack;
 if(!a)return;
 boss.fabBusy=true;
 if(t>=a.hitAt&&!a.hit){
   a.hit=true;
   const caught=hero.invul<=0&&hero.z<35&&a.zones.some(z=>inFabZone(hero,z));
   const guarded=/^Guard(Start|Loop|Hit)$/.test(hero.state)&&hero.face*(boss.x-hero.x)>=0;
   const committed=hero.moveKey==="awaken"&&hero.move&&hero.age<hero.move.activeEnd;
   const canLock=!guarded&&!committed&&!hero.knock&&!["Knockdown","GetUp","Defeat"].includes(hero.state)&&(hero.fabControlImmuneUntil??0)<=t;
   if(caught){
     if(a.kind==="meeting"){
       // Explicitly bounded control, no follow-up damage during the meeting.
       if(canLock){
         enter(hero,"Idle");hero.vx=hero.vy=hero.vz=0;hero.z=0;
         hero.queued.clear();hero.freeze=0;
         const controlUntil=t+FAB_MEETING_LOCK_TICKS;
         hero.immobilizedUntil=controlUntil;hero.fabControlImmuneUntil=t+360;hero.fabLockKind="meeting";hero.fabLockUntil=controlUntil;
         f.meeting={start:t,controlUntil,until:t+FAB_MEETING_SCENE_TICKS,x:hero.x,y:hero.y};
         f.attack=null;
         game.events.push({kind:"fab-meeting",sourceSlot:boss.slot,targetSlot:hero.slot,x:hero.x,y:hero.y,z:0});
         return;
       }
     }else{
       const spec=FAB_ATTACKS[a.kind];
       const damage={key:"skill2",damage:spec.damage,stun:12,push:0,lift:0,stop:3,break:10};
       applyDamage(boss,hero,damage,[hero.x,hero.y,hero.z+60],game);
       if((a.kind==="mo"||a.kind==="stand")&&hero.hp>0&&canLock&&!hero.knock){
         const duration=a.kind==="stand"?132:72;
         enter(hero,"Idle");hero.vx=hero.vy=hero.vz=0;hero.z=0;hero.freeze=0;
         hero.queued.clear();hero.immobilizedUntil=t+duration;hero.fabControlImmuneUntil=t+duration+240;hero.fabLockKind=a.kind;hero.fabLockUntil=t+duration;
       }
     }
   }else{
     game.events.push({kind:"evade",x:hero.x,y:hero.y,z:hero.z,targetSlot:hero.slot});
   }
 }
 if(t>=a.end){f.attack=null;if(!f.meeting){boss.fabBusy=false;f.nextAt=Math.max(t+FAB_ATTACKS[a.kind].recovery,(hero.immobilizedUntil??0)+90);}}
}
