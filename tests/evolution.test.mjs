import test from "node:test";
import assert from "node:assert/strict";
import {GameLoop,bounds} from "../deployment/duel/training/engine.mjs";
import {choosePose,swingSockets} from "../deployment/duel/training/clips.mjs";
import {profiles} from "../deployment/duel/training/moves.mjs";

test("at a side wall, the approach can change lanes instead of pushing depth input back",()=>{
  const g=new GameLoop("xiang",{mode:"duel",lineup:["xiang","fu"]});
  const [a,b]=g.players;
  Object.assign(a,{x:bounds.maxX-8,y:bounds.maxY-20});
  Object.assign(b,{x:bounds.maxX,y:bounds.maxY});
  for(let n=0;n<10;n++)g.step({x:0,y:1,held:{},pressed:new Set()});
  assert.ok(a.y>bounds.maxY-8);
  assert.equal(b.x,bounds.maxX);
  assert.ok(a.x<b.x-30);
});

for(const id of ["fu","xiang"])test(id+" weapon markers mirror and follow the authoritative release window",()=>{
  const move=profiles[id].moves.Attack1;
  const fighter={id,state:"Attack1",moveKey:"Attack1",move,x:350,y:370,z:0,face:1,age:move.start};
  const right=swingSockets(fighter),left=swingSockets({...fighter,face:-1});
  assert.ok(right&&left);
  assert.ok(Math.abs(right.to.x+left.to.x-700)<1e-8);
  assert.equal(right.to.z,left.to.z);
  assert.notEqual(right.from.x,right.to.x);
  assert.equal(choosePose(fighter).stage,"active");
  assert.equal(choosePose({...fighter,age:move.activeEnd}).stage,"recovery");
});
