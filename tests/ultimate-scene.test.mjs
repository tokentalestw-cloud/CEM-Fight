import test from "node:test";
import assert from "node:assert/strict";
import {GameLoop,ultimateProtection} from "../deployment/duel/training/engine.mjs";
import {profiles} from "../deployment/duel/training/moves.mjs";
import {harmonyStages} from "../deployment/duel/training/visual-harmony.mjs";
import {projectileBehindActor,sceneDepthOpacity} from "../deployment/duel/training/scene-art.mjs";
const ids=["fu","sheng","xiang","qi","xuan","chi","min","wei","yun"];
const cmd=key=>({x:0,y:0,held:{},pressed:new Set(key?[key]:[])});
test("all nine ultimates protect startup and active windows but not recovery or boss breakers",()=>{
 for(const id of ids){
  const g=new GameLoop(id,{mode:"duel",lineup:[id,"xiang"]});
  const f=g.players[0];
  g.step(cmd("awaken"),cmd());
  assert.equal(f.moveKey,"awaken",id);
  const last=f.move.activeEnd-1;
  for(const age of [0,f.move.start,last]){
   f.age=age;
   assert.ok(ultimateProtection(f,{damage:20},{id:"xiang"},g),id+" age "+age);
   assert.equal(ultimateProtection(f,{breakArmor:true},{id:"chi"},g),false);
   assert.equal(ultimateProtection(f,{down:true},{id:"hy"},g),false);
  }
  f.age=last+1;
  assert.equal(ultimateProtection(f,{damage:20},{id:"xiang"},g),false);
 }
});
test("actual ordinary melee contacts preserve all nine active ultimates and inflict reduced damage",()=>{
 for(const id of ids){
  const g=new GameLoop(id,{mode:"duel",lineup:[id,"xiang"]});
  const [a,b]=g.players;
  Object.assign(a,{x:400,y:372,face:1});
  Object.assign(b,{x:460,y:372,face:-1});
  g.step(cmd("awaken"),cmd("attack"));
  let hit=null;
  for(let n=0;n<35;n++){
   a.x=400;a.y=372;b.x=460;b.y=372;
   const ev=g.step(cmd(),cmd());
   hit=ev.find(e=>e.kind==="hit"&&e.sourceSlot===1&&e.targetSlot===0);
   if(hit)break;
  }
  assert.ok(hit,id+" enemy attack contacted");
  assert.equal(a.moveKey,"awaken",id+" cast survived");
  assert.ok(a.hp<a.maxHp,id+" still takes damage");
  assert.ok(hit.amount<=Math.round(profiles.xiang.moves.Attack1.damage*.7),id+" reduced damage");
 }
});
test("nine redrawn sprites selected in late chapter, with depth rules for front and rear effects",()=>{
 const paths=[4,5,6].flatMap(n=>Object.values(harmonyStages["ch2_stage0"+n].enemies));
 assert.equal(paths.length,9);assert.ok(paths.every(p=>p.includes("/redraw-")));
 const f={slot:1,x:400,y:380,z:0,hp:100,bodyHeight:120};
 assert.equal(projectileBehindActor({x:400,y:350,z:40,radius:10,owner:{slot:0}},[f]),true);
 assert.equal(projectileBehindActor({x:400,y:410,z:40,radius:10,owner:{slot:0}},[f]),false);
 assert.equal(projectileBehindActor({x:650,y:350,z:40,radius:10,owner:{slot:0}},[f]),false);
 assert.equal(projectileBehindActor({x:400,y:350,z:40,radius:10,owner:{slot:1}},[f]),false);
 assert.ok(sceneDepthOpacity(270)<sceneDepthOpacity(470));
});
