import {test} from "node:test";
import assert from "node:assert/strict";
import {GameLoop} from "../deployment/duel/training/engine.mjs";
import {loadCampaignProgress,markChapter1StageCleared,isChapter1StageUnlocked} from "../deployment/duel/training/chapter2-progress.mjs";
import {createBattleStats,recordBattleEvents,battleTime} from "../deployment/duel/training/battle-results.mjs";

test("chapter one starts at the chosen stage and clamps invalid bounds",()=>{
  for(let i=0;i<6;i++)assert.equal(new GameLoop("fu",{mode:"solo",chapter:1,allowChapter1StageSelect:true,stageIndex:i}).soloStageIndex,i);
  assert.equal(new GameLoop("fu",{mode:"solo",chapter:1,allowChapter1StageSelect:true,stageIndex:99}).soloStageIndex,5);
});
test("chapter one progress is sequential and preserves previous saves",()=>{
  const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  const initial=loadCampaignProgress(storage);
  assert.equal(isChapter1StageUnlocked(0,initial),true);
  assert.equal(isChapter1StageUnlocked(1,initial),false);
  const next=markChapter1StageCleared(0,storage);
  assert.equal(isChapter1StageUnlocked(1,next),true);
  assert.equal(isChapter1StageUnlocked(2,next),false);
  assert.deepEqual(markChapter1StageCleared(0,storage).ch1ClearedStages,[0]);
  assert.equal(isChapter1StageUnlocked(5,{ch1Cleared:true}),true);
});
test("settlement accounts for both players and avoids double-counting skill prep",()=>{
  const stats=createBattleStats();
  recordBattleEvents(stats,[
    {kind:"skill-prep",sourceSlot:0,move:"awaken"},
    {kind:"swing",sourceSlot:0,move:"awaken"},
    {kind:"swing",sourceSlot:0,move:"Attack1"},
    {kind:"hit",sourceSlot:0,targetSlot:1,amount:20,combo:3},
    {kind:"block",sourceSlot:1,targetSlot:0,amount:4},
    {kind:"reaction",sourceSlot:1,targetSlot:0,amount:6},
    {kind:"hit",sourceSlot:1,targetSlot:2,amount:500},
    {kind:"evade",targetSlot:0}
  ]);
  assert.deepEqual([stats.skills,stats.ultimate,stats.attacks,stats.damageDealt,stats.damageTaken,stats.hits,stats.guards,stats.evades,stats.maxCombo],[1,1,1,20,10,1,1,1,3]);
  assert.equal(battleTime(3720),"1:02");
  const guest=createBattleStats();
  recordBattleEvents(guest,[{kind:"hit",sourceSlot:0,targetSlot:1,amount:15}],1);
  assert.equal(guest.damageTaken,15);
  assert.equal(guest.damageDealt,0);
});
