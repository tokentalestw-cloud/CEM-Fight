import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../deployment/duel/astra/build/three.module.min.js';
import {Specials} from '../deployment/duel/astra/specials.mjs';
import {moleculeRadius,pulseAge} from '../deployment/duel/astra/skill-motion.mjs';
import {GameLoop} from '../deployment/duel/training/engine.mjs';
import {profiles} from '../deployment/duel/training/moves.mjs';

const ids=['fu','sheng','xiang','qi','xuan','chi','min','wei','yun'];
const keys=['skill1','skill2','awaken'];
function fixture(){
  const art=new Specials(new T.Scene());
  // GPU uploads are covered in browser-skill-art. Check the CPU vertex stream
  // at every tick independently of WebGL, including atlas UVs and instance transforms.
  function finite(...args){
    if(!args.every(Number.isFinite))assert.fail('non-finite geometry '+args);
  }
  for(let i=1;i<=7;i++)art.layers.set('r0'+i,{
    mesh:{material:{uniforms:{density:{},key:{value:new T.Vector3()}}}},
    n:0,max:128,texture:{image:{width:1024,height:1024}},vertex:finite
  });
  art.solids={part:(_, ...args)=>finite(...args)};
  return art;
}
test('actual attack windows cue each reprise and the molecular burst',()=>{
  const m=profiles.yun.moves.awaken;
  const split=m.windows[1][0]-m.start;
  assert.ok(moleculeRadius(m,0,true)>moleculeRadius(m,split,true));
  assert.ok(moleculeRadius(m,split+9,true)>moleculeRadius(m,split,true));
  for(const id of ids)for(const k of keys){
    const move=profiles[id].moves[k];
    for(const [frame] of move.windows??[[move.start]]){
      assert.equal(pulseAge(move,frame),0);
      assert.equal(pulseAge(move,frame+1),1);
    }
  }
});
test('27 cast timelines, flights and contacts stay finite, deterministic and inside the batches',()=>{
  const art=fixture(),cam=new T.PerspectiveCamera();
  cam.position.set(-9,8,3);cam.lookAt(0,0,0);cam.updateMatrixWorld();
  for(const [side,low,reduced] of [[1,false,false],[-1,true,false],[1,true,true]]){
    for(const id of ids)for(const key of keys){
      const game=new GameLoop(id),control=new GameLoop(id);
      art.reset();
      let seen=false;
      for(let tick=0;tick<170;tick++){
        const command=()=>({x:0,y:0,held:{[key]:tick===0}});
        const events=game.step(command());control.step(command());
        const f=game.players[0];
        art.begin(cam,side,low,reduced);
        art.cast(f,f.age,0,0,0);
        for(const e of events)if(e.kind==='hit')art.hit(id,0,1,0,f.face,key==='awaken');
        for(const p of game.projectiles)art.shot(p,p.x/48,p.z/48,p.y/48);
        if(f.moveKey===key&&f.age>=f.move.start&&art.visibleArt(id))seen=true;
        art.sparks(1/60);
        assert.ok(art.ink.n<art.ink.max);
        for(const l of art.layers.values())assert.ok(l.n<l.max);
        for(const a of Object.values(art.ink.mesh.geometry.attributes)){
          if(!a.array.subarray(0,art.ink.n*4*a.itemSize).every(Number.isFinite))assert.fail(id+key+tick);
        }
      }
      assert.ok(seen,id+' '+key);
      assert.deepEqual(game.snapshot(),control.snapshot());
    }
  }
});
