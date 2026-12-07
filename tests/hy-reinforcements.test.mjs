import test from "node:test";
import assert from "node:assert/strict";
import {GameLoop} from "../deployment/duel/training/engine.mjs";
import {profiles} from "../deployment/duel/training/moves.mjs";
import {signatures, skillIndex} from "../deployment/duel/training/signature-skills.mjs";
import {combat} from "../deployment/duel/training/tuning.mjs";

function reachBoss() {
  const game = new GameLoop("xiang", {mode:"solo", stageIndex:5});
  assert.equal(game.soloStageIndex, 0);
  for (let i = 0; i < 5; i++) {
    game.players.slice(1).forEach(f => {f.hp = 0; f.state = "Defeat";});
    assert.equal(game.step().some(e => e.kind === "stage-clear"), true);
    for (let n = 0; n < 45; n++) game.step();
  }
  assert.equal(game.players[1].id, "hy");
  return game;
}

test("HY summons both allies once at 20%, including lethal reaction, and they count for victory", () => {
  const game = reachBoss();
  const [hero, hy] = game.players;
  const threshold = Math.ceil(hy.maxHp / 5);
  hy.hp = threshold + 1;
  game.step();
  assert.equal(game.players.length, 2);
  game.pending.push({at: game.tick + 1, source:hero, target:hy, amount:9999});
  const events = game.step();
  assert.equal(hy.hp, threshold);
  assert.equal(events.filter(e => e.kind === "hy-reinforcements").length, 1);
  assert.deepEqual(game.players.slice(2).map(f => [f.id,f.hp,f.attackRecoveryMultiplier]), [["george",95,3],["tr",85,3]]);
  hy.hp = 0;hy.state = "Defeat";
  assert.equal(game.step().some(e => e.kind === "hy-reinforcements"), false);
  assert.equal(game.result, null);
  game.players.slice(2).forEach(f => {f.hp = 0; f.state = "Defeat";});
  game.step();
  assert.equal(game.result, 0);
});

for(const id of ["george","tr"]) test(id + " hits with a readable windup and triple recovery", () => {
  const game = reachBoss();
  const [hero,hy] = game.players;
  hy.hp = Math.floor(hy.maxHp * .2);
  game.step();
  hy.hp = 0;hy.state = "Defeat";
  const ally = game.players.find(f => f.id === id);
  const other = game.players.find(f => f.id !== id && f.slot > 1);
  other.hp = 0;other.state = "Defeat";
  Object.assign(ally,{x:600,y:376,aiAttackCooldown:0});
  Object.assign(hero,{x:490,y:376,invul:0,freeze:0});
  game.aiGlobalAttackCooldown = 0;
  assert.ok(game.step().some(e => e.kind === "skill-prep"));
  assert.equal(ally.aiAttackCooldown, combat.aiRecoveryTicks.normal * 3);
  let hit;
  for(let i = 0; i < 50 && !hit; i++) hit = game.step().find(e => e.kind === "hit" && e.source === id);
  assert.ok(hit);
  if(id === "george") assert.ok(hero.vx < -300);
  else {
    const move = {x:-1,y:0,held:{attack:true},pressed:new Set(["attack"])};
    const start = hero.x;
    assert.ok(hero.immobilizedUntil - game.tick >= 78);
    for(let i = 0; i < 65; i++) game.step(move);
    assert.equal(hero.x, start);
    for(let i = 0; i < 65; i++) game.step(move);
    assert.ok(hero.x < start);
  }
});

test("each of the 27 researcher specials has a distinct choreography and a damage or utility boost", () => {
  const kits = Object.keys(signatures).filter(id => !profiles[id].encounterOnly);
  const forms = kits.flatMap(id => Object.entries(skillIndex).map(([key,i]) => {
    const spec = signatures[id][i];
    assert.ok(spec[2] >= 1.2 && profiles[id].moves[key].damage >= 0);
    return spec.slice(0,2).join("/");
  }));
  assert.equal(forms.length, 27);
  assert.equal(new Set(forms).size, 27);
});
