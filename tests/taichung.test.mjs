import {clearMiaoli} from '../deployment/duel/training/chapter2-progress.mjs';
import {MIAOLI} from '../deployment/duel/training/miaoli.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameLoop} from '../deployment/duel/training/engine.mjs';
import {profiles} from '../deployment/duel/training/moves.mjs';
import {TAICHUNG,countyFoes} from '../deployment/duel/training/taichung.mjs';
import {clearTaichung,loadCampaignProgress,isTaichungUnlocked,markChapter2StageCleared} from '../deployment/duel/training/chapter2-progress.mjs';
import {Batch} from '../deployment/duel/astra/batch.mjs';
import {Scene} from '../deployment/duel/astra/build/three.module.min.js';
import {actor} from '../deployment/duel/astra/actors.mjs';
import {cityShot,cityStrike} from '../deployment/duel/astra/taichung-creatures.mjs';
const idle={x:0,y:0,held:{}};
const play=i=>new GameLoop('xiang',{mode:'solo',chapter:4,stageIndex:i});
test('Miaoli save unlocks the station only, prevents skipping chapters or the march to Dajia',()=>{
  let data;
  const storage={getItem:()=>data,setItem:(key,v)=>{data=v}};
  assert.equal(isTaichungUnlocked(0,loadCampaignProgress(storage)),false);
  assert.equal(markChapter2StageCleared('ch2_stage06',storage).ch3Unlocked,true);
  assert.equal(isTaichungUnlocked(0,loadCampaignProgress(storage)),false);
  for(const stage of MIAOLI)clearMiaoli(stage.id,storage);
  assert.deepEqual(clearTaichung(TAICHUNG[5].id,storage).ch4ClearedStages,[]);
  for(const stage of TAICHUNG){
    assert.ok(isTaichungUnlocked(stage.index,loadCampaignProgress(storage)));
    assert.ok(!isTaichungUnlocked(stage.index+1,loadCampaignProgress(storage)));
    clearTaichung(stage.id,storage);clearTaichung(stage.id,storage);
  }
  assert.deepEqual(loadCampaignProgress(storage).ch4ClearedStages,TAICHUNG.map(s=>s.id));
  assert.ok(loadCampaignProgress(storage).ch2Completed);
});
test('every Taichung miniature executes its own ability and can hit a stationary player',()=>{
  const b=new Batch(new Scene(),true);
  for(const s of TAICHUNG){
    const game=play(s.index),[hero,enemy]=game.players;
    assert.equal(game.map,s.id);
    assert.ok(profiles[enemy.id].encounterOnly);
    game.players.splice(2);
    let special=false,projectile=false,slowed=false;
    for(let i=0;i<700;i++){
      game.step(idle);
      slowed ||= hero.slowUntil>game.tick;
      if(!enemy.move)continue;
      special ||= enemy.moveKey.startsWith('skill');
      if(i%7)continue;
      b.reset();actor(b,enemy,i/60,0,0,0,1);cityStrike(b,enemy,i/60,0,0,0);
      for(const p of game.projectiles)projectile ||= cityShot(b,p,i/60,0,0,0);
      assert.equal(b.depth,0);
      assert.ok(b.items.round.count+b.items.trim.count>0);
      for(const m of Object.values(b.items)){
        assert.ok(m.count<m.instanceMatrix.count);
        assert.ok(m.instanceMatrix.array.subarray(0,m.count*16).every(Number.isFinite));
      }
    }
    assert.ok(hero.hp<hero.maxHp&&special,enemy.id);
    if(enemy.id==='tc_tea')assert.ok(slowed);
    if(['tc_tea','tc_mask','tc_egret'].includes(enemy.id))assert.ok(projectile);
    for(const image of [s.thumb,countyFoes[enemy.id].assetRef+'.webp']){
      const bytes=readFileSync(new URL('../assets/'+image,import.meta.url));
      assert.equal(bytes.toString('ascii',8,12),'WEBP');
    }
  }
});
test('king crosses half once, uses drum blast, settles as chapter 4 without factory events',()=>{
 const g=play(5),king=g.players[1];
 king.hp=king.maxHp/2;
 const events=[];let festival=false;
 for(let j=0;j<580;j++){
   events.push(...g.step(idle));
   festival ||= king.move?.vfxKind==='festival'&&king.age>=king.move.start;
 }
 assert.ok(festival);
 assert.equal(events.filter(e=>e.kind==='boss-phase').length,1);
 assert.equal(g.fabEncounter,null);
 king.hp=0;
 assert.ok(g.step(idle).some(e=>e.kind==='chapter4-clear'));
 assert.equal(g.result,0);
});
