import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {GameLoop} from '../deployment/duel/training/engine.mjs';
import {campusScript} from '../deployment/duel/training/campus-dialogue.mjs';
import {soloWaveRoster} from '../deployment/duel/training/moves.mjs';

const ids=['fu','sheng','xiang','qi','xuan','chi','min','wei','yun'];
test('six short intros pair each of nine researchers with a real opening opponent',()=>{
  const lab=new Set(),scripts=new Set();
  const exists=file=>assert.ok(existsSync(new URL('../assets/'+file,import.meta.url)),file);
  for(const id of ids){
    exists(id+'_portrait.png');
    for(const [stageIndex,stage] of soloWaveRoster.entries()){
      const g=new GameLoop(id,{mode:'solo',chapter:1,stageIndex,allowChapter1StageSelect:true});
      const before=g.snapshot(),story=campusScript(g);
      assert.ok(g.players.slice(1).some(f=>f.displayName.includes(story.name)));
      assert.equal(story.lines.length,3);
      assert.ok(story.lines.every(line=>line.length>0 && line.length<=24));
      assert.deepEqual(before,g.snapshot());
      if(id==='xiang')scripts.add(story.lines.join());
      if(stage.stage==='materials')lab.add(story.lines[1]);
      exists('harmony-'+stage.stage+'.webp');exists(story.portrait);
    }
  }
  assert.equal(lab.size,9);
  assert.equal(scripts.size,6);
});
test('campus dialogue is isolated from skirmishes, training and later chapters',()=>{
  for(const mode of ['training','duel','free','team'])
    assert.equal(campusScript({mode,chapter:1,map:'lawn'}),null);
  for(const chapter of [2,3,4])assert.equal(campusScript({mode:'solo',chapter,map:'lawn'}),null);
  assert.equal(campusScript({mode:'solo',chapter:1,map:'unknown'}),null);
});
