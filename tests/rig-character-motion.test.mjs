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
      fx.add(Array(12).fill(event));
      if(id==="xiang"&&move==="awaken"){
        assert.equal(fx.pools.ribbons.count,0);
        fx.add([{...event,kind:"slash",vfxKind:"skyblade"}]);
        assert.equal(fx.pools.ribbons.count,0);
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
