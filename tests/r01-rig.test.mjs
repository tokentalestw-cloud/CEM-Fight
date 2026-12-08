import assert from "node:assert/strict";
import {test} from "node:test";
import {fuActions,fuFighter,fuSkeleton,fuTarget} from "../deployment/duel/rig-review/fu-rig.mjs";
import {attachmentTransforms,samplePose,skeleton} from "../deployment/duel/rig-review/rig.mjs";

test("R01 shares attachment slots with R03 while sampling its own bind pose and combat timing",()=>{
  assert.equal(Object.keys(fuActions).length,33);
  assert.notDeepEqual(fuSkeleton,skeleton);
  assert.ok(Math.hypot(fuSkeleton.tip[0]-fuSkeleton.grip[0],fuSkeleton.tip[1]-fuSkeleton.grip[1])<35);
  for(const [state,{key,ticks}] of Object.entries(fuActions)){
    for(let age=0;age<ticks;age++){
      const fighter=fuFighter(state,age);
      if(key)assert.equal(fighter.move.end,ticks);
      const pose=samplePose(0,fuTarget(fighter));
      assert.equal(pose.bind,fuSkeleton);
      for(const {point,rotation} of Object.values(attachmentTransforms(pose))){
        assert.ok([...point,rotation].every(Number.isFinite),state+" "+age);
      }
    }
  }
  const impacts=["Attack1","Attack2","Attack3","HeavyAttack","Skill2"].map(state=>{
    const fighter=fuFighter(state,0);
    fighter.age=fighter.move.start;
    return samplePose(0,fuTarget(fighter)).grip.join(",");
  });
  assert.equal(new Set(impacts).size,impacts.length);
});
