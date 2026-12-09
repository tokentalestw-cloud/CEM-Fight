import assert from "node:assert/strict";
import {test} from "node:test";
import {groundContact} from "../deployment/duel/rig-review/ground-contact.mjs";
import {samplePose,settleGroundPose} from "../deployment/duel/rig-review/rig.mjs";
import {pilotRigs} from "../deployment/duel/rig-review/pilot-rigs.mjs";
import {reactionPose,reviewFighter} from "../deployment/duel/rig-review/actions.mjs";

const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
test("grounded recovery folds all nine rigs without disconnecting the knee or changing the weapon attachment",()=>{
  const pilots=[...Object.values(pilotRigs),{fighter:reviewFighter,target:reactionPose}];
  assert.equal(pilots.length,9);
  for(const pilot of pilots){
    for(const [state,age] of [["Knockdown",1],["Knockdown",20],["GetUp",6],["Defeat",12]]){
      const target=pilot.target(pilot.fighter(state,age));
      const pose={...samplePose(0,target),roll:target.roll};
      const settled=settleGroundPose(pose);
      assert.equal(settled.grip,pose.grip);
      assert.equal(settled.tip,pose.tip);
      for(const name of ["front","back"]){
        const {hip,knee,ankle,reachable}=settled[name];
        assert.ok(reachable);
        assert.ok(Math.abs(distance(hip,knee)-distance(pose.bind[name+"Hip"],pose.bind[name+"Knee"]))<.01);
        assert.ok(Math.abs(distance(knee,ankle)-distance(pose.bind[name+"Knee"],pose.bind[name+"Ankle"]))<.01);
      }
      const contact=groundContact(settled);
      assert.ok(Number.isFinite(contact.lift));
      assert.deepEqual([contact.x,contact.y],pose.root);
    }
  }
  assert.equal(groundContact(samplePose(0)).lift,0);
});
