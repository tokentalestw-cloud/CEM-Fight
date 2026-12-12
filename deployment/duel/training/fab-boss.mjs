// Zephyr-X fab crisis: deterministic 60 Hz encounter. Rendering never decides damage.
const LIMIT={minX:48,maxX:912,minY:288,maxY:462};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const FAB_ATTACKS=Object.freeze({
 wafer:{name:"Wafer 晶圓飛刃",warning:66,damage:26,recovery:125},
 mo:{name:"機台 MO 異常警報",warning:84,damage:20,recovery:150},
 stand:{name:"強制原地罰站",warning:82,damage:8,recovery:180},
 meeting:{name:"緊急生產會議・原地罰站",warning:100,damage:0,recovery:200}
});
const sequences={1:["wafer","wafer","mo"],2:["wafer","mo","stand"],3:["wafer","mo","meeting","wafer","stand","mo"]};
export const MEETING_LINES=[
 {role:"製造處長",line:"這個 MO 怎麼還沒處理？！"},
 {role:"廠長",line:"今天的產出呢？誰來負責！"},
 {role:"整合大主管",line:"良率掉了，八點前給我原因！"},
 {role:"設備大主管",line:"為什麼機台還沒復機！"}
];
export function resetFabEncounter(game){
 game.fabEncounter={index:0,nextAt:game.tick+100,phase:game.bossPhase??1,attack:null,meeting:null};
}
function position(x,y){return {x:clamp(x,LIMIT.minX+54,LIMIT.maxX-54),y:clamp(y,LIMIT.minY+30,LIMIT.maxY-30)};}
export function buildFabAttack(kind,hero,boss,tick){
 const spec=FAB_ATTACKS[kind],center=position(hero.x,hero.y);
 const zones=kind==="wafer"?[-112,0,112].map(dx=>({...position(center.x+dx,center.y),rx:45,ry:27})):
 kind==="mo"?[{...center,rx:98,ry:44}]:kind==="stand"?[{...center,rx:92,ry:38}]:[{...center,rx:132,ry:59}];
 return {kind,start:tick,hitAt:tick+spec.warning,end:tick+spec.warning+35,zones,hit:false,sourceSlot:boss.slot};
}
export function inFabZone(hero,z){
 return ((hero.x-z.x)/z.rx)**2+((hero.y-z.y)/z.ry)**2<=1;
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
 if(hero.fabLockKind==="stand"&&hero.fabLockUntil>t){boss.fabBusy=true;boss.vx=boss.vy=0;return;}
 if(hero.fabLockKind==="stand"&&hero.fabLockUntil<=t){hero.fabLockKind=null;boss.fabBusy=false;}
 if(!f.attack){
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
   if(caught){
     if(a.kind==="meeting"){
       // Explicitly bounded control, no follow-up damage during the meeting.
       if((hero.fabControlImmuneUntil??0)<=t){
         enter(hero,"Idle");hero.vx=hero.vy=hero.vz=0;hero.z=0;
         hero.queued.clear();hero.freeze=0;
         hero.immobilizedUntil=t+180;hero.fabControlImmuneUntil=t+360;hero.fabLockKind="meeting";hero.fabLockUntil=t+180;
         f.meeting={start:t,until:t+180,x:hero.x,y:hero.y};
         game.events.push({kind:"fab-meeting",sourceSlot:boss.slot,targetSlot:hero.slot,x:hero.x,y:hero.y,z:0});
       }
     }else{
       const spec=FAB_ATTACKS[a.kind];
       const damage={key:"skill2",damage:spec.damage,stun:12,push:0,lift:0,stop:3,break:10};
       applyDamage(boss,hero,damage,[hero.x,hero.y,hero.z+60],game);
       if((a.kind==="mo"||a.kind==="stand")&&hero.hp>0&&(hero.fabControlImmuneUntil??0)<=t&&hero.moveKey!=="awaken"&&!hero.knock){
         enter(hero,"Idle");hero.vx=hero.vy=hero.vz=0;hero.z=0;hero.freeze=0;
         hero.queued.clear();const duration=a.kind==="stand"?132:72;
         hero.immobilizedUntil=t+duration;hero.fabControlImmuneUntil=t+duration+168;hero.fabLockKind=a.kind;hero.fabLockUntil=t+duration;
       }
     }
   }else{
     game.events.push({kind:"evade",x:hero.x,y:hero.y,z:hero.z,targetSlot:hero.slot});
   }
 }
 if(t>=a.end){f.attack=null;if(!f.meeting){boss.fabBusy=false;f.nextAt=t+FAB_ATTACKS[a.kind].recovery;}}
}
