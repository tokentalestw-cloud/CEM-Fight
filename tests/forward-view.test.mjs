import test from 'node:test';
import assert from 'node:assert/strict';
import {forwardInput,combatScale} from '../deployment/duel/astra/forward.mjs';
import {CameraController} from '../deployment/duel/training/render.mjs';
import {World} from '../deployment/duel/astra/world.mjs';
import {GameLoop} from '../deployment/duel/training/engine.mjs';
import {PerspectiveCamera, Vector3} from '../deployment/duel/astra/build/three.module.min.js';

function fixture(aspect=16/9){
  return {camera:new PerspectiveCamera(46,aspect,.1,105),cam:new Vector3(),focus:new Vector3(),cine:0,reduced:true};
}
function frame(world,players,index){
  const p=players[index];
  World.prototype.track.call(world,players,p,1/60,world.camera.aspect,index);
  world.camera.updateMatrixWorld();
  return new Vector3((p.x-480)/48,p.z/48,(p.y-370)/48);
}

test('local keyboard and analog movement mirror on opposite teams, with combat buttons intact',()=>{
  const held={attack:true},pressed=new Set(['jump']);
  for(const slot of [0,1]){
    const sign=slot===0?1:-1;
    for(const [x,y] of [[0,-1],[0,1],[1,0],[-1,0],[.45,-.3]]){
      const result=forwardInput({x,y,held,pressed},slot);
      assert.ok(result.x===-sign*y && result.y===sign*x);
      assert.equal(held,result.held);assert.equal(pressed,result.pressed);
    }
  }
});

test('2D and debugging keep the original controls, including on WebGL loss',()=>{
  const input={read:()=>({x:1,y:0})};
  const view=lost=>({astra:{renderer:{getContext:()=>({isContextLost:()=>lost})}}});
  const read=(ctx,debug)=>CameraController.prototype.readInput.call(ctx,input,1,debug);
  for(const cmd of [read({}),read(view(true)),read(view(false),true)])assert.deepEqual(cmd,{x:1,y:0});
  assert.deepEqual(read(view(false)),{x:0,y:-1});
});

test('locked view stays on the local side on turnarounds, crossovers and map changes',()=>{
  for(const index of [0,1]){
    const g=new GameLoop('xiang',{mode:'duel'});
    const w=fixture(),hero=g.players[index],other=g.players[1-index];
    const initial=frame(w,g.players,index);
    const heading=w.camera.getWorldDirection(new Vector3());
    assert.ok((w.camera.position.x-initial.x)*(index?1:-1)>5);
    assert.ok(heading.x*(index?-1:1)>.7);
    hero.face*=-1;
    other.x=hero.x+hero.face*200;
    w.stageId='ch2_stage01';
    for(let j=0;j<90;j++){
      frame(w,g.players,index);
      assert.ok(heading.distanceTo(w.camera.getWorldDirection(new Vector3()))<1e-6);
    }
  }
});

test('training opening frame leaves space for controls and places the opponent ahead',()=>{
  for(const aspect of [4/3,16/9,932/430]){
    const g=new GameLoop('xiang'), w=fixture(aspect);
    const feet=frame(w,g.players,0), head=feet.clone();
    head.y+=2.27*combatScale;
    feet.project(w.camera);head.project(w.camera);
    const ratio=(head.y-feet.y)/2;
    assert.ok(ratio>.16 && ratio<.25);
    const oldHead=frame(w,g.players,0);
    oldHead.y+=2.27*.90;
    const prior=(oldHead.project(w.camera).y-feet.y)/2;
    assert.ok(ratio/prior>.88 && ratio/prior<.91);
    assert.ok(feet.y>-.55 && feet.y<-.12 && Math.abs(feet.x)<.2);
    const enemy=g.players[1];
    const target=new Vector3((enemy.x-480)/48,0,(enemy.y-370)/48).project(w.camera);
    assert.ok(target.y>feet.y && Math.abs(target.x)<.32);
  }
});

test('campus and district enemies shrink around the same foot anchor',async()=>{
  const {actor}=await import('../deployment/duel/astra/actors.mjs');
  const {Batch}=await import('../deployment/duel/astra/batch.mjs');
  const {Scene}=await import('../deployment/duel/astra/build/three.module.min.js');
  const batch=new Batch(new Scene(),true);
  function sample(f,scale){
    batch.reset();
    actor(batch,f,0,3,1,4,1.4,scale);
    return Object.values(batch.items).filter(item=>item.count).map(item=>item.instanceMatrix.array.slice(0,item.count*16));
  }
  for(const id of ['campus_dog','squirrel','bike_admin','hy','ch2_bamboo_imp','ch2_boss_zephyr_x']){
    const f={id,enemyArt:id,state:'Idle',age:0,hp:10};
    const original=sample(f,1), small=sample(f,combatScale);
    assert.ok(original.length>0);
    assert.equal(small.length,original.length);
    for(const [i,values] of original.entries()){
      assert.equal(values.length,small[i].length);
      for(let n=0;n<values.length;n++){
        const anchor=[3,1,4,1][n%16-12]??0;
        const expected=anchor+(values[n]-anchor)*combatScale;
        assert.ok(Math.abs(expected-small[i][n])<1e-5,id);
      }
    }
  }
});
