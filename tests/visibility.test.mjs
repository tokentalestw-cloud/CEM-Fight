import test from 'node:test';
import assert from 'node:assert/strict';
import {arrangeBars} from '../deployment/duel/astra/visibility.mjs';
import {readFileSync} from 'node:fs';

const row=(x,top,depth)=>({x,top,bottom:top+72,width:16,depth});
test('only the nearer intersecting opponent activates the cue, independent of local slot',()=>{
  const hero=row(480,200,.8),r=row(480,231,.7);
  for(const rows of [[hero,r],[r,hero]]){
    assert.equal(arrangeBars(rows,2,hero,440),true);
    assert.ok(Math.abs(r.barX-hero.x)>37);
    assert.equal(r.link,true);
  }
  r.depth=.9;
  assert.equal(arrangeBars([hero,r],2,hero,440),false);
  r.x=580;r.depth=.65;
  assert.equal(arrangeBars([hero,r],2,hero,440),false);
  assert.equal(r.link,false);
  r.x=480;r.top=290;
  assert.equal(arrangeBars([hero,r],2,hero,440),false);
});

test('stacked bars clear the silhouettes and leave a gap to their neighbours',()=>{
  const hero=row(465,195,.8);
  const rows=[hero,row(465,235,.72),row(466,153,.86),row(469,145,.88)];
  arrangeBars(rows,4,hero,440);
  for(const r of rows.slice(1)){
    assert.ok(r.barY>=88);
    for(const other of rows.filter(x=>x!==r)){
      assert.ok(Math.abs(r.barX-other.x)>=38||r.barY+7<=other.top||r.barY>=other.bottom);
      if(other!==hero)assert.ok(Math.abs(r.barX-other.barX)>=46 || Math.abs(r.barY-other.barY)>=9);
    }
  }
  // Reusing the pool next frame must ignore previously visible members.
  assert.equal(arrangeBars(rows,1,hero,440),false);
  assert.equal(arrangeBars(rows,0,null,440),false);
});

test('R03 GLB contains a complete, weighted finger chain for each digit',()=>{
  const file=readFileSync(new URL('../assets/researchers/xiang.glb',import.meta.url));
  const model=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)));
  const joints=model.skins[0].joints;
  assert.equal(joints.length,47);
  const binary=28+file.readUInt32LE(12);
  const weighted=new Set();
  for(const primitive of model.meshes[0].primitives){
    const attr=primitive.attributes;
    const indices=model.accessors[attr.JOINTS_0],weights=model.accessors[attr.WEIGHTS_0];
    const jView=model.bufferViews[indices.bufferView],wView=model.bufferViews[weights.bufferView];
    assert.equal(indices.componentType,5121);
    assert.equal(weights.componentType,5126);
    for(let i=0;i<indices.count;i++)for(let j=0;j<4;j++){
      const weight=file.readFloatLE(binary+(wView.byteOffset||0)+(weights.byteOffset||0)+i*(wView.byteStride||16)+j*4);
      if(weight>0)weighted.add(file[binary+(jView.byteOffset||0)+(indices.byteOffset||0)+i*(jView.byteStride||4)+j]);
    }
  }
  for(const side of ['L','R'])for(const digit of ['Thumb','Index','Middle','Ring','Little']){
    let parent=side==='R'?'Gear_R':'Hand_L';
    for(let i=1;i<=(digit==='Thumb'?2:3);i++){
      const name=digit+i+'_'+side;
      const index=model.nodes.findIndex(n=>n.name===name);
      assert.ok(model.nodes.find(n=>n.name===parent).children.includes(index),name);
      assert.ok(weighted.has(joints.indexOf(index)),name);
      parent=name;
    }
  }
});
