import {test} from "node:test";
import assert from "node:assert/strict";
import {defaults,SkinManager,validateDefinition} from "../deployment/duel/rig-review/skins.mjs";
import {attachmentTransforms,samplePose} from "../deployment/duel/rig-review/rig.mjs";

const skin=(id,path)=>({id,kind:"skin",label:id,sources:{main:path},layers:[
  {id:"jacket",slot:"torso",source:"main",crop:[0,0,30,30],pivot:[10,15],order:1}
]});
const empty=(kind,id)=>({kind,id,label:id,sources:{},layers:[]});

test("skin manifests reject unsafe paths, invalid crops and unknown pivots",()=>{
  const valid=skin("test","r03-skins/test.png");
  assert.throws(()=>validateDefinition(skin("test","../private.png")),/PNG path/);
  assert.throws(()=>validateDefinition(valid,{main:[20,20]}),/attachment/);
  const bad=structuredClone(valid);
  bad.layers[0].slot="unknown";
  assert.throws(()=>validateDefinition(bad),/attachment/);
  bad.layers[0].slot="torso";
  bad.layers[0].mask=[[0,0],[0,35],[22,0]];
  assert.throws(()=>validateDefinition(bad),/mask/);
  const unsupported=structuredClone(valid);
  unsupported.bones=[{id:"cape",parent:"cape",offset:[0,0],factor:1,limit:10}];
  assert.throws(()=>validateDefinition(unsupported),/clothing bone/);
  assert.equal(validateDefinition(valid).id,"test");
});

test("skin selection discards stale asynchronous loads and evicts inactive textures",async()=>{
  const wardrobe=new SkinManager({budget:6400});
  const pictures={first:{width:40,height:40},second:{width:40,height:40},slow:{width:40,height:40}};
  let release;
  wardrobe.definition=async id=>id===defaults.weapon?empty("weapon",id)
    :id===defaults.accessory?empty("accessory",id):skin(id,id+".png");
  wardrobe.image=async path=>path==="slow.png"?new Promise(resolve=>{release=()=>resolve(pictures.slow);})
    :pictures[path.slice(0,-4)];
  await wardrobe.select({skin:"first"});
  const stale=wardrobe.select({skin:"slow"});
  while(!release)await Promise.resolve();
  assert.equal(await wardrobe.select({skin:"second"}),true);
  release();
  assert.equal(await stale,false);
  assert.equal(wardrobe.active.definitions[0].id,"second");
  assert.equal(wardrobe.memoryBytes,6400);
  assert.deepEqual([...wardrobe.images.keys()],["second.png"]);
});

test("weapon attachment and both shoe transforms are derived from the same skeleton for every skin",()=>{
  for(let index=0;index<10;index++){
    const pose=samplePose(index), slots=attachmentTransforms(pose);
    assert.deepEqual(slots.blade.point,slots.hand.point);
    assert.equal(slots.blade.rotation,pose.bladeAngle);
    assert.ok(Math.abs(slots.hand.rotation-slots.armLower.rotation)<=Math.PI/6+1e-9);
    assert.deepEqual(slots.frontBoot.point,pose.front.ankle);
    assert.deepEqual(slots.backBoot.point,pose.back.ankle);
  }
});
