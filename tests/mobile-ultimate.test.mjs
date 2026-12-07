import test from "node:test";
import assert from "node:assert/strict";
import {chooseTouchSkill} from "../deployment/duel/training/touch-skills.mjs";
import {amplifyUltimate} from "../deployment/duel/training/ultimate.mjs";
import {GameLoop,pushbox} from "../deployment/duel/training/engine.mjs";
import {profiles} from "../deployment/duel/training/moves.mjs";

test("the shared touch skill switches to a move that can actually be cast",()=>{
  const m=profiles.xiang.moves;
  assert.equal(chooseTouchSkill(m,{skill1:0,skill2:0},100),"skill1");
  assert.equal(chooseTouchSkill(m,{skill1:30,skill2:0},100),"skill2");
  assert.equal(chooseTouchSkill(m,{skill1:30,skill2:20},100),"skill2");
});
test("ultimate increases damage, melee depth and projectile size and reach",()=>{
  const move=amplifyUltimate({damage:20,box:[-40,100,50,10,120],
    projectile:{damage:16,depth:50,radius:20,life:20}});
  assert.equal(move.damage,27);
  assert.deepEqual(move.box,[-52,130,68,10,120]);
  assert.deepEqual(move.projectile,{damage:22,depth:68,radius:25,life:25});
  const game = new GameLoop("fu");
  const [hero,enemy]=game.players;
  Object.assign(hero,{x:335,y:372});
  Object.assign(enemy,{x:580,y:421});
  game.step({x:0,y:0,held:{},pressed:new Set(["awaken"])});
  const events=[];
  for (let i=0;i<40;i++) events.push(...game.step());
  assert.ok(events.some(e=>e.kind==="hit"&&e.move==="awaken"&&e.amount>=70));
  assert.ok(Math.abs(pushbox(hero)[1]-pushbox(hero)[0]-52*2/3)<1e-6);
});
