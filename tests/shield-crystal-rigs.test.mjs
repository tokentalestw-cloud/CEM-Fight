import {readFile} from "node:fs/promises";
import {test} from "node:test";
import assert from "node:assert/strict";
import {pilotRigs} from "../deployment/duel/rig-review/pilot-rigs.mjs";
import {attachmentTransforms,samplePose} from "../deployment/duel/rig-review/rig.mjs";

const manifest=async id=>JSON.parse(await readFile(new URL(
  "../deployment/duel/rig-review/skins/"+id+".json",import.meta.url),"utf8"));

test("R02 and R04 use separate bind poses, time their own moves and attach distinct equipment",async()=>{
  for(const [id,expected,targetSlot] of [["sheng",34,"blade"],["qi",33,"backHand"]]){
    const {actions,fighter,target}=pilotRigs[id];
    assert.equal(Object.keys(actions).length,expected);
    const equipment=await manifest(id+"-equipment");
    assert.equal(equipment.kind,"weapon");
    assert.deepEqual(equipment.layers.map(layer=>layer.slot),[targetSlot]);
    for(const [state,{ticks,key}] of Object.entries(actions)){
      for(let age=0;age<ticks;age++){
        const f=fighter(state,age);
        if(key)assert.equal(f.move.end,ticks);
        const pose=samplePose(0,target(f));
        const {point,rotation}=attachmentTransforms(pose)[targetSlot];
        assert.ok([...point,rotation].every(Number.isFinite),state+" "+age);
      }
    }
  }
  const impact=id=>{
    const {fighter,target}=pilotRigs[id];
    const f=fighter("Attack1",0);
    f.age=f.move.start;
    return samplePose(0,target(f));
  };
  assert.notDeepEqual(impact("sheng").bind,impact("qi").bind);
  assert.notDeepEqual(impact("sheng").grip,impact("qi").grip);
});
