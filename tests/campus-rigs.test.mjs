import {readFile} from "node:fs/promises";
import {test} from "node:test";
import assert from "node:assert/strict";
import {pilotRigs} from "../deployment/duel/rig-review/pilot-rigs.mjs";
import {samplePose} from "../deployment/duel/rig-review/rig.mjs";

test("R05–R09 have distinct bind poses, move timing and suitable equipment",async()=>{
  const ids=["xuan","chi","min","wei","yun"];
  const bindSignatures=new Set();
  for(const character of ids){
    const {actions,fighter,target}=pilotRigs[character];
    assert.equal(Object.keys(actions).length,33);
    for(const [state,{ticks,key}] of Object.entries(actions)){
      for(let age=0;age<ticks;age++){
        const f=fighter(state,age);
        if(key)assert.equal(f.move.end,ticks);
        const pose=samplePose(0,target(f));
        assert.ok([...pose.tip,...pose.grip,...pose.front.ankle,...pose.back.ankle].every(Number.isFinite),state);
        bindSignatures.add(JSON.stringify(pose.bind));
      }
    }
    const url=new URL("../deployment/duel/rig-review/skins/"+character+"-equipment.json",import.meta.url);
    const manifest=JSON.parse(await readFile(url,"utf8"));
    if(character==="min")assert.match(manifest.label,/法書/);
    if(character==="wei")assert.equal(manifest.layers.length,2);
  }
  assert.equal(bindSignatures.size,5);
});
