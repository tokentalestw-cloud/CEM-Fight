import {test} from "node:test";
import assert from "node:assert/strict";
import {profiles} from "../deployment/duel/training/moves.mjs";
import {GameLoop} from "../deployment/duel/training/engine.mjs";
import {skillResource,skillHardLock} from "../deployment/duel/training/skill-resource.mjs";
import {healthTrail,hudStatuses} from "../deployment/duel/training/hud-renderer.mjs";
const ids=["fu","sheng","xiang","qi","xuan","chi","min","wei","yun"];
const keys=["skill1","skill2","awaken"];
const command=key=>({x:0,y:0,held:{},pressed:new Set(key?[key]:[])});
test("27 skill resource boundaries and exact debit in real duel engine",()=>{
 for(const id of ids){
  const p=profiles[id];
  console.log("RESOURCE",id,p.mp,keys.map(k=>[p.moves[k].cost,p.moves[k].cooldown]));
  for(const key of keys){
   const m=p.moves[key];
   assert.ok(m.cost>0&&m.cost<=p.mp&&m.cooldown>0);
   assert.equal(skillResource(m,0,m.cost).ready,true);
   assert.equal(skillResource(m,1,m.cost).ready,false);
   assert.equal(skillResource(m,0,m.cost-.01).ready,false);
   assert.equal(skillResource(m,1,m.cost,60).countdown,"0.1");
   assert.equal(skillResource(m,m.cooldown/60,m.cost,1).fraction,1);
   const setup=()=>new GameLoop(id,{mode:"duel",lineup:[id,"sheng"]});
   let g=setup(),f=g.players[0];f.energy=m.cost-1;
   g.step(command(key),command());assert.equal(f.cooldown[key],0,id+" "+key+" insufficient");
   g=setup();f=g.players[0];f.energy=m.cost;f.cooldown[key]=10;
   g.step(command(key),command());assert.equal(f.cooldown[key],9,id+" "+key+" cooling");
   g=setup();f=g.players[0];f.energy=p.mp;
   g.step(command(key),command());assert.equal(f.cooldown[key],m.cooldown,id+" "+key+" cast");
   assert.ok(Math.abs(f.energy-(p.mp-m.cost))<.001,id+" "+key+" debit");
  }
 }
});
test("HUD chip decays, heals immediately and survives snapshot object replacement",()=>{
 const m=new Map();
 assert.equal(healthTrail(m,"slot:0",1,.016),1);
 assert.ok(healthTrail(m,"slot:0",.5,.016)>.5);
 assert.equal(healthTrail(m,"slot:0",1,.016),1);
 for(let i=0;i<60;i++)healthTrail(m,"slot:0",.5,.05);
 assert.equal(m.get("slot:0"),.5);assert.equal(m.size,1);
});
test("status indicators are based only on actual combat fields",()=>{
 const f={hp:100,state:"GuardLoop",immobilizedUntil:20,shieldUntil:20,defenseWeakUntil:20};
 assert.equal(skillHardLock(f,10),"束縛中");
 assert.equal(skillHardLock(f,20),"");
 assert.deepEqual(hudStatuses(f,10).map(t=>t[0]),["束縛","護盾","易傷"]);
 assert.deepEqual(hudStatuses(f,20).map(t=>t[0]),["防禦"]);
});
