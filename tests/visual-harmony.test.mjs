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
