import test from "node:test";
import assert from "node:assert/strict";
import {GameLoop,hurtbox} from "../deployment/duel/training/engine.mjs";
import {hyBalance} from "../deployment/duel/training/moves.mjs";

function reach(stage) {
  const game = new GameLoop("xiang", {mode:"solo"});
  while(game.soloStageIndex < stage) {
    for (const enemy of game.players.slice(1)) Object.assign(enemy,{hp:0,state:"Defeat"});
    game.step();
    for (let i=0;i<45;i++) game.step();
  }
  return game;
}

function isolate(game,id,x) {
  const [hero] = game.players;
  const enemy = game.players.find(f=>f.id===id);
  for(const other of game.players.slice(1)) if(other!==enemy) Object.assign(other,{hp:0,state:"Defeat"});
  Object.assign(hero,{x:350,y:376,invul:0});
  Object.assign(enemy,{x,y:376,aiAttackCooldown:0});
  game.aiGlobalAttackCooldown=0;
  return [hero,enemy];
}

test("the five campus waves only contain the new enemies and the smaller squirrel",()=>{
  const expected=[
    ["松鼠","松鼠","校狗"],["校狗","校狗","松鼠"],["奇怪人物","奇怪人物","松鼠"],
    ["鎖腳踏車的管理員","奇怪人物","校狗"],["鎖腳踏車的管理員","鎖腳踏車的管理員","校狗","奇怪人物"]
  ];
  for(const [index,names] of expected.entries()) {
    const game=reach(index);
    assert.deepEqual(game.players.slice(1).map(f=>f.displayName),names);
    for(const squirrel of game.players.filter(f=>f.displayName==="松鼠")) {
      assert.ok(squirrel.visualScale<.5);
      assert.equal(hurtbox(squirrel)[5]-squirrel.z,62);
    }
  }
});

for (const [id,stage] of [["campus_dog",0],["strange_person",2]]) {
  test(id+" follows and only punches or bites when it closes the gap",()=>{
    const game=reach(stage),[hero,enemy]=isolate(game,id,540);
    const hp=hero.hp;
    for(let i=0;i<20;i++) game.step();
    assert.ok(enemy.x<540);
    assert.equal(hero.hp,hp);
    assert.equal(enemy.move,null);
    for(let i=0;i<190&&hero.hp===hp;i++) game.step();
    assert.ok(hero.hp<hp);
  });
}

test("manager locks the bicycle during windup, then throws one projectile that can hit",()=>{
  const game=reach(3),[hero,admin]=isolate(game,"bike_admin",546);
  const hp=hero.hp;
  for(let i=0;i<45;i++){game.step();assert.equal(game.projectiles.length,0);}
  assert.equal(admin.moveKey,"skill1");
  assert.equal(hero.hp,hp);
  for(let i=0;i<3;i++) game.step();
  assert.equal(game.projectiles.filter(p=>p.kind==="bicycle").length,1);
  for(let i=0;i<43;i++) game.step();
  assert.equal(hero.hp,hp-21);
});

test("HY has 680 HP and uses a longer post-attack window even during reinforcement phase",()=>{
  for(const low of [false,true]){
    const game=reach(5),[hero,boss]=isolate(game,"hy",535);
    assert.equal(boss.maxHp,680);
    if(low){boss.hp=136;game.step();}
    for(let i=0;i<70&&!boss.move;i++) game.step();
    assert.ok(boss.move);
    assert.equal(boss.aiAttackCooldown,low?hyBalance.phaseTwoRecovery:hyBalance.recovery);
  }
});
