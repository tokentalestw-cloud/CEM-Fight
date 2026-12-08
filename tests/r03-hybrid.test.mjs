import assert from "node:assert/strict";
import {test} from "node:test";
import {move,poseIndex,poses,samplePose,plantedFeet,layerManifest,seamRegions} from "../deployment/duel/rig-review/rig.mjs";
import {resolveMoveStage} from "../deployment/duel/training/clips.mjs";

test("ten poses follow the existing 4/2/4 Attack1 phase split",()=>{
  const visited=new Set();
  for(let age=0;age<move.end;age++){
    const slot=poseIndex(age);
    assert.equal(resolveMoveStage({move,age}).stage,slot<4?"startup":slot<6?"active":"recovery");
    visited.add(slot);
  }
  assert.deepEqual([...visited],Array.from({length:10},(_,index)=>index));
});

test("boots remain planted and joint lengths and sword attachment stay rigid",()=>{
  const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const measure=p=>[length(p.front.hip,p.front.knee),length(p.front.knee,p.front.ankle),
    length(p.back.hip,p.back.knee),length(p.back.knee,p.back.ankle),
    length(p.shoulder,p.elbow),length(p.elbow,p.grip),length(p.grip,p.tip)];
  const expected=measure(samplePose(4));
  for(let i=0;i<poses.length;i++){
    const p=samplePose(i);
    assert.ok(p.front.reachable&&p.back.reachable);
    assert.deepEqual([p.front.ankle,p.back.ankle],plantedFeet);
    measure(p).forEach((v,j)=>assert.ok(Math.abs(v-expected[j])<.01));
    assert.ok(Math.abs(length(p.grip,p.contact)/length(p.grip,p.tip)-.8)<1e-8);
  }
});

test("layer manifest agrees with render masks and approved source dimensions",async()=>{
  const {readFile}=await import("node:fs/promises");
  const manifest=JSON.parse(await readFile(new URL("../deployment/duel/rig-review/layered-assets.json",import.meta.url)));
  assert.deepEqual(manifest.layers,layerManifest());
  assert.equal(manifest.layers.length,15);
  const [width,height]=manifest.sourceSize;
  for(const {crop:[x,y,w,h],pivot,cropPivot} of manifest.layers){
    assert.ok(x>=0&&y>=0&&x+w<=width&&y+h<=height&&w>0&&h>0);
    assert.deepEqual(cropPivot,[pivot[0]-x,pivot[1]-y]);
  }
  assert.deepEqual(manifest.patches,seamRegions(samplePose(4)).map(({id,sourceRect,radii})=>({id,sourceRect,radii})));
});

test("coat seam tracks the pelvis with independently lagged rotation",()=>{
  const coatTurns=[];
  for(let i=0;i<poses.length;i++){
    const pose=samplePose(i);
    const regions=seamRegions(pose);
    const coat=regions.find(region=>region.id==="coatRoot");
    assert.deepEqual(coat.center,pose.root);
    assert.equal(coat.angle,pose.coat);
    coatTurns.push(coat.angle-pose.turn);
    assert.deepEqual(regions.find(region=>region.id==="grip").center,pose.grip);
  }
  assert.ok(coatTurns.some(value=>value<0)&&coatTurns.some(value=>value>0));
});
