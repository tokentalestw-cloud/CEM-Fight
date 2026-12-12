import {test} from "node:test";
import assert from "node:assert/strict";
import {GameLoop,applyHit,ultimateProtection} from "../deployment/duel/training/engine.mjs";
import {profiles} from "../deployment/duel/training/moves.mjs";
import {projectileBehindActor,sceneDepthOpacity} from "../deployment/duel/training/scene-art.mjs";
import {harmonyStages} from "../deployment/duel/training/visual-harmony.mjs";
import {existsSync} from "node:fs";
const ids=["fu","sheng","xiang","qi","xuan","chi","min","wei","yun"];
const cmd=(k)=>({x:0,y:0,held:{},pressed:new Set(k?[k]:[])});
const hit={key:"Attack1",damage:20,push:140,lift:0,stop:3,stun:12};
function match(id){
 const g=new GameLoop(id,{mode:"duel",lineup:[id,"sheng"]});
 const f=g.players[0],a=g.players[1];
 f.energy=f.maxEnergy;g.step(cmd("awaken"),cmd());
 assert.equal(f.moveKey,"awaken",id+" failed to start");
 return {g,f,a};
}
test("all nine actual ultimate casts resist normal hit and bind, but take reduced HP damage",()=>{
 for(const id of ids){
  const {g,f,a}=match(id);
  const hp=f.hp,move=f.move,age=f.age,freeze=f.freeze;
  assert.ok(ultimateProtection(f,hit,a,g),id);
  applyHit(a,f,{...hit,immobilize:45},[f.x,f.y,74],g);
  assert.equal(f.move,move,id+" canceled");
  assert.equal(f.moveKey,"awaken",id+" interrupted");
  assert.equal(f.hp,hp-14,id+" damage");
  assert.equal(f.age,age,id+" age");
  assert.equal(f.freeze,freeze,id+" hit-stop");
  assert.ok(f.immobilizedUntil<=g.tick,id+" bound");
  f.age=f.move.activeEnd;
  assert.equal(ultimateProtection(f,hit,a,g),false);
  applyHit(a,f,hit,[f.x,f.y,74],g);
  assert.notEqual(f.moveKey,"awaken",id+" recovery invulnerable");
 }
});
test("explicit armor break, boss heavy and lethal damage still interrupt",()=>{
 let {g,f,a}=match("xiang");
 assert.equal(ultimateProtection(f,{...hit,breakArmor:true},a,g),false);
 assert.equal(ultimateProtection(f,{...hit,down:true},{id:"hy"},g),false);
 assert.equal(ultimateProtection(f,hit,{id:"hy"},g),true);
 applyHit(a,f,{...hit,breakArmor:true},[f.x,f.y,74],g);
 assert.notEqual(f.moveKey,"awaken");
 ({g,f,a}=match("qi"));g.freeHealth=false;f.hp=1;
 applyHit(a,f,hit,[f.x,f.y,74],g);
 assert.equal(f.state,"Defeat");assert.equal(f.hp,0);
});
test("late-chapter mapping points to nine actual redraws",()=>{
 const paths=Object.entries(harmonyStages).filter(([k])=>/ch2_stage0[456]/.test(k)).flatMap(([k,v])=>Object.values(v.enemies));
 assert.equal(paths.length,9);
 for(const path of paths){assert.match(path,/redraw-/);assert.ok(existsSync(new URL("../assets/"+path,import.meta.url)),path);}
});
test("projectiles are depth-occluded only by intersecting nearer actors",()=>{
 const f={x:400,y:380,z:0,hp:100,slot:1,bodyHeight:120};
 const p={x:400,y:350,z:40,radius:20,owner:{slot:0}};
 assert.ok(projectileBehindActor(p,[f]));
 assert.equal(projectileBehindActor({...p,y:405},[f]),false);
 assert.equal(projectileBehindActor({...p,x:600},[f]),false);
 assert.ok(sceneDepthOpacity(250)<sceneDepthOpacity(485));
});
