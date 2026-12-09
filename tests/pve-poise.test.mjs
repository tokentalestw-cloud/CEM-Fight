import test from "node:test";
import assert from "node:assert/strict";
import {GameLoop} from "../deployment/duel/training/engine.mjs";

const input = (...pressed) => ({x:0,y:0,held:{},pressed:new Set(pressed)});

function fixture(hero = "xiang", stageIndex = 0) {
  const game = new GameLoop(hero, {mode:"solo", chapter:2, stageIndex});
  game.skipBossIntro();
  const [player, enemy] = game.players;
  game.players.splice(2);
  enemy.hp = enemy.maxHp = 5000;
  enemy.aiAttackCooldown = 10000;
  return {game, player, enemy};
}

// Pin only the spacing; advancement, contact, damage and recovery use GameLoop.step.
function press({game, player, enemy}, command, ticks, depth = 0) {
  const events = [];
  for (let index = 0; index < ticks; index++) {
    Object.assign(player, {x:380,y:372});
    Object.assign(enemy, {x:450,y:372+depth});
    events.push(...game.step(index === 0 && command ? input(command) : input()));
  }
  return events;
}

test("three confirmed PvE attacks knock down a normal enemy and recover through protected GetUp", () => {
  const rig = fixture();
  const events = [];
  for (let i = 0; i < 3; i++) events.push(...press(rig,"attack",24));
  assert.equal(events.filter(e => e.kind === "hit").length,3);
  assert.equal(events.filter(e => e.poiseBreak).length,1);
  while (rig.enemy.state !== "Knockdown" && rig.game.tick < 200) press(rig,null,1);
  assert.equal(rig.enemy.state,"Knockdown");
  const downStart = rig.game.tick;
  const downHp = rig.enemy.hp;
  press(rig,"attack",24);
  assert.equal(rig.enemy.hp,downHp);
  assert.equal(rig.enemy.move,null);
  while (rig.enemy.state === "Knockdown" && rig.game.tick < 300) press(rig,null,1);
  assert.equal(rig.game.tick-downStart,90);
  assert.equal(rig.enemy.state,"GetUp");
  const getUpStart = rig.game.tick;
  while (rig.enemy.state === "GetUp" && rig.game.tick < 350) press(rig,null,1);
  assert.equal(rig.game.tick-getUpStart,21);
  assert.ok(rig.enemy.poiseImmuneUntil > rig.game.tick);
  press(rig,null,12);
  const postWake = press(rig,"attack",24);
  assert.equal(postWake.filter(e=>e.kind==="hit").length,1);
  assert.equal(rig.enemy.poiseHits.length,0);
});

test("misses, expired contacts and repeated pulses from one action cannot break PvE poise", () => {
  const missed = fixture();
  assert.equal(press(missed,"attack",32,110).filter(e=>e.kind==="hit").length,0);
  assert.equal(missed.enemy.poiseHits,undefined);
  assert.equal(press(missed,"attack",90).filter(e=>e.kind==="hit").length,1);
  assert.equal(press(missed,"attack",32).filter(e=>e.poiseBreak).length,0);
  assert.equal(missed.enemy.poiseHits.length,1);

  const multiple = fixture("fu");
  const events = press(multiple,"awaken",100);
  assert.ok(events.filter(e=>e.kind==="hit").length>1);
  assert.equal(events.filter(e=>e.poiseBreak).length,0);
  assert.equal(multiple.enemy.poiseHits.length,1);
});

test("heavyweight elites need five contacts and Boss takes stagger without launch or knockdown", () => {
  const elite = fixture();
  // Select the heavyweight already authored into the first stage's second wave.
  elite.game._spawnSoloStage(0,1);
  const heavy = elite.game.players.find(f=>f.poiseType==="elite");
  assert.ok(heavy);
  Object.assign(heavy,{hp:5000,maxHp:5000,aiAttackCooldown:10000});
  elite.game.players.splice(1,elite.game.players.length-1,heavy);
  elite.enemy=heavy;
  for(let i=0;i<4;i++) assert.equal(press(elite,"attack",24).some(e=>e.poiseBreak),false);
  assert.ok(press(elite,"attack",24).some(e=>e.poiseBreak&&e.knockdown));

  const boss = fixture("xiang",5);
  for(let i=0;i<5;i++) assert.equal(press(boss,"attack",24).some(e=>e.poiseBreak),false);
  const strike = press(boss,"attack",24).find(e=>e.poiseBreak);
  assert.ok(strike);
  assert.equal(strike.knockdown,false);
  assert.equal(boss.enemy.z,0);
});
