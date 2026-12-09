import test from "node:test";
import assert from "node:assert/strict";
import {amplifyUltimate} from "../deployment/duel/training/ultimate.mjs";
import {GameLoop,pushbox} from "../deployment/duel/training/engine.mjs";

test("ultimate amplification remains available and the new fire dragon hits along its forward path",()=>{
  const move=amplifyUltimate({damage:20,box:[-40,100,50,10,120],
    projectile:{damage:16,depth:50,radius:20,life:20}});
  assert.equal(move.damage,27);
  assert.deepEqual(move.box,[-52,130,68,10,120]);
  assert.deepEqual(move.projectile,{damage:22,depth:68,radius:25,life:25});
  const game = new GameLoop("fu");
  const [hero,enemy]=game.players;
  Object.assign(hero,{x:335,y:372});
  Object.assign(enemy,{x:540,y:390});
  game.step({x:0,y:0,held:{},pressed:new Set(["awaken"])});
  const events=[];
  for (let i=0;i<110;i++) events.push(...game.step());
  assert.ok(events.some(e=>e.kind==="hit"&&e.move==="awaken"&&e.amount>0));
  assert.ok(Math.abs(pushbox(hero)[1]-pushbox(hero)[0]-52*2/3)<1e-6);
});
