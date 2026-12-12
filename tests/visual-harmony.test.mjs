import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { CH2_STAGES, CH2_ENEMIES, CH2_BOSS_ZEPHYR_X } from "../deployment/duel/training/chapter2-data.mjs";
import { harmonyStages, stageHarmony } from "../deployment/duel/training/visual-harmony.mjs";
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
});

test("4.1 resolves twelve backdrops and adds five campus designs without modifying 4.0", async () => {
  const {harmony41Stages}=await import("../deployment/duel/training/visual-harmony.mjs");
  assert.equal(Object.keys(harmony41Stages).length,12);
  assert.equal(harmonyStages.lawn.backdrop,null);
  const enemyArt=new Set();
  for(const [stage,value] of Object.entries(harmony41Stages)){
    assert.equal(stageHarmony(stage,true,true),value);
    assert.ok(value.backdrop,stage);
    for(const path of [value.backdrop,value.foreground,...Object.values(value.enemies)]){
      if(path) assert.ok(existsSync(new URL("../assets/"+path,import.meta.url)),path);
    }
    for (const path of Object.values(value.enemies)) enemyArt.add(path);
  }
  assert.equal(enemyArt.size,26);
  assert.ok(existsSync(new URL("../assets/vfx/harmony-motion41.webp",import.meta.url)));
});

test("bamboo poses use the active window and keep presentation separate from poise", async () => {
  const {authoredEnemyPose,enemyPoseImages}=await import("../deployment/duel/training/enemy-pose41.mjs");
  const path="chapter2/enemies/harmony-bamboo-imp.webp";
  const attack={start:8,activeEnd:14};
  const poses=enemyPoseImages(path);
  assert.equal(poses.length,4);
  for (const pose of poses) assert.ok(existsSync(new URL("../assets/"+pose,import.meta.url)));
  assert.equal(authoredEnemyPose(path,"Attack1",7,attack),null);
  assert.ok(authoredEnemyPose(path,"Attack1",8,attack).image.endsWith("-attack.webp"));
  assert.equal(authoredEnemyPose(path,"Attack1",14,attack),null);
  assert.ok(authoredEnemyPose(path,"HitHeavy",0,attack).image.endsWith("-hit.webp"));
  assert.ok(authoredEnemyPose(path,"Knockdown",0,null).height<.5);
  assert.ok(authoredEnemyPose(path,"GetUp",0,null).image.endsWith("-rise.webp"));
});
