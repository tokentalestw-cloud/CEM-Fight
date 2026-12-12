import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { CH2_STAGES, CH2_ENEMIES, CH2_BOSS_ZEPHYR_X } from "../deployment/duel/training/chapter2-data.mjs";
import { harmonyStages, stageHarmony, chapter2EnemyArt, chapter2PaintedArt } from "../deployment/duel/training/visual-harmony.mjs";
import { soloWaveRoster } from "../deployment/duel/training/moves.mjs";

test("harmony covers both chapters and all newly registered art exists", () => {
  const campaign = [...soloWaveRoster.map(stage => stage.stage), ...CH2_STAGES.map(stage => stage.id)];
  assert.deepEqual(Object.keys(harmonyStages).sort(), campaign.sort());
  const newPaths = new Set();
  for (const [stage, palette] of Object.entries(harmonyStages)) {
    assert.equal(stageHarmony(stage,false), null);
    assert.equal(stageHarmony(stage,true),palette);
    assert.ok(palette.key===1 || palette.key===-1);
    for (const path of [palette.backdrop,...Object.values(palette.enemies)]) {
      if (!path) continue;
      assert.ok(existsSync(new URL("../assets/"+path,import.meta.url)),path);
      newPaths.add(path);
    }
  }
  assert.equal(newPaths.size,29);
  for (const enemy of Object.values(CH2_ENEMIES)) {
    const path = harmonyStages[enemy.stage].enemies[enemy.assetRef+".webp"];
    assert.ok(path?.endsWith(".webp"),enemy.id);
  }
  assert.ok(harmonyStages[CH2_BOSS_ZEPHYR_X.stage].enemies[CH2_BOSS_ZEPHYR_X.art]);
  assert.equal(Object.keys(chapter2PaintedArt).length,19);
  for(const enemy of Object.values(CH2_ENEMIES))assert.match(chapter2EnemyArt(enemy.assetRef+".webp"),/redraw-/);
  assert.match(chapter2EnemyArt(CH2_BOSS_ZEPHYR_X.art),/redraw-executive\.svg$/);
});

import { sampleActorLight } from "../deployment/duel/training/stage-light.mjs";

test("actor skill lighting is bounded, local and expires", () => {
  const wave={x:100,y:100,z:0,r1:80,color:"#ff8800",age:0,life:20};
  assert.deepEqual(sampleActorLight([],100,100),null);
  const near=sampleActorLight([wave],100,100);
  assert.equal(near.strength,.18);
  assert.deepEqual(near.rgb,[1,136/255,0]);
  assert.equal(sampleActorLight([wave],500,100),null);
  assert.equal(sampleActorLight([{...wave,age:20}],100,100),null);
  assert.ok(sampleActorLight([{...wave,age:10}],100,100).strength<near.strength);
  assert.equal(sampleActorLight([wave,...Array(8).fill({...wave,x:500})],100,100),null);
});

import { legacyBackdropGrade } from "../deployment/duel/training/visual-harmony.mjs";
test("legacy backdrop grading is restricted to four campus stages",()=>{
  for(const stage of ["lawn","cafeteria","materials","delta"]) assert.match(legacyBackdropGrade(stage),/^saturate\(/);
  for(const stage of ["library","plum","ch2_stage01","ch2_stage06","unknown"]) assert.equal(legacyBackdropGrade(stage),null);
});

test("legacy grade rejects inherited keys",()=>{for(const key of ["constructor","toString","__proto__"])assert.equal(legacyBackdropGrade(key),null);});
