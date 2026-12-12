import {test} from "node:test";
import assert from "node:assert/strict";
import {predictedOffset,smoothPosition} from "../deployment/duel/training/network-motion.mjs";
const fighter={hp:100,z:0,freeze:0,state:"Idle",immobilizedUntil:0};
const command={x:1,y:0};
const profile={speed:220,runSpeed:320};
const context={active:true,age:10,tick:20,rtt:80};
test("local display leads movement but stays bounded",()=>{
  assert.ok(predictedOffset(fighter,command,profile,context).x>0);
  assert.ok(predictedOffset(fighter,{...command,x:-1},profile,context).x<0);
  assert.ok(predictedOffset(fighter,{...command,run:true},profile,{...context,rtt:500}).x<=18);
  assert.deepEqual(predictedOffset(fighter,{x:0,y:0},profile,context),{x:0,y:0});
});
test("prediction never extends into combat, pause, stale snapshots or binds",()=>{
  for(const changes of [{state:"Skill1"},{state:"HitHeavy"},{z:5},{freeze:1},{immobilizedUntil:21},{hp:0}])
    assert.deepEqual(predictedOffset({...fighter,...changes},command,profile,context),{x:0,y:0});
  for(const changes of [{guard:true},{attack:true},{heavy:true},{skill:"skill2"},{dash:true},{jump:true}])
    assert.deepEqual(predictedOffset(fighter,{...command,...changes},profile,context),{x:0,y:0});
  for(const changes of [{active:false},{age:101}])
    assert.deepEqual(predictedOffset(fighter,command,profile,{...context,...changes}),{x:0,y:0});
});
test("remote correction converges and snaps teleports",()=>{
  const start={x:100,y:350,z:0},target={x:120,y:350,z:0};
  let p=start;
  for(let i=0;i<20;i++)p=smoothPosition(p,target,1/60);
  assert.ok(Math.abs(p.x-120)<.01);
  assert.deepEqual(smoothPosition(start,{...target,x:250},1/60),{...target,x:250});
  assert.equal(start.x,100);
});
