// Chapter 2 finale: authoritative, deterministic production crisis hazards.
// A warning is anchored once, then the player can step out, dodge or jump.
// Each hazard resolves once and the boss gets a recovery window.
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export const crisisPatterns=Object.freeze({
 wafer:{name:"Wafer 晶圓連斬",warning:72,recovery:88,damage:21,rx:76,ry:30},
 mo:{name:"機台 MO 異常警示",warning:86,recovery:88,damage:24,rx:110,ry:40},
 stand:{name:"強制原地罰站",warning:82,recovery:108,damage:8,rx:90,ry:36,lock:132},
 meeting:{name:"生產會議 · 緊急檢討",warning:100,recovery:135,damage:16,rx:104,ry:42,lock:165}
});
export function createProductionCrisis(tick=0){return {next:tick+80,sequence:0,active:null,visual:null,meetingUntil:0};}
export function crisisPattern(phase,index){
 const list=phase===1?["wafer","mo"]:phase===2?["wafer","stand","mo"]:["meeting","wafer","mo","stand"];
 return list[index%list.length];
}
export function hazardContains(hero,zone){return ((hero.x-zone.x)/zone.rx)**2+((hero.y-zone.y)/zone.ry)**2<=1;}
export function buildCrisisZones(kind,hero,phase){
 const p=crisisPatterns[kind], x=clamp(hero.x,48,912),y=clamp(hero.y,288,462);
 if(kind==="wafer")return [-1,0,1].map((k,i)=>({x:clamp(x+k*136,78,882),y:clamp(y+(i===1?0:((phase===3?1:-1)*30)),306,444),rx:p.rx,ry:p.ry}));
 if(kind==="mo")return [{x,y,rx:phase===3?132:p.rx,ry:p.ry}];
 return [{x,y,rx:p.rx,ry:p.ry}];
}
export function stepProductionCrisis(game,hero,boss,{hit,stand}){
 const s=game.productionCrisis;if(!s||!boss||hero.hp<=0||boss.hp<=0||game.result!==null)return;
 const now=game.tick;
 if(s.visual&&now>=s.visual.until)s.visual=null;
 if(s.active){
   const a=s.active,p=crisisPatterns[a.kind];
   if(now<a.at)return;
   s.active=null;s.visual={...a,until:now+42};
   s.next=now+p.recovery;
   const contact=a.zones.some(z=>hazardContains(hero,z))&&hero.z<45&&hero.invul<=0&&!["Knockdown","GetUp","Defeat"].includes(hero.state);
   if(contact){
     const guarded=/^Guard(Start|Loop|Hit)$/.test(hero.state)&&hero.face*(boss.x-hero.x)>=0;
     hit(boss,hero,{key:"skill2",damage:p.damage,push:0,lift:0,stun:10,stop:3,breakArmor:false},[hero.x,hero.y,hero.z+60]);
     // Control has its own immunity and never chains from one meeting to the next.
     if(p.lock&&!guarded&&hero.hp>0&&now>=(hero.productionImmuneUntil??0)&&hero.state!=="Skill3"&&!hero.knock){
       stand(hero,p.lock,a.kind);
       hero.productionImmuneUntil=now+p.lock+240;
       s.next=Math.max(s.next,now+p.lock+96);
       if(a.kind==="meeting")s.meetingUntil=now+p.lock;
     }
   }
   game.events.push({kind:"production-crisis-impact",crisis:a.kind,contact,x:a.zones[0].x,y:a.zones[0].y,z:0});
   return;
 }
 if(now<s.next||boss.move||boss.freeze>0||hero.immobilizedUntil>now||s.meetingUntil>now)return;
 const kind=crisisPattern(game.bossPhase??1,s.sequence++),p=crisisPatterns[kind];
 const zones=buildCrisisZones(kind,hero,game.bossPhase??1);
 boss.queued?.clear();
 s.active={kind,zones,start:now,at:now+p.warning};
 game.events.push({kind:"production-crisis-warning",crisis:kind,x:hero.x,y:hero.y,z:0});
}
