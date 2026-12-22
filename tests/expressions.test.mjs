import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {expression} from '../deployment/duel/astra/expressions.mjs';
import {profiles} from '../deployment/duel/training/moves.mjs';

function face(state, age=0, extras={}, time=0) {
  const weights=[];
  const fighter=Object.freeze({state, age, move:profiles.xiang.moves[state], ...extras});
  expression(weights,fighter,time,{jump:state==='JumpRise'});
  return weights;
}

test('R03 shape keys use the same order as the shader and have real displacements',()=>{
  const file=readFileSync(new URL('../assets/researchers/xiang.glb',import.meta.url));
  const gltf=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)));
  const model=gltf.meshes.find(m=>m.extras?.targetNames);
  assert.deepEqual(model.extras.targetNames,['Focus','Blink','Kiai','Flinch']);
  const face=model.primitives.find(p=>gltf.materials[p.material].name.endsWith('portrait'));
  for(const t of face.targets) {
    const a=gltf.accessors[t.POSITION];
    assert.ok(a.max.some(v=>v>.0001)||a.min.some(v=>v<-.0001));
    assert.equal(a.count,gltf.accessors[face.attributes.POSITION].count);
  }
  const atlas=readFileSync(new URL('../assets/researchers/xiang-expressions.webp',import.meta.url));
  assert.equal(atlas.toString('ascii',8,12),'WEBP');
});

test('smile in roster and at victory, focused during combat and defense',()=>{
  assert.deepEqual(face('Idle',0,{showcase:true}),[0,0,0,0]);
  assert.deepEqual(face('Victory'),[0,0,0,0]);
  for(const s of ['Idle','Run','Guard','GuardHit'])assert.deepEqual(face(s),[1,0,0,0]);
});

test('blink offset depends on slot and never interrupts attacks or jumps',()=>{
  assert.equal(face('Idle',0,{slot:0},1.91)[1],1);
  assert.equal(face('Idle',0,{slot:1},1.91)[1],0);
  for(const s of ['Attack1','JumpRise','Guard','HitHeavy'])assert.equal(face(s,6,{},1.91)[1],0);
});

test('shout follows the active move and recovers without stale facial weights',()=>{
  for(const [state,m] of Object.entries(profiles.xiang.moves)){
    assert.ok(face(state,m.start)[2]>.8,state);
    assert.equal(face(state,m.end)[2],0,state);
    for(let t=0;t<=m.end;t++){
      const weights=face(state,t);
      assert.ok(weights.every(x=>x>=0 && x<=1));
      assert.equal(weights[0]+weights[2],1);
    }
  }
  assert.deepEqual(face('HitHeavy',2,{move:profiles.xiang.moves.Attack1}),[0,0,0,1]);
  assert.deepEqual(face('Knockdown',30),[0,0,0,1]);
  assert.deepEqual(face('GetUp',12),[1,0,0,0]);
});

for(const id of ['fu','sheng','qi','xuan','chi','min','wei','yun']){
  test(id+' uses articulated digits, independent portrait UVs and four live shape keys',()=>{
    const file=readFileSync(new URL('../assets/researchers/'+id+'.glb',import.meta.url));
    const doc=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)));
    const bones=doc.skins[0].joints.map(i=>doc.nodes[i].name);
    assert.equal(new Set(bones).size,47);
    for(const side of ['L','R'])for(const digit of ['Thumb','Index','Middle','Ring','Little']){
      for(let i=1;i<=(digit==='Thumb'?2:3);i++)assert.ok(bones.includes(digit+i+'_'+side));
    }
    const mesh=doc.meshes[0];
    assert.deepEqual(mesh.extras.targetNames,['Focus','Blink','Kiai','Flinch']);
    const face=mesh.primitives.find(p=>doc.materials[p.material].name.endsWith('portrait'));
    const n=doc.accessors[face.attributes.POSITION].count;
    assert.equal(doc.accessors[face.attributes.TEXCOORD_0].count,n);
    for(const target of face.targets){
      const a=doc.accessors[target.POSITION];
      assert.equal(a.count,n);
      assert.ok(a.max.some(v=>v>.0001)||a.min.some(v=>v<-.0001));
    }
    assert.ok(file.length<=3*1024*1024);
  });
}
