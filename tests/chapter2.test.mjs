import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {GameLoop, bounds} from "../deployment/duel/training/engine.mjs";
import {profiles} from "../deployment/duel/training/moves.mjs";
import {
  CH2_STAGES, CH2_ENEMIES, CH2_BOSS_ZEPHYR_X, CH2_ASSET_MANIFEST, CH2_AI_TYPES
} from "../deployment/duel/training/chapter2-data.mjs";
import {
  loadCampaignProgress, markChapter1Cleared, markChapter2StageCleared, isChapter2StageUnlocked
} from "../deployment/duel/training/chapter2-progress.mjs";

const neutral = {x: 0, y: 0, held: {}, pressed: new Set()};
const rootDir = process.cwd();

test("Chapter 2 manifest, 6 stage backgrounds, Boss sprite & 18 enemies are complete and decoupled from playable roster", () => {
  assert.equal(CH2_STAGES.length, 6);
  assert.equal(Object.keys(CH2_ENEMIES).length, 18);
  assert.equal(Object.keys(CH2_AI_TYPES).length, 9);

  // All 6 stage backgrounds & Boss sprite exist on disk
  for (const stage of CH2_STAGES) {
    const rel = CH2_ASSET_MANIFEST.backgrounds[stage.id]?.main;
    assert.ok(rel, `missing bg manifest for ${stage.id}`);
    const full = path.join(rootDir, "assets", rel);
    assert.ok(fs.existsSync(full), `missing bg file ${full}`);
    assert.ok(fs.statSync(full).size > 10_000, `bg file too small: ${full}`);
  }
  const bossFile = path.join(rootDir, "assets", CH2_ASSET_MANIFEST.boss.ch2_boss_zephyr_x.sprite);
  assert.ok(fs.existsSync(bossFile), "missing Boss Zephyr-X WebP sprite");

  // Playable roster remains strictly the 9 researchers
  const playable = Object.keys(profiles).filter(id => !profiles[id].isBoss && !profiles[id].encounterOnly);
  assert.equal(playable.length, 9);
  for (const id of Object.keys(CH2_ENEMIES)) {
    assert.equal(profiles[id]?.encounterOnly, true, `${id} must be encounterOnly`);
  }
  assert.equal(profiles.ch2_boss_zephyr_x?.isBoss, true);
  assert.equal(profiles.ch2_boss_zephyr_x?.encounterOnly, true);
});

test("All 6 Chapter 2 stages spawn, run multi-wave combat, stay in bounds, and clear cleanly", () => {
  for (let s = 0; s < 5; s++) {
    const g = new GameLoop("xiang", {mode: "solo", chapter: 2, stageIndex: s});
    assert.equal(g.map, CH2_STAGES[s].id);
    assert.equal(g.soloWaveCount, CH2_STAGES[s].waves.length);

    let stageClearEvent = null;
    for (let w = 0; w < g.soloWaveCount; w++) {
      assert.equal(g.soloWaveIndex, w);
      assert.ok(g.players.length > 1, `stage ${s} wave ${w} must have enemies`);
      // Step 45 ticks to confirm AI movement & arena bounds
      for (let t = 0; t < 45; t++) {
        g.step(neutral);
        for (const p of g.players) {
          assert.ok(p.x >= bounds.minX && p.x <= bounds.maxX, `${p.id} out of X bounds`);
          assert.ok(p.y >= bounds.minY && p.y <= bounds.maxY, `${p.id} out of Y bounds`);
        }
      }
      // Defeat all enemies in current wave
      for (let i = 1; i < g.players.length; i++) g.players[i].hp = 0;
      const evs = g.step(neutral);
      const sc = evs.find(e => e.kind === "stage-clear");
      if (sc) stageClearEvent = sc;
      // Advance through wave transition
      for (let t = 0; t < 40; t++) g.step(neutral);
    }
    assert.ok(stageClearEvent, `stage ${CH2_STAGES[s].id} should emit stage-clear after final wave`);
    if (s === 4) {
      assert.ok(g.stageAscensionTicks > 0, "Stage 2-5 must trigger Ascension Outro before Stage 2-6");
    }
  }
});

test("Boss Zephyr-X: skippable intro, strict one-time 3-phase transitions, safe-zone protection & chapter completion", () => {
  const g = new GameLoop("xiang", {mode: "solo", chapter: 2, stageIndex: 5});
  assert.equal(g.map, "ch2_stage06");
  assert.equal(g.isBossStage, true);
  assert.ok(g.bossIntroTicks > 0, "Boss stage starts with intro");

  // Skip intro
  g.skipBossIntro();
  assert.equal(g.bossIntroTicks, 0);

  const hero = g.players[0];
  const boss = g.players[1];
  assert.equal(boss.id, CH2_BOSS_ZEPHYR_X.id);
  assert.equal(g.bossPhase, 1);

  // Trigger Phase 2 (<= 70%)
  boss.hp = Math.floor(boss.maxHp * 0.65);
  const evP2 = g.step(neutral);
  assert.equal(g.bossPhase, 2);
  assert.ok(evP2.some(e => e.kind === "boss-phase" && e.phase === 2));
  assert.ok(boss.shieldTicks > 0, "Phase 2 grants timed shield");

  // Verify Phase 2 does NOT double-trigger on subsequent ticks
  const evP2Again = g.step(neutral);
  assert.equal(evP2Again.some(e => e.kind === "boss-phase" && e.phase === 2), false);

  // Trigger Phase 3 (<= 30%)
  boss.hp = Math.floor(boss.maxHp * 0.25);
  const evP3 = g.step(neutral);
  assert.equal(g.bossPhase, 3);
  assert.ok(evP3.some(e => e.kind === "boss-phase" && e.phase === 3));

  // Verify Phase 3 does NOT double-trigger
  const evP3Again = g.step(neutral);
  assert.equal(evP3Again.some(e => e.kind === "boss-phase" && e.phase === 3), false);

  // Verify Phase 3 Cataclysm Safe Zone protects the player!
  boss.cooldown.awaken = 0;
  boss.aiAttackCooldown = 0;
  g.aiGlobalAttackCooldown = 0;
  // Force boss awaken cast via engine step when AI chooses awaken or directly set safe zone test
  let sawSafeZone = false;
  for (let t = 0; t < 240; t++) {
    hero.hp = hero.maxHp;
    g.step(neutral);
    if (g.activeSafeZone) {
      sawSafeZone = true;
      hero.x = g.activeSafeZone.x;
      hero.y = g.activeSafeZone.y;
      const hpBefore = hero.hp;
      for (let k = 0; k < 25; k++) g.step(neutral);
      assert.equal(hero.hp, hpBefore, "Player inside safe zone must take zero cataclysm damage");
      break;
    }
  }
  assert.ok(sawSafeZone, "Boss Phase 3 should spawn a safe zone telegraph");

  // Defeat Boss -> chapter2-clear
  boss.hp = 0;
  const evClear = g.step(neutral);
  assert.equal(g.bossDefeated, true);
  assert.equal(g.result, 0);
  assert.ok(evClear.some(e => e.kind === "chapter2-clear"));
});

test("Player defeat, stage retry cleanup, and backward-compatible progress persistence", () => {
  const g = new GameLoop("fu", {mode: "solo", chapter: 2, stageIndex: 2});
  g.players[0].hp = 0;
  g.step(neutral);
  assert.equal(g.result, 1);

  // Mock localStorage for progress persistence
  const store = new Map();
  const mockStorage = {
    getItem: k => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, String(v))
  };
  store.set("cem.ch1.cleared", "true");
  let prog = loadCampaignProgress(mockStorage);
  assert.equal(prog.ch1Cleared, true);
  assert.equal(isChapter2StageUnlocked(0, prog, false), true);
  assert.equal(isChapter2StageUnlocked(1, prog, false), false);
  assert.equal(isChapter2StageUnlocked(5, prog, true), true); // Beta Debug unlock

  prog = markChapter2StageCleared("ch2_stage01", mockStorage);
  assert.equal(isChapter2StageUnlocked(1, prog, false), true);

  prog = markChapter2StageCleared("ch2_stage06", mockStorage);
  assert.equal(prog.ch2Completed, true);
  assert.equal(prog.ch3Unlocked, true); // Future Chapter 3 hook

  prog = markChapter1Cleared(mockStorage);
  assert.equal(prog.ch1Cleared, true);
});
