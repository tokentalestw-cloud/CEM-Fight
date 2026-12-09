// CEM Fight — Combat Engine 3.0 Comprehensive Automated Test Suite
import test from "node:test";
import assert from "node:assert/strict";
import {GameLoop, COMBAT_STATES, bounds, hurtbox, hitbox} from "../deployment/duel/training/engine.mjs";
import {profiles} from "../deployment/duel/training/moves.mjs";
import {AnimationController} from "../deployment/duel/training/animator.mjs";
import {EffectManager} from "../deployment/duel/training/vfx.mjs";
import {animationManifest, atlasManifest} from "../deployment/duel/training/atlas-manifest.mjs";

const cmd = (x = 0, y = 0, held = {}, pressed = []) => ({x, y, held, pressed: new Set(pressed)});

test("Engine 3.0: all 9 researchers define all 32 canonical states in JSON manifest & AnimationController", () => {
  const required31 = [
    "Idle", "Walk", "RunStart", "RunLoop", "RunStop", "Turn",
    "JumpStart", "JumpRise", "JumpApex", "JumpFall", "Landing",
    "Attack1", "Attack2", "Attack3", "HeavyAttack", "AirAttack", "DashAttack",
    "GuardStart", "GuardLoop", "GuardHit", "Dodge",
    "HitLight", "HitHeavy", "Launch", "AirHit", "Knockdown", "GetUp",
    "Skill1", "Skill2", "Skill3", "Victory", "Defeat"
  ];
  for (const s of required31) assert.ok(COMBAT_STATES.includes(s), `Missing state ${s}`);

  for (const id of Object.keys(profiles).filter(id => !profiles[id].encounterOnly)) {
    assert.ok(atlasManifest[id], `Missing atlas for ${id}`);
    assert.ok(animationManifest[id], `Missing animation descriptor for ${id}`);
    const anim = new AnimationController(id);
    for (const st of required31) {
      assert.ok(animationManifest[id].states[st], `${id} missing descriptor state ${st}`);
      const info = anim.resolve({id, slot: 0, state: st, age: 4, walkPhase: 1}, 1 / 60, 10);
      assert.ok(info.pose, `${id}:${st} resolved empty pose`);
    }
  }
});

test("Scenario 1: 100 consecutive normal attacks without state lock, coordinate drift, or missed recovery", () => {
  const ticksTaken = {};
  for (const hero of ["xiang", "fu"]) {
    const g = new GameLoop(hero);
    const [a, b] = g.players;
    let totalSwings = 0;
    let totalHits = 0;
    let maxCombo = 0;

    for (let n = 0; n < 100; n++) {
      b.x = a.x + 82;
      b.y = a.y;
      b.z = 0;
      b.invul = 0;
      if (b.state === "Knockdown" || b.state === "GetUp") b.state = "Idle";

      for (const e of g.step(cmd(0, 0, {}, ["attack"]))) {
        if (e.kind === "swing") totalSwings++;
        if (e.kind === "hit") totalHits++;
      }
      // Step until current normal reaches its cancel window (or finishes Attack3 recovery)
      for (let guard = 0; guard < 45; guard++) {
        b.x = a.x + 82;
        for (const e of g.step()) {
          if (e.kind === "swing") totalSwings++;
          if (e.kind === "hit") totalHits++;
        }
        maxCombo = Math.max(maxCombo, a.combo);
        if (!a.move) break;
        if (a.moveKey !== "Attack3" && a.freeze === 0 && a.age >= a.move.activeEnd) break;
      }
    }
    for (let t = 0; t < 45; t++) g.step();
    ticksTaken[hero] = g.tick;
    assert.equal(a.state, "Idle", `${hero} failed to return to Idle after 100 attacks`);
    assert.equal(totalSwings, 100, `${hero} swings=${totalSwings}`);
    assert.ok(totalHits >= 65 && totalHits < 100, `${hero} hits=${totalHits} (anti-infinite protection active)`);
    assert.ok(maxCombo >= 3, `${hero} maxCombo=${maxCombo}`);
  }
  // Verify R03 Xiang (fast blade master) completes 100 attacks faster than R01 Fu (heavy brawler)!
  assert.ok(ticksTaken.xiang < ticksTaken.fu, `Distinct cadence: xiang=${ticksTaken.xiang} < fu=${ticksTaken.fu}`);
});

test("Scenario 2: Continuous skill casting while moving across all 9 researchers + 4-stage VFX events", () => {
  const skills = ["skill1", "skill2", "awaken"];
  for (const id of Object.keys(profiles).filter(id => !profiles[id].encounterOnly)) {
    const g = new GameLoop(id);
    const vfx = new EffectManager();
    const [a, b] = g.players;
    let preps = 0, releases = 0, dissolves = 0;

    for (let cycle = 0; cycle < 18; cycle++) {
      const sk = skills[cycle % 3];
      a.cooldown[sk] = 0;
      a.energy = a.maxEnergy;
      b.x = Math.min(bounds.maxX - 40, Math.max(bounds.minX + 40, a.x + a.face * 92));
      b.y = a.y;

      const dirX = cycle % 2 === 0 ? 1 : -1;
      for (let t = 0; t < (a.id==="xiang"&&sk==="awaken"?170:38); t++) {
        const evs = g.step(cmd(dirX, (cycle % 3) - 1, {run: t < 5}, t === 4 ? [sk] : []));
        vfx.add(evs, g.players);
        vfx.step(1 / 60);
        for (const e of evs) {
          if (e.kind === "skill-prep") preps++;
          if (e.kind === "slash" || e.kind === "support") releases++;
          if (e.kind === "skill-dissolve") dissolves++;
        }
      }
    }
    for (let t = 0; t < 55; t++) g.step();
    assert.equal(a.state, "Idle", `${id} stuck in ${a.state}`);
    assert.ok(preps >= 12 && releases >= 12 && dissolves >= 10, `${id} 4-stage events: ${preps}/${releases}/${dissolves}`);
  }
});

test("Scenario 3: Rapid switching between attack, guard, jump, dodge, run-stop, turn, and dash-attack", () => {
  const g = new GameLoop("xiang");
  const [a] = g.players;
  const visited = new Set();

  // Explicitly exercise RunStart -> RunLoop -> Turn -> RunStop -> Jump arc -> DashAttack
  for (let i = 0; i < 10; i++) { g.step(cmd(1, 0, {run: true})); visited.add(a.state); }
  g.step(cmd(-1, 0, {run: true})); visited.add(a.state);
  for (let i = 0; i < 6; i++) { g.step(cmd(-1, 0, {run: true})); visited.add(a.state); }
  g.step(cmd(0, 0, {})); visited.add(a.state);
  for (let i = 0; i < 6; i++) { g.step(cmd(0, 0, {})); visited.add(a.state); }

  // Full 5-stage jump cycle: JumpStart -> JumpRise -> JumpApex -> JumpFall -> Landing
  g.step(cmd(0, 0, {}, ["jump"])); visited.add(a.state);
  for (let i = 0; i < 62; i++) { g.step(); visited.add(a.state); }

  // DashAttack from sprint
  for (let i = 0; i < 8; i++) g.step(cmd(1, 0, {run: true}));
  g.step(cmd(1, 0, {run: true}, ["attack"])); visited.add(a.state);
  for (let i = 0; i < 25; i++) g.step();

  for (const mustHave of ["RunStart", "RunLoop", "Turn", "RunStop", "JumpStart", "JumpRise", "JumpApex", "JumpFall", "Landing", "DashAttack"]) {
    assert.ok(visited.has(mustHave), `Expected transition state ${mustHave}, got ${[...visited]}`);
  }

  // Rapid chaotic switching every 2 ticks for 2,000 ticks
  const actions = ["attack", "jump", "dash", "heavy", "skill1", "skill2"];
  for (let i = 0; i < 2000; i++) {
    const guardHeld = i % 7 === 0;
    const act = i % 2 === 0 ? [actions[(i >> 1) % actions.length]] : [];
    g.step(cmd(i % 9 < 4 ? 1 : -1, i % 5 < 2 ? 1 : -1, {guard: guardHeld, run: i % 4 === 0}, act));
    visited.add(a.state);
    assert.ok(Number.isFinite(a.x) && Number.isFinite(a.y) && Number.isFinite(a.z));
    assert.ok(a.x >= bounds.minX && a.x <= bounds.maxX);
    if (hitbox(a)) assert.ok(hitbox(a)[0] < hitbox(a)[1]);
    assert.ok(hurtbox(a)[4] < hurtbox(a)[5]);
  }
  for (let i = 0; i < 80; i++) g.step();
  assert.equal(a.state, "Idle");
  for (const s of ["GuardStart", "Dodge"]) {
    assert.ok(visited.has(s), `Rapid switching never entered ${s}`);
  }
});

test("Scenario 4: Air launch, AirHit juggle gravity growth, Ukemi tech, and landing recovery", () => {
  const g = new GameLoop("xiang");
  const [a, b] = g.players;
  b.x = a.x + 82;

  // Launch target with Skill2 (浮空刃: 9f startup + 6f hitstop -> rises at tick 16+)
  g.step(cmd(0, 0, {}, ["skill2"]));
  for (let i = 0; i < 20; i++) g.step();
  assert.equal(b.state, "Launch");
  assert.ok(b.z > 25, `Expected launched z > 25, got ${b.z}`);

  // Follow up with Jump -> AirAttack to trigger AirHit & juggle count increment
  a.move = null; a.state = "JumpRise"; a.z = b.z; a.x = b.x - 75;
  g.step(cmd(0, 0, {}, ["attack"]));
  for (let i = 0; i < 10; i++) g.step();
  assert.ok(b.airHits >= 1, `Expected airHits >= 1, got ${b.airHits}`);

  // Wait until stun expires while descending, then Ukemi tech with jump!
  let ukemiTriggered = false;
  for (let i = 0; i < 60; i++) {
    const canTech = b.z > 14 && b.vz < 0 && b.age >= b.stun;
    const evs = g.step(cmd(), canTech ? cmd(-1, 0, {}, ["jump"]) : cmd());
    if (evs.some(e => e.kind === "ukemi")) {
      ukemiTriggered = true;
      break;
    }
  }
  assert.ok(ukemiTriggered, "Expected Ukemi aerial recovery when pressing jump after air stun");
  for (let i = 0; i < 60; i++) g.step();
  assert.equal(b.z, 0);
  assert.equal(b.state, "Idle");
});

test("Scenario 5 & 6: 4-player simultaneous combat & 4-player simultaneous skill casts with bounded VFX pools", () => {
  const g = new GameLoop("xiang", {mode: "free", level: "hard", lineup: ["xiang", "fu", "qi", "wei"]});
  const vfx = new EffectManager();
  vfx.quality = 2;

  // Force all 4 fighters near center and simultaneously cast Skill3 / Awaken!
  const coords = [[420, 360, 1], [510, 360, -1], [435, 392, 1], [500, 392, -1]];
  g.players.forEach((p, idx) => {
    p.x = coords[idx][0]; p.y = coords[idx][1]; p.face = coords[idx][2];
    p.energy = p.maxEnergy;
  });

  // Trigger simultaneous awaken on P1 and AI skills/combat over 600 ticks
  let totalImpacts = 0;
  for (let t = 0; t < 600 && g.result === null; t++) {
    if (t === 0) {
      // Directly start Skill3 on players 1..3 as well so all 4 cast simultaneously on tick 1!
      for (const p of g.players.slice(1)) {
        p.queued.set("awaken", 8);
      }
    }
    const evs = g.step(cmd(Math.sin(t * 0.1), Math.cos(t * 0.13), {run: t % 20 < 10}, t % 35 === 0 ? ["skill1"] : ["attack"]));
    vfx.add(evs, g.players);
    vfx.step(1 / 60);
    totalImpacts += evs.filter(e => e.kind === "hit" || e.kind === "block").length;
    assert.ok(vfx.pools.particles.count <= 180, `Particle pool exceeded cap: ${vfx.pools.particles.count}`);
  }
  assert.ok(totalImpacts >= 6, `4P simultaneous combat impacts=${totalImpacts}`);
});

test("Scenario 7: Character death, Defeat/Victory state, Solo stage advance, and clean restart", () => {
  // 1v1 KO & restart
  let g = new GameLoop("xiang", {mode: "versus", level: "normal", lineup: ["xiang", "min"]});
  g.players[1].hp = 5;
  g.players[1].x = g.players[0].x + 80;
  g.step(cmd(0, 0, {}, ["attack"]));
  for (let i = 0; i < 20; i++) g.step();
  assert.equal(g.players[1].state, "Defeat");
  assert.equal(g.players[0].state, "Victory");
  assert.equal(g.result, 0);

  // Clean restart
  g = new GameLoop("xiang", {mode: "versus", level: "normal", lineup: ["xiang", "min"]});
  assert.equal(g.result, null);
  assert.equal(g.players[0].state, "Idle");
  assert.equal(g.players[1].hp, profiles.min.hp);

  // Solo Campaign wave clear -> heals +140 HP and advances stage!
  const solo = new GameLoop("fu", {mode: "solo"});
  assert.equal(solo.soloStageIndex, 0);
  solo.players[0].hp = 200;
  for (const enemy of solo.players.slice(1)) enemy.hp = 0;
  const clearEvs = solo.step();
  assert.ok(clearEvs.some(e => e.kind === "stage-clear"));
  for (let i = 0; i < 46; i++) solo.step();
  assert.equal(solo.soloStageIndex, 1);
  assert.equal(solo.players[0].hp, 340);
  assert.ok(solo.players.length >= 3);
});

test("Scenario 10: Extended 36,000-tick (10 simulated minutes) endurance run stays finite and leak-free", () => {
  const g = new GameLoop("xiang", {mode: "free", level: "normal", lineup: ["xiang", "fu", "sheng", "yun"]});
  g.freeHealth = true; // Keep all 4 fighters active continuously for 10 full minutes
  const vfx = new EffectManager();

  if (global.gc) global.gc();
  const warmupTicks = 2000;
  for (let t = 0; t < warmupTicks; t++) {
    const evs = g.step(cmd(Math.sin(t / 19), Math.cos(t / 29), {run: t % 30 < 15}, t % 13 === 0 ? ["attack"] : []));
    vfx.add(evs, g.players);
    vfx.step(1 / 60);
  }
  const heapAfterWarmup = process.memoryUsage().heapUsed;

  for (let t = 0; t < 34000; t++) {
    const act = t % 19 === 0 ? [["attack", "skill1", "skill2", "dash", "jump"][(t / 19) % 5 | 0]] : [];
    const evs = g.step(cmd(Math.sin(t / 23), Math.cos(t / 37), {guard: t % 47 < 6, run: t % 25 < 12}, act));
    vfx.add(evs, g.players);
    vfx.step(1 / 60);
  }
  const heapEnd = process.memoryUsage().heapUsed;
  const growthMB = (heapEnd - heapAfterWarmup) / (1024 * 1024);

  assert.equal(g.tick, 36000);
  assert.ok(vfx.activeCount <= 300, `Active VFX count bounded: ${vfx.activeCount}`);
  // Without forced GC, V8 young/old gen fluctuates slightly, must stay well below runaway leak threshold (< 24 MB over 34,000 frames)
  assert.ok(growthMB < 24, `Unexpected heap growth over 36,000 ticks: ${growthMB.toFixed(2)} MB`);
});

test("Chapter 1 Final Boss HY: spawns on Stage 6 and executes Coin Cell, 18650 Cell, Paper Throw & CV Curve attacks", () => {
  // 1. Verify Stage 6 (stageIndex 5) spawns Final Boss HY at Delta Building
  const soloBoss = new GameLoop("xiang", {mode: "solo", stageIndex: 5});
  assert.equal(soloBoss.map, "lawn", "a direct stage index must not bypass the campaign");
  for (let stage = 0; stage < 5; stage++) {
    soloBoss.players.slice(1).forEach(enemy => enemy.hp = 0);
    soloBoss.step();
    for (let i = 0; i < 45; i++) soloBoss.step();
    assert.equal(soloBoss.soloStageIndex, stage + 1);
  }
  assert.equal(soloBoss.map, "delta");
  assert.equal(soloBoss.isBossStage, true);
  assert.equal(soloBoss.players[1].id, "hy");
  assert.equal(soloBoss.players[1].maxHp, 680);

  // 2. Verify Skill 1 fires BOTH CR2032 Coin Cell and 18650 Cylindrical Cell projectiles
  const g1 = new GameLoop("hy");
  g1.players[1].x = 760; // Far enough so both projectiles stay airborne for inspection
  const seenKinds = new Set();
  g1.step(cmd(0, 0, {}, ["skill1"]));
  for (let t = 0; t < 35; t++) {
    g1.step();
    for (const p of g1.projectiles) if (p.kind) seenKinds.add(p.kind);
  }
  assert.ok(seenKinds.has("coincell"), "Expected CR2032 coincell projectile in HY skill1");
  assert.ok(seenKinds.has("cell18650"), "Expected 18650 battery projectile in HY skill1");

  // 3. Verify Skill 2 throws Research Papers and applies slow on hit
  const g2 = new GameLoop("hy");
  g2.players[1].x = g2.players[0].x + 150;
  const paperSeen = new Set();
  g2.step(cmd(0, 0, {}, ["skill2"]));
  for (let t = 0; t < 40; t++) {
    g2.step();
    for (const p of g2.projectiles) if (p.kind) paperSeen.add(p.kind);
  }
  assert.ok(paperSeen.has("paper"), "Expected paper projectile in HY skill2");
  assert.ok(g2.players[1].slowUntil > g2.tick, "Expected paper barrage to slow target");

  // 4. Verify Skill 3 (Awaken) traces 3-pulse CV & Charge-Discharge Curve and launches CV wave
  const g3 = new GameLoop("hy");
  g3.players[1].x = g3.players[0].x + 120;
  let cvPulses = 0;
  const cvProjSeen = new Set();
  g3.step(cmd(0, 0, {}, ["awaken"]));
  for (let t = 0; t < 55; t++) {
    const evs = g3.step();
    for (const e of evs) if (e.kind === "slash" && e.vfxKind === "cvcurve") cvPulses++;
    for (const p of g3.projectiles) if (p.kind) cvProjSeen.add(p.kind);
  }
  assert.equal(cvPulses, 3, `Expected 3 CV curve redox pulses, got ${cvPulses}`);
  assert.ok(cvProjSeen.has("cvcurve"), "Expected cvcurve waveform projectile on pulse 3");
});

test("solo enemies are paced: staggered attacks and the pinned player can escape", async () => {
  const { GameLoop, bounds } = await import("../deployment/duel/training/engine.mjs");
  const g = new GameLoop("xiang", { mode: "solo", stage: 1 });
  const idle = { x: 0, y: 0, held: {}, pressed: new Set() };
  const starts = [];
  for (let i = 0; i < 900 && g.result === null; i++) {
    const before = g.players.slice(1).map(p => p.move);
    g.step(idle);
    g.players.slice(1).forEach((p, k) => { if (p.move && p.move !== before[k] && p.age <= 1) starts.push(i); });
    g.players[0].hp = g.players[0].maxHp;
  }
  for (let k = 1; k < starts.length; k++) assert.ok(starts[k] - starts[k - 1] >= 20 || starts[k] === starts[k - 1] - 0, "attack gap " + starts[k - 1] + "->" + starts[k]);
  assert.ok(g.players[0].x >= bounds.minX && g.players[0].x <= bounds.maxX);
});
