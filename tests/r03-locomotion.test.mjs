import assert from "node:assert/strict";
import {test} from "node:test";
import {gaitPose,createReviewMotion,supportsReview} from "../deployment/duel/rig-review/locomotion.mjs";
import {samplePose,move,plantedFeet} from "../deployment/duel/rig-review/rig.mjs";

test("forward stance offsets world travel and walking/running feet remain reachable",()=>{
  const scale=.22;
  const footAt=distance=>gaitPose({vx:170,walkPhase:distance/24},scale).feet[0];
  assert.ok(Math.abs((footAt(15)[0]-footAt(5)[0])*scale+10)<1e-8);
  assert.equal(footAt(5)[1],footAt(15)[1]);
  for(const vx of [0,80,170,280,420])for(let i=0;i<80;i++){
    const p=samplePose(0,gaitPose({vx,walkPhase:i/24},scale));
    assert.ok(p.front.reachable&&p.back.reachable);
  }
});

test("attack reaches planted stance, then blends into the next gait",()=>{
  const advance=createReviewMotion(),scale=.22;
  const f={slot:0,id:"xiang",state:"RunLoop",moveKey:null,vx:220,walkPhase:.1,age:14};
  const running=advance(f,scale);
  const startup=advance({...f,state:"Attack1",moveKey:"Attack1",move,age:0},scale);
  assert.notDeepEqual(startup.front.ankle,running.front.ankle);
  const active=advance({...f,state:"Attack1",moveKey:"Attack1",move,age:5},scale);
  assert.deepEqual([active.front.ankle,active.back.ankle],plantedFeet);
  const exit=advance({...f,state:"Walk",age:0},scale);
  assert.deepEqual(exit.front.ankle,active.front.ankle);
  assert.notDeepEqual(advance({...f,state:"Walk",age:4},scale).front.ankle,exit.front.ankle);
  assert.ok(!supportsReview({...f,state:"Skill1"}));
  assert.ok(!supportsReview({...f,slot:1}));
});

test("turn holds the planted stance on entry and releases into the next stride",()=>{
  const advance=createReviewMotion(),scale=.22;
  const run={slot:0,id:"xiang",state:"RunLoop",vx:200,vy:0,face:1,x:100,y:100,walkPhase:.1,age:10};
  advance(run,scale);
  const flip={...run,state:"Turn",face:-1,vx:-200,age:0};
  const planted=advance(flip,scale);
  const held=advance({...flip,age:2},scale);
  assert.deepEqual(held.front.ankle,planted.front.ankle);
  const end={...flip,age:7,walkPhase:.55};
  const released=advance(end,scale);
  const expected=samplePose(0,gaitPose(end,scale));
  assert.deepEqual(released.front.ankle,expected.front.ankle);
  assert.deepEqual(released.back.ankle,expected.back.ankle);
  assert.deepEqual(advance({...end,state:"RunLoop",age:0},scale).front.ankle,released.front.ankle);
});
