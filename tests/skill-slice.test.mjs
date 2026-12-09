import test from "node:test";
import assert from "node:assert/strict";
import {GameLoop} from "../deployment/duel/training/engine.mjs";
import {profiles} from "../deployment/duel/training/moves.mjs";

const input=(key, held={}, x=0)=>({x,y:0,held,pressed:new Set(key?[key]:[])});
const duel=id=>{
  const game=new GameLoop(id,{mode:"duel",lineup:[id,"xiang"]});
  Object.assign(game.players[0],{x:380,y:372});
  Object.assign(game.players[1],{x:475,y:372});
  return game;
};
function cast(game,key,ticks=110) {
  const events=[];
  for(let i=0;i<ticks;i++)events.push(...game.step(input(i===0?key:null),input()));
  return events;
}

test("fire dragon collides three times with one bounded burn and expiring entities",()=>{
  const game=duel("fu");
  const events=cast(game,"awaken");
  assert.equal(events.filter(e=>e.kind==="hit"&&e.move==="awaken").length,3);
  assert.equal(events.filter(e=>e.kind==="reaction"&&e.name==="燃燒").length,3);
  assert.equal(game.projectiles.length,0);
  const empty=duel("fu");
  empty.players[1].y=462;
  assert.equal(cast(empty,"awaken").filter(e=>e.kind==="hit").length,0);
});

test("crystal bind blocks both control types, expires and grants immunity; barrier precedes detonation",()=>{
  const game=duel("qi");
  const [a,b]=game.players;
  cast(game,"skill1",17);
  assert.equal(b.bindKind,"crystal");
  assert.equal(b.bindArt,"prison");
  assert.ok(b.bindArtStart>0&&b.bindArtStart<=game.tick);
  assert.ok(b.bindImmuneUntil>b.immobilizedUntil);
  const x=b.x;
  while(game.tick+1<b.immobilizedUntil){
    game.step(input(),input("skill1",{},1));
    assert.equal(b.x,x);
    assert.equal(b.cooldown.skill1,0);
  }
  cast(game,null,80);
  assert.ok(game.tick>=b.immobilizedUntil);
  assert.equal(b.bindArt,null);
  assert.equal(b.bindArtStart,0);
  const ultimate=duel("qi");
  cast(ultimate,"awaken",40);
  assert.equal(ultimate.players[1].bindArt,"joints");
  assert.ok(ultimate.players[1].bindArtStart>0);
  const barrier=duel("qi");
  cast(barrier,"skill2",18);
  assert.ok(barrier.players[0].shieldUntil>barrier.tick);
  assert.equal(barrier.players[1].hp,profiles.xiang.hp);
  assert.ok(cast(barrier,null,40).some(e=>e.kind==="hit"&&e.move==="skill2"));
  assert.ok(a.cooldown.skill1>0);
});

test("plant decoy attracts nearby PvE opponents, expires and does not enter opponent list",()=>{
  const game=new GameLoop("xuan",{mode:"solo",chapter:2});
  Object.assign(game.players[0],{x:380,y:372});
  const enemy=game.players[1];
  Object.assign(enemy,{x:510,y:372,aiAttackCooldown:999});
  cast(game,"skill1",23);
  const decoy=game.props.find(p=>p.decoy);
  assert.ok(decoy?.hp>0);
  assert.equal(game.nearestOpponent(enemy),decoy);
  assert.equal(game.snapshot().props[0].owner,0);
  cast(game,null,290);
  assert.ok(!game.props.some(p=>p.decoy));
  const online=duel("xuan");
  cast(online,"skill1",23);
  assert.equal(online.nearestOpponent(online.players[1]),online.players[0]);
  const thorn=duel("xuan");
  const ground=cast(thorn,"skill2",70);
  assert.equal(ground.filter(e=>e.kind==="hit").length,1);
  assert.ok(thorn.players[1].slowUntil>thorn.tick);
  const roots=duel("xuan");
  assert.equal(cast(roots,"awaken").filter(e=>e.name==="根傷").length,3);
});
