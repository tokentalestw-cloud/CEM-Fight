import assert from "node:assert/strict";
import {test} from "node:test";
import {actions,reviewFighter} from "../deployment/duel/rig-review/actions.mjs";
import {gaitPose,motionTarget,supportsReview} from "../deployment/duel/rig-review/locomotion.mjs";
import {samplePose} from "../deployment/duel/rig-review/rig.mjs";
import {profiles} from "../deployment/duel/training/moves.mjs";

test("R03 review selects every authored combat state and a reachable rig pose",()=>{
  for(const [state,clip] of Object.entries(actions)){
    if(clip.key)assert.equal(clip.ticks,profiles.xiang.moves[clip.key].end);
    for(let age=0;age<clip.ticks;age++){
      const f=reviewFighter(state,age);
      assert.ok(supportsReview(f),state);
      const pose=samplePose(0,motionTarget(f,.22));
      assert.ok(pose.front.reachable&&pose.back.reachable,state+" at "+age);
      assert.ok(pose.tip.every(Number.isFinite),state);
    }
  }
  assert.equal(supportsReview({...reviewFighter("Skill1",0),id:"fu"}),false);
  assert.equal(supportsReview({...reviewFighter("Idle",0),state:"UnknownState"}),false);
});

test("depth and diagonal support-foot offsets counter authoritative travel",()=>{
  const scale=.22;
  for(const [vx,vy] of [[0,160],[0,-160],[140,140],[-140,140]]){
    const speed=Math.hypot(vx,vy);
    const f=distance=>({vx,vy,face:vx<0?-1:1,walkPhase:distance/24});
    const a=gaitPose(f(5),scale).feet[0], b=gaitPose(f(15),scale).feet[0];
    assert.ok(Math.abs((b[0]-a[0])*scale+10*Math.abs(vx)/speed)<1e-8);
    assert.ok(Math.abs((b[1]-a[1])*scale+10*vy/speed)<1e-8);
  }
});

test("turn exchanges mirrored boot positions and holds ground coordinates during the transition",async()=>{
  const {createReviewMotion}=await import("../deployment/duel/rig-review/locomotion.mjs");
  const {atlasManifest}=await import("../deployment/duel/training/atlas-manifest.mjs");
  const pivot=785*atlasManifest.xiang.frames.action_main.pivot[0],scale=.23;
  const projection=(f,p)=>[p.front.ankle,p.back.ankle]
    .map(([x,y])=>[f.x+f.face*(x-pivot)*scale,f.y+y*scale]).sort((a,b)=>a[0]-b[0]);
  const animate=createReviewMotion();
  const before={...reviewFighter("RunLoop",2),x:370,y:375};
  const initial=projection(before,animate(before,scale));
  for(let age=0;age<4;age++){
    const turn={...reviewFighter("Turn",age),x:370-.75*age,y:375+age*.2,face:-1};
    projection(turn,animate(turn,scale)).forEach((point,i)=>
      point.forEach((value,j)=>assert.ok(Math.abs(value-initial[i][j])<1e-8)));
  }
});
