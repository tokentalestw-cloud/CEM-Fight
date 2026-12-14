import test from 'node:test';
import assert from 'node:assert/strict';
import {GameLoop,bounds} from '../deployment/duel/training/engine.mjs';
import {World} from '../deployment/duel/astra/world.mjs';
import {Batch} from '../deployment/duel/astra/batch.mjs';
import {PerspectiveCamera,Vector3,Scene} from '../deployment/duel/astra/build/three.module.min.js';
import {labProjectile,labCast} from '../deployment/duel/astra/lab-effects.mjs';
import {actor} from '../deployment/duel/astra/actors.mjs';

const solo = stageIndex=>new GameLoop('xiang',{mode:'solo',stageIndex,allowChapter1StageSelect:true});
const corners=[bounds.minX,bounds.maxX].flatMap(x=>[bounds.minY,bounds.maxY].map(y=>({x,y})));

test('All four extended corners can be reached, held, exited and attacked by HY',()=>{
  for(const corner of corners){
    const g=new GameLoop('xiang');
    const f=g.players[0];
    const x=Math.sign(corner.x-480),y=Math.sign(corner.y-376);
    for(let i=0;i<350;i++)g.step({x,y,pressed:new Set(),held:{run:true}});
    assert.deepEqual({x:f.x,y:f.y},corner);
    for(let i=0;i<48;i++)g.step({x:-x,y:-y,pressed:new Set(),held:{}});
    assert.ok(Math.abs(f.x-corner.x)>32&&Math.abs(f.y-corner.y)>32);
    const boss=solo(5);
    const hero=Object.assign(boss.players[0],corner);
    for(let i=0;i<400&&hero.hp===hero.maxHp;i++)boss.step();
    assert.ok(hero.hp<hero.maxHp);
  }
});

test('Camera retains local fighter on wide, standard and tablet screens with full separation',()=>{
  for(const ratio of [844/390,16/9,4/3])for(const hero of corners)for(const orbitOffset of [-1,0,1]){
    const camera=new PerspectiveCamera(46,ratio,.1,105);
    const world={camera,focus:new Vector3(),cam:new Vector3(),stageId:'delta',cine:0,orbitOffset,reduced:true};
    const f={...hero,z:116,hp:1};
    World.prototype.track.call(world,[f,...corners.map(p=>({...p,hp:1}))],f,1/60,ratio);
    camera.updateMatrixWorld();
    for(const h of [0,2.31]){
      const pt=new Vector3((f.x-480)/48,f.z/48+h,(f.y-370)/48).project(camera);
      assert.ok(Math.abs(pt.x)<1&&Math.abs(pt.y)<1&&pt.z<1);
    }
  }
});

test('Unscripted HY AI casts both cells, marked papers and CV using real projectile coordinates',()=>{
  const g=solo(5),b=new Batch(new Scene(),true);
  const kinds=new Set();
  assert.equal(g.players[1].maxHp,680);
  for(let i=0;i<820;i++){
    g.step();
    const f=g.players[1];
    b.reset();
    actor(b,f,i/60,0,0,0,-1.57);
    assert.equal(b.items.professor.count,1);
    labCast(b,f,i/60,0,0,0);
    for(const p of g.projectiles){
      if(p.delay>0)continue;
      assert.ok(labProjectile(b,p,i/60,p.x/48,p.z/48,p.y/48));
      kinds.add(p.kind);
    }
    assert.equal(b.depth,0);
    for(const mesh of Object.values(b.items)){
      assert.ok(mesh.count<mesh.instanceMatrix.count);
      assert.ok(mesh.instanceMatrix.array.subarray(0,mesh.count*16).every(Number.isFinite));
    }
  }
  assert.deepEqual([...kinds].sort(),['cell18650','coincell','cvcurve','paper']);
});

import {profiles} from '../deployment/duel/training/moves.mjs';
import {districtCast,districtShot} from '../deployment/duel/astra/skills.mjs';

test('Second chapter projectile variants originate at physics centers in both directions, with a suited director',()=>{
  const b=new Batch(new Scene(),true);
  const kinds=new Set();
  for(const [id,profile] of Object.entries(profiles)){
    if(!id.startsWith('ch2_'))continue;
    for(const move of Object.values(profile.moves))for(const face of [-1,1]){
      const f={id,move,face,age:move.start,state:'Skill1',slot:1,enemyArt:id};
      b.reset();
      actor(b,f,.5,0,0,0,1);
      if(id==='ch2_boss_zephyr_x')assert.equal(b.items.coat.count,1);
      districtCast(b,f,.5,0,0,0);
      assert.equal(b.depth,0);
      for(const spec of move.projectiles??(move.projectile?[move.projectile]:[])){
        const {kind}=spec;
        kinds.add(kind);
        b.reset();
        assert.ok(districtShot(b,{kind,id,vx:face*spec.speed},.51,3,1,-2),kind);
        assert.equal(b.depth,0);
        let count=0;
        for(const mesh of Object.values(b.items)){
          for(let i=0;i<mesh.count;i++){
            const matrix=mesh.instanceMatrix.array.subarray(i*16,i*16+16);
            assert.ok(matrix.every(Number.isFinite));
            assert.ok(Math.hypot(matrix[12]-3,matrix[13]-1,matrix[14]+2)<1.6,kind);
            count++;
          }
        }
        assert.ok(count>1);
      }
    }
  }
  assert.equal(kinds.size,10);
});
