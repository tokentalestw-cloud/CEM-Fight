import test from "node:test";
import assert from "node:assert/strict";
import {GameLoop} from "../deployment/duel/training/engine.mjs";

const cmd=(action=null,x=0,guard=false)=>({x,y:0,held:{guard},pressed:new Set(action?[action]:[])});

test("authoritative duel consumes both players' commands and never drives the remote fighter with AI",()=>{
  const game=new GameLoop("xiang",{mode:"duel",lineup:["xiang","fu"]});
  const [a,b]=game.players;
  const initial=b.x;
  for(let i=0;i<90;i++)game.step(cmd(),cmd());
  assert.equal(b.x,initial);
  for(let i=0;i<25;i++)game.step(cmd(null,1),cmd(null,-1));
  assert.ok(a.x>240&&b.x<initial);
  Object.assign(a,{x:370,y:376,face:1});Object.assign(b,{x:465,y:376,face:-1});
  game.step(cmd(),cmd("attack"));
  for(let i=0;i<20;i++)game.step(cmd(),cmd());
  assert.ok(a.hp<a.maxHp);
});

test("R02 timed guard opens a shield counter while ordinary guard does not",()=>{
  const game=new GameLoop("sheng",{mode:"duel",lineup:["sheng","xiang"]});
  const [shield,attacker]=game.players;
  Object.assign(shield,{x:400,y:376,face:1});Object.assign(attacker,{x:476,y:376,face:-1});
  game.step(cmd(),cmd("attack"));
  for(let i=0;i<3;i++)game.step(cmd(),cmd());
  for(let i=0;i<4&&shield.state!=="GuardHit";i++)game.step(cmd(null,0,true),cmd());
  assert.equal(shield.state,"GuardHit");
  game.step(cmd("attack",0,true),cmd());
  const trace=[];
  for(let i=0;i<25;i++)trace.push(...game.step(cmd(null,0,true),cmd()));
  assert.ok(trace.some(e=>e.kind==="hit"&&e.move==="guardCounter"));
  assert.equal(shield.shieldCounterUntil,0);
  const ordinary=new GameLoop("sheng",{mode:"duel",lineup:["sheng","xiang"]});
  const [guarded,other]=ordinary.players;
  Object.assign(guarded,{x:400,y:376,face:1});Object.assign(other,{x:476,y:376,face:-1});
  for(let i=0;i<10;i++)ordinary.step(cmd(null,0,true),cmd());
  ordinary.step(cmd(null,0,true),cmd("attack"));
  for(let i=0;i<9;i++)ordinary.step(cmd(null,0,true),cmd());
  assert.equal(guarded.state,"GuardHit");
  assert.equal(guarded.shieldCounterUntil,0);
});
