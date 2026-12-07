import assert from "node:assert/strict";
import {test} from "node:test";
import {move,poseIndex,poses,samplePose,plantedFeet} from "../deployment/duel/rig-review/rig.mjs";
import {resolveMoveStage} from "../deployment/duel/training/clips.mjs";

test("ten poses follow the existing 4/2/4 Attack1 phase split",()=>{
  const visited=new Set();
  for(let age=0;age<move.end;age++){
    const slot=poseIndex(age);
    assert.equal(resolveMoveStage({move,age}).stage,slot<4?"startup":slot<6?"active":"recovery");
    visited.add(slot);
  }
  assert.deepEqual([...visited],Array.from({length:10},(_,index)=>index));
});

test("boots remain planted and joint lengths and sword attachment stay rigid",()=>{
  const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const measure=p=>[length(p.front.hip,p.front.knee),length(p.front.knee,p.front.ankle),
    length(p.back.hip,p.back.knee),length(p.back.knee,p.back.ankle),
    length(p.shoulder,p.elbow),length(p.elbow,p.grip),length(p.grip,p.tip)];
  const expected=measure(samplePose(4));
  for(let i=0;i<poses.length;i++){
    const p=samplePose(i);
    assert.ok(p.front.reachable&&p.back.reachable);
    assert.deepEqual([p.front.ankle,p.back.ankle],plantedFeet);
    measure(p).forEach((v,j)=>assert.ok(Math.abs(v-expected[j])<.01));
    assert.ok(Math.abs(length(p.grip,p.contact)/length(p.grip,p.tip)-.8)<1e-8);
  }
});
