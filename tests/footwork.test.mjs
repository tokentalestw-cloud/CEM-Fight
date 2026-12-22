import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combatScale} from '../deployment/duel/astra/forward.mjs';
import {Footwork} from '../deployment/duel/astra/footwork.mjs';
import {profiles} from '../deployment/duel/training/moves.mjs';

const pose={scale:combatScale,run:true,wind:0,strike:0,slash:0,crouch:0};
for(const state of ['Walk','RunLoop']){
  test(state+' keeps each support foot still in scene space, with opposite arm leading',()=>{
    const gait=new Footwork();
    for(const side of [-1,1]){
      let origin;
      for(let i=0;i<=36;i++){
        const phase=i/100+(side<0?.5:0);
        gait.sample({state,walkPhase:phase*4},pose);
        const leg=gait.legs[side<0?0:1];
        const x=leg.dx+side*.125;
        const z=leg.dz*Math.cos(gait.yaw)-x*Math.sin(gait.yaw);
        const ground=z*pose.scale+phase*2;
        origin??=ground;
        assert.ok(Math.abs(ground-origin)<1e-6);
        assert.equal(leg.lift,0);
        if(i===0)assert.ok(gait.step*side<0);
      }
    }
  });
}
test('nine rigs maintain reachable legs and a seamless cycle at current, previous and showcase scales',()=>{
  for(const id of ['xiang','wei','fu','chi','qi','yun','sheng','min','xuan']){
    for(const scale of [combatScale,.9,1]){
      const gait=new Footwork();
      let start;
      for(let i=0;i<=120;i++){
        gait.sample({id,state:'RunLoop',walkPhase:i/30},{...pose,scale});
        for(const leg of gait.legs){
          const y=.451+.48*Math.cos(leg.knee);
          const drop=y*Math.cos(leg.roll)*Math.cos(leg.pitch)-.48*Math.sin(leg.knee)*Math.sin(leg.pitch);
          assert.ok(Math.abs(gait.height-drop-.15-leg.lift)<1e-6);
        }
        start??=gait.legs[0].pitch;
      }
      assert.ok(Math.abs(gait.legs[0].pitch-start)<1e-6);
    }
  }
});
test('windup to contact transfers weight, trailing coat pauses with attack age',()=>{
  const gait=new Footwork(), move=profiles.xiang.moves.Attack1;
  const f=Object.freeze({id:'xiang',state:'Attack1',move,age:move.start+4});
  gait.sample(f,{...pose,run:false,wind:1,slash:1});
  const start=gait.drive;
  gait.sample(f,{...pose,run:false,strike:1,slash:-1});
  assert.ok(gait.drive-start>.22 && gait.coat>.3);
  const atHit=JSON.stringify(gait);
  gait.sample(f,{...pose,run:false,strike:1,slash:-1});
  assert.equal(JSON.stringify(gait),atHit);
});
