import {test} from "node:test";
import assert from "node:assert/strict";
import {pilotRigs} from "../deployment/duel/rig-review/pilot-rigs.mjs";
import {motionTarget} from "../deployment/duel/rig-review/locomotion.mjs";
import {actions,reviewFighter} from "../deployment/duel/rig-review/actions.mjs";
import {createLook,settleTarget,gazePitch} from "../deployment/duel/rig-review/follow-through.mjs";

test("head pitch follows the front opponent, ignores allies, holds during stop",()=>{
  const look=createLook();
  const f={face:1,x:20,y:320,z:0,state:"Idle",team:0,age:5};
  const foe={team:1,x:120,y:320,z:100,hp:10};
  const behind={...foe,x:0,z:0,y:450};
  const actors=[{...behind,team:0,x:25},behind,foe];
  assert.equal(gazePitch(f,actors),-.13);
  const angle=look(f,actors);
  assert.equal(angle,-.028);
  assert.equal(look(f,[]),angle);
  assert.ok(gazePitch({...f,face:-1},actors)>0);
  assert.equal(gazePitch(f,[{...foe,hp:0}]),0);
});

for(const id of ["xiang",...Object.keys(pilotRigs)]){
  test(id+" keeps all contact poses and ankle targets, eases first strike",()=>{
    const pilot=pilotRigs[id];
    const make=pilot?.fighter??reviewFighter;
    const target=pilot?.target??motionTarget;
    const pose=f=>settleTarget(f,target(f,.25),pilot,.25);
    for(const [state,clip] of Object.entries(pilot?.actions??actions)){
      if(!clip.key)continue;
      const m=make(state,0).move;
      for(let i=m.start;i<m.activeEnd;i++){
        const actor=make(state,i);
        assert.deepEqual(pose(actor),target(actor,.25));
      }
    }
    const age=make("Attack1",0).move.start;
    const prior=make("Attack1",age-1),hit=make("Attack1",age);
    const distance=p=>Math.hypot(...target(hit,.25).params.map((v,i)=>p.params[i]-v));
    assert.ok(distance(pose(prior))<distance(target(prior,.25)));
    for(const state of ["RunStart","Walk","RunLoop","RunStop","Idle"]){
      const actor=make(state,8);
      assert.deepEqual(pose(actor).feet,target(actor,.25).feet);
    }
  });
}

test("benchmark fighters close the wrist gap at contact and recovery",async()=>{
  const {samplePose}=await import("../deployment/duel/rig-review/rig.mjs");
  for(const id of ["xiang","fu","yun"]){
    const pilot=pilotRigs[id];
    const make=pilot?.fighter??reviewFighter;
    const target=pilot?.target??motionTarget;
    const {start,end}=make("Attack1",0).move;
    const grip=(tick,refine)=>{
      const actor=tick===end?make("Idle",0):make("Attack1",tick);
      const authored=target(actor,.25);
      return samplePose(0,refine?settleTarget(actor,authored,pilot,.25):authored).grip;
    };
    const gap=(tick,refine)=>{
      const from=grip(tick-1,refine),to=grip(tick,refine);
      return Math.hypot(to[0]-from[0],to[1]-from[1]);
    };
    for(const tick of [start,end])assert.ok(gap(tick,true)<gap(tick,false),id+" at "+tick);
  }
});
