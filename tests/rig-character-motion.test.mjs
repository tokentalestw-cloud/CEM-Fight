import assert from "node:assert/strict";
import {test} from "node:test";
import {pilotRigs} from "../deployment/duel/rig-review/pilot-rigs.mjs";
import {samplePose} from "../deployment/duel/rig-review/rig.mjs";
import {motionStyle} from "../deployment/duel/rig-review/character-motion.mjs";
import {EffectManager} from "../deployment/duel/training/vfx.mjs";
import {signatures} from "../deployment/duel/training/signature-skills.mjs";

test("direction mirrors the planted gait and all pilot legs stay within reach",()=>{
  assert.equal(new Set(Object.values(motionStyle).map(style=>JSON.stringify(style))).size,9);
  for(const [id,pilot] of Object.entries(pilotRigs)){
    for(const face of [-1,1])for(const speed of [70,170,420])for(let i=0;i<96;i++){
      const f={...pilot.fighter("RunLoop",i),face,vx:face*speed*.7,vy:speed*.7,walkPhase:i/24};
      const target=pilot.target(f,.22);
      assert.deepEqual(target,pilot.target({...f,face:-face,vx:-f.vx},.22));
      const pose=samplePose(0,target);
      assert.ok(pose.front.reachable&&pose.back.reachable,id);
    }
  }
});

test("all 27 skill cues use their signature with bounded prep submissions and reduced flashing",()=>{
  const fx=new EffectManager();
  fx.quality=1;
  fx.reducedMotion=true;
  fx.flashEnabled=false;
  for(const id of Object.keys(motionStyle)){
    const moves=["skill1","skill2","awaken"];
    for(const [i,move] of moves.entries()){
      const event={kind:"skill-prep",id,move,x:50,y:80,z:16,face:-1};
      fx.pools.ribbons.clear();
      fx.rosterEffects.effects.clear();
      fx.add(Array(12).fill(event));
      if(id==="xiang"&&move==="awaken"){
        assert.equal(fx.pools.ribbons.count,0);
        fx.add([{...event,kind:"slash",vfxKind:"skyblade"}]);
        assert.equal(fx.pools.ribbons.count,0);
        continue;
      }
      if(fx.rosterEffects.effects.count){
        assert.equal(fx.rosterEffects.effects.count,10);
        assert.equal(fx.pools.ribbons.count,0);
        assert.ok(fx.rosterEffects.effects.active.every(item=>item.phase==="prepare"));
        fx.add([{...event,kind:"slash"}]);
        assert.equal(fx.rosterEffects.effects.active.at(-1).phase,"release");
        fx.step(1);
        assert.equal(fx.rosterEffects.effects.count,0);
        continue;
      }
      assert.equal(fx.pools.ribbons.count,6);
      assert.equal(fx.pools.ribbons.active[0].signature,signatures[id][i]);
      assert.equal(fx.pools.particles.count,0);
      fx.add([{...event,kind:"slash"}]);
      assert.equal(fx.cinematic,null);
      assert.equal(fx.pools.ribbons.active.at(-1).prep,false);
    }
  }
});

test("the upgraded fifteen moves have distinct active forms and bounded impact lifetimes",()=>{
  const fx=new EffectManager(), forms=new Set();
  for(const id of ["sheng","chi","min","wei","yun"]){
    for(const move of ["skill1","skill2","awaken"]){
      const cue={id,move,x:300,y:370,z:78,face:-1};
      for(const [kind,phase] of [["skill-prep","prepare"],["slash","release"],["hit","contact"],["block","guard"],["skill-dissolve","recover"]]){
        fx.add([{...cue,kind}]);
        const effect=fx.rosterEffects.effects.active.at(-1);
        assert.equal(effect.phase,phase);
        assert.equal(effect.face,-1);
        if(phase==="release")forms.add(effect.type);
      }
    }
  }
  assert.equal(forms.size,15);
  assert.equal(fx.rosterEffects.effects.count,24);
  fx.step(1);
  assert.equal(fx.rosterEffects.effects.count,0);
});

test("all twelve polished skills transfer weight without moving the planted foot anchors",async()=>{
  const {skillGesture}=await import("../deployment/duel/training/skill-motion.mjs");
  const {attackPose,reviewFighter,actions}=await import("../deployment/duel/rig-review/actions.mjs");
  const {skeleton}=await import("../deployment/duel/rig-review/rig.mjs");
  for(const id of ["fu","xiang","xuan","qi"])for(const state of ["Skill1","Skill2","Skill3"]){
    const pilot=pilotRigs[id];
    const clip=(pilot?.actions??actions)[state];
    let shifted=false;
    for(let age=0;age<clip.ticks;age++){
      const f=pilot?pilot.fighter(state,age):reviewFighter(state,age);
      const before=pilot?pilot.target(f,.22):{...attackPose(f),rig:skeleton};
      const params=skillGesture(f,before.params,before.feet,before.rig);
      const old=samplePose(0,before),pose=samplePose(0,{...before,params});
      assert.deepEqual(pose.front.ankle,old.front.ankle);
      assert.deepEqual(pose.back.ankle,old.back.ankle);
      assert.ok(!old.front.reachable || pose.front.reachable);
      assert.ok(!old.back.reachable || pose.back.reachable);
      shifted ||= params[0]!==before.params[0] || params[1]!==before.params[1];
    }
    assert.ok(shifted,id+" "+state);
  }
});
