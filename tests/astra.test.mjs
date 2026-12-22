import test from 'node:test';
import assert from 'node:assert/strict';
import {GameLoop,FixedClock} from '../deployment/duel/training/engine.mjs';
import {CH2_ENEMIES} from '../deployment/duel/training/chapter2-data.mjs';
import {actor} from '../deployment/duel/astra/actors.mjs';
import {halo,castObject} from '../deployment/duel/astra/skills.mjs';
import {factoryWarnings} from '../deployment/duel/astra/encounter.mjs';
import {Batch} from '../deployment/duel/astra/batch.mjs';
import {Scene} from '../deployment/duel/astra/build/three.module.min.js';
import {cuts,next} from '../tools/astra/cuts.mjs';

const b=new Batch(new Scene(),true);
function check(){
  assert.equal(b.depth,0);
  for(const mesh of Object.values(b.items)){
    assert.ok(mesh.count<mesh.instanceMatrix.count);
    assert.ok(mesh.instanceMatrix.array.subarray(0,mesh.count*16).every(Number.isFinite));
  }
}
test('Offline slow motion changes only wall time',()=>{
  const clock=new FixedClock();let ticks=0;
  for(let i=0;i<=100;i++)clock.advance(i*10,()=>ticks++,.5);
  assert.equal(ticks,30);
});
test('Replay inputs produce a triple contact and a closing two-enemy launch',()=>{
  const hits=new Set(),targets=new Set(),states=new Set();
  for(const cut of cuts){
    const g=new GameLoop(cut.id,cut);
    for(let i=0;i<200;i++){
      for(const e of next(g,cut)){
        if(e.kind!=='hit'||e.sourceSlot!==0)continue;
        if(cut.id==='xiang')hits.add(e.move);
        if(cut.id==='fu'&&e.move==='awaken'&&e.knockdown)targets.add(e.targetSlot);
      }
      if(cut.id==='fu')for(const f of g.players.slice(1))states.add(f.state);
    }
  }
  for(const attack of ['Attack1','Attack2','Attack3','skill1','skill2','awaken'])assert.ok(hits.has(attack),attack);
  assert.ok(targets.size>=2);assert.ok(states.has('Launch'));assert.ok(states.has('Knockdown'));
});
test('All chapter 2 and campus rigs balance their joint stacks',()=>{
  for(const id of [...Object.keys(CH2_ENEMIES),'george','tr','ch2_boss_zephyr_x','hy','campus_dog','squirrel','bike_admin','strange_person']){
    b.reset();
    actor(b,{id,slot:1,state:'Walk',walkPhase:2,enemyArt:id},2,0,0,0,-1.57);
    check();
  }
  factoryWarnings(b,{tick:3,fabEncounter:{attack:{hitAt:13,zones:[{x:530,y:310,rx:51,ry:20,kind:'wafer'}]}}});
  check();
});
for(const id of ['xiang','fu','sheng','qi','xuan','chi','min','wei','yun']){
  test(id+' simulates and poses all three specials without changing combat data',()=>{
    for(const key of ['skill1','skill2','awaken']){
      const g=new GameLoop(id);
      let released=false;
      for(let i=0;i<178;i++){
        const events=g.step({x:0,y:0,held:{},pressed:new Set(i===0?[key]:[])});
        if(events.some(e=>e.kind==='slash'&&e.move===key))released=true;
        b.reset();
        for(const f of g.players){
          const coords=[f.x,f.y,f.z,f.hp,f.energy,f.age];
          actor(b,f,i/60,0,f.z/48,0,f.face);
          halo(b,f,i/60,i,0,0,0);
          assert.deepEqual([f.x,f.y,f.z,f.hp,f.energy,f.age],coords);
        }
        for(const p of g.projectiles)castObject(b,p,i/60,0,1,0,0x3388ff);
        if(i%6===0)check();
      }
      assert.ok(released,key);
    }
  });
}

test('Diorama meshes switch LOD reversibly and fit a full nine-character review',()=>{
  const trim=b.items.trim.geometry, surface=b.items.face.material;
  for(const low of [false,true,false]){
    b.lighting(low?{name:'preview'}:null);
    assert.equal(b.items.trim.geometry===trim,!low);
    assert.equal(b.items.face.material===surface,!low);
    b.reset();
    for(const [slot,id] of ['fu','sheng','xiang','qi','xuan','chi','min','wei','yun'].entries())
      actor(b,{id,state:'Idle',slot},1,slot,0,0,.28);
    assert.equal(b.items.face.count,9);
    assert.equal(b.items.coat.count,9);
    check();
  }
});

import {locations} from '../deployment/duel/astra/locations.mjs';
import {campus} from '../deployment/duel/astra/campus.mjs';
import {districtMotion} from '../deployment/duel/astra/districts.mjs';
import {Color} from '../deployment/duel/astra/build/three.module.min.js';

test('All twenty-four sites have different architecture and safe fixed-camera coordinates',()=>{
  const scene={background:new Color(),fog:{color:new Color()}};
  const sign={position:{set(){}},material:{map:{image:{getContext:()=>({fillText(){},fillRect(){},strokeRect(){}})}}}};
  const stage=new Batch(new Scene()),counts=new Set();
  for(const [id,[name,eye,focus]] of Object.entries(locations)){
    assert.ok(eye[1]>focus[1]&&eye[2]>focus[2],name);
    stage.reset();
    campus(stage,scene,id,sign);
    const meshes=Object.values(stage.items);
    counts.add(meshes.map(m=>m.count).join());
    assert.equal(stage.depth,0);
    for(const m of meshes){
      assert.ok(m.count<m.instanceMatrix.count,id);
      assert.ok(m.instanceMatrix.array.subarray(0,m.count*16).every(Number.isFinite),id);
    }
    b.reset();districtMotion(b,id,1.57);check();
  }
  assert.equal(counts.size,24);
});

test('Tailored surfaces remain finite across full and low detail swaps',()=>{
  const scene=new Batch(new Scene(),true);
  for(const lean of [false,true,false]){
    scene.lighting(lean?{name:'test'}:null);
    for(const mesh of Object.values(scene.items)){
      for(const attr of Object.values(mesh.geometry.attributes))assert.ok(attr.array.every(Number.isFinite));
    }
    scene.reset();
    actor(scene,{id:'fu',state:'Idle',slot:0},0,0,0,0,0);
    assert.equal(scene.items.shoe.count,6); // upper, midsole and tread on each foot
    assert.equal(scene.items.sleeve.count,4);
    assert.equal(scene.items.jogger.count,4);
  }
});

test('Roster identities stay independent during blink, hit and attack on both render paths',()=>{
  const scene=new Batch(new Scene(),true);
  const ids=['fu','sheng','xiang','qi','xuan','chi','min','wei','yun'];
  for(const lean of [false,true,false]){
    scene.lighting(lean?{name:'light'}:null);
    for(const [state,time,phase] of [['Idle',0,0],['Idle',4,1],['Guard',0,2],['HitStun',0,3]]){
      scene.reset();
      for(const id of ids)actor(scene,{id,state,slot:0},time,0,0,0,.523);
      const {face,badge,neck}=scene.items;
      assert.equal(scene.depth,0);
      assert.equal(face.count,9);
      assert.equal(neck.count,9);
      assert.equal(badge.count,19); // 18 sleeves and the crest on the front of the shield
      for(const [index,id] of ids.entries()){
        assert.equal(scene.items['hair_'+id].count,1);
        assert.equal(face.geometry.attributes.cell.getX(index),4*index+phase);
      }
    }
  }
});

test('Short and tall outfits turn and fall about a common foot origin without scaling physics',()=>{
  const rig=new Batch(new Scene(),true);
  for(const id of ['fu','sheng','xiang','qi','xuan','chi','min','wei','yun']){
    for(const state of ['Idle','Run','Guard','Knockdown','GetUp','HitStun','Launch']){
      const f=Object.freeze({id,state,age:6,slot:0,hp:200});
      const pose=yaw=>{
        rig.reset();actor(rig,f,0,0,0,0,yaw);
        assert.equal(rig.depth,0);
        const heights=[];
        for(const key of ['face','neck','shoe']){
          const part=rig.items[key];
          assert.ok(part.instanceMatrix.array.every(Number.isFinite));
          for(let i=0;i<part.count;i++)heights.push(part.instanceMatrix.array[16*i+13]);
        }
        return heights;
      };
      const left=pose(-Math.PI/2),right=pose(Math.PI/2);
      assert.deepEqual(left,right);
      if(state==='Idle'){
        assert.ok(left[0]>2&&left[0]<2.3);
        assert.ok(Math.abs(Math.min(...left.slice(2)))<.065);
      }
    }
  }
});
