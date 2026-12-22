import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameLoop} from '../deployment/duel/training/engine.mjs';
import {profiles} from '../deployment/duel/training/moves.mjs';
import {MIAOLI,locals} from '../deployment/duel/training/miaoli.mjs';
import {clearMiaoli,loadCampaignProgress,isMiaoliUnlocked,markChapter2StageCleared} from '../deployment/duel/training/chapter2-progress.mjs';
import {Batch} from '../deployment/duel/astra/batch.mjs';
import {Scene} from '../deployment/duel/astra/build/three.module.min.js';
import {actor} from '../deployment/duel/astra/actors.mjs';
import {localShot,localStrike} from '../deployment/duel/astra/miaoli-creatures.mjs';
const idle={x:0,y:0,held:{}};
const play=i=>new GameLoop('xiang',{mode:'solo',chapter:3,stageIndex:i});
test('existing Zephyr clear unlocks the coast only, no jumping directly to the king',()=>{
  let data;
  const storage={getItem:()=>data,setItem:(key,v)=>{data=v}};
  assert.equal(isMiaoliUnlocked(0,loadCampaignProgress(storage)),false);
  assert.equal(markChapter2StageCleared('ch2_stage06',storage).ch3Unlocked,true);
  assert.deepEqual(clearMiaoli(MIAOLI[5].id,storage).ch3ClearedStages,[]);
  for(const stage of MIAOLI){
    assert.ok(isMiaoliUnlocked(stage.index,loadCampaignProgress(storage)));
    assert.ok(!isMiaoliUnlocked(stage.index+1,loadCampaignProgress(storage)));
    clearMiaoli(stage.id,storage);clearMiaoli(stage.id,storage);
  }
  assert.deepEqual(loadCampaignProgress(storage).ch3ClearedStages,MIAOLI.map(s=>s.id));
  assert.ok(loadCampaignProgress(storage).ch2Completed);
});
test('every local miniature executes its own ability and can hit a stationary player',()=>{
  const b=new Batch(new Scene(),true);
  for(const s of MIAOLI){
    const game=play(s.index),[hero,enemy]=game.players;
    assert.equal(game.map,s.id);
    assert.ok(profiles[enemy.id].encounterOnly);
    game.players.splice(2);
    let special=false,projectile=false;
    for(let i=0;i<700;i++){
      game.step(idle);
      if(!enemy.move)continue;
      special ||= enemy.moveKey.startsWith('skill');
      if(i%7)continue;
      b.reset();actor(b,enemy,i/60,0,0,0,1);localStrike(b,enemy,i/60,0,0,0);
      for(const p of game.projectiles)projectile ||= localShot(b,p,i/60,0,0,0);
      assert.equal(b.depth,0);
      assert.ok(b.items.round.count+b.items.trim.count>0);
      for(const m of Object.values(b.items)){
        assert.ok(m.count<m.instanceMatrix.count);
        assert.ok(m.instanceMatrix.array.subarray(0,m.count*16).every(Number.isFinite));
      }
    }
    assert.ok(hero.hp<hero.maxHp&&special,enemy.id);
    if(['ml_bloom','ml_berry','ml_cat'].includes(enemy.id))assert.ok(projectile);
    for(const image of [s.thumb,locals[enemy.id].assetRef+'.webp']){
      const bytes=readFileSync(new URL('../assets/'+image,import.meta.url));
      assert.equal(bytes.toString('ascii',8,12),'WEBP');
    }
  }
});
test('king crosses half once, uses tungfall, settles as chapter 3 without factory events',()=>{
 const g=play(5),king=g.players[1];
 king.hp=king.maxHp/2;
 const events=[];let snow=false;
 for(let j=0;j<580;j++){
   events.push(...g.step(idle));
   snow ||= king.move?.vfxKind==='snow'&&king.age>=king.move.start;
 }
 assert.ok(snow);
 assert.equal(events.filter(e=>e.kind==='boss-phase').length,1);
 assert.equal(g.fabEncounter,null);
 king.hp=0;
 assert.ok(g.step(idle).some(e=>e.kind==='chapter3-clear'));
 assert.equal(g.result,0);
});
