import {test} from "node:test";
import assert from "node:assert/strict";
import {createProductionCrisis,stepProductionCrisis,crisisPattern,crisisPatterns} from "../deployment/duel/training/production-crisis.mjs";
import {GameLoop} from "../deployment/duel/training/engine.mjs";
import {harmonyStages} from "../deployment/duel/training/visual-harmony.mjs";
import {existsSync} from "node:fs";
const cmd={x:0,y:0,held:{},pressed:new Set()};
function setup(phase=3,sequence=0){
 const hero={x:480,y:380,z:0,hp:500,invul:0,state:"Idle",immobilizedUntil:0},boss={hp:1000,freeze:0};
 const g={tick:80,bossPhase:phase,result:null,productionCrisis:createProductionCrisis(),events:[]};
 g.productionCrisis.sequence=sequence;
 let hits=0,locks=0;
 const callbacks={hit:(a,b,m)=>{hits++;b.hp-=m.damage;},stand:(f,t,k)=>{locks++;f.immobilizedUntil=g.tick+t;f.productionLockKind=k;}};
 const step=()=>stepProductionCrisis(g,hero,boss,callbacks);
 return {hero,boss,g,step,counts:()=>[hits,locks]};
}
test("all four attacks telegraph, resolve once, and respect dodge/jump",()=>{
 for(const [index,kind] of ["meeting","wafer","mo","stand"].entries()){
  const {g,hero,step,counts}=setup(3,index);step();
  const a=g.productionCrisis.active;assert.equal(a.kind,kind);
  assert.equal(a.at-g.tick,crisisPatterns[kind].warning);assert.deepEqual(counts(),[0,0]);
  g.tick=a.at;step();assert.deepEqual(counts(),[1,crisisPatterns[kind].lock?1:0]);
  step();assert.equal(counts()[0],1);assert.ok(g.productionCrisis.next>g.tick);
  for(const evade of ["move","jump","dodge"]){
   const d=setup(3,index);d.step();
   if(evade==="move")d.hero.y=250;
   else if(evade==="jump")d.hero.z=60;
   else d.hero.invul=10;
   d.g.tick=d.g.productionCrisis.active.at;d.step();assert.deepEqual(d.counts(),[0,0]);
  }
 }
});
test("lock immunity prevents repeated punishment and recovery is bounded",()=>{
 const d=setup();d.step();d.g.tick=d.g.productionCrisis.active.at;d.step();
 assert.equal(d.hero.productionLockKind,"meeting");
 assert.ok(d.hero.productionImmuneUntil>d.hero.immobilizedUntil);
 assert.equal(d.g.productionCrisis.meetingUntil,d.hero.immobilizedUntil);
 assert.ok(d.g.productionCrisis.next>d.hero.immobilizedUntil);
 d.g.tick=d.hero.immobilizedUntil+1;d.g.productionCrisis.next=d.g.tick;
 d.g.productionCrisis.sequence=3;d.step();
 d.g.tick=d.g.productionCrisis.active.at;d.step();
 assert.deepEqual(d.counts(),[2,1]);
});
test("all ten early chapter new art paths exist",()=>{
 const paths=Object.entries(harmonyStages).filter(([k])=>/ch2_stage0[123]/.test(k)).flatMap(([k,v])=>Object.values(v.enemies));
 assert.equal(paths.length,10);
 for(const p of paths){assert.match(p,/redraw-/);assert.ok(existsSync(new URL("../assets/"+p,import.meta.url)),p);}
});
test("actual chapter-two final boss schedules a production attack",()=>{
 const game=new GameLoop("xiang",{mode:"solo",chapter:2,stageIndex:5,debugBossPhase:3});
 game.skipBossIntro();
 assert.ok(game.productionCrisis);
 const hero=game.players[0],boss=game.players[1];
 boss.hp=Math.floor(boss.maxHp*.25);hero.hp=hero.maxHp;
 for(let i=0;i<240&&!game.productionCrisis.active;i++)game.step(cmd);
 assert.ok(game.productionCrisis.active,"crisis never scheduled");
 assert.ok(Object.hasOwn(crisisPatterns,game.productionCrisis.active.kind));
});

test("guard prevents standing even when the warning attack contacts",()=>{
 const d=setup();d.hero.state="GuardLoop";d.hero.face=1;d.boss.x=650;
 d.step();d.g.tick=d.g.productionCrisis.active.at;d.step();
 assert.deepEqual(d.counts(),[1,0]);
});
test("portrait strip exists for illustrated meeting managers",()=>{
 assert.ok(existsSync(new URL("../assets/chapter2/boss/production-supervisors.webp",import.meta.url)));
});
