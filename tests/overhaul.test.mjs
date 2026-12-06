import test from "node:test";
import assert from "node:assert/strict";
import {choosePose,attackAnchor,animationStates} from "../deployment/duel/training/clips.mjs";
import {GameLoop,activePulse} from "../deployment/duel/training/engine.mjs";

test("each active pulse and its presentation share one fixed-tick clock",()=>{
  for(const facing of [-1,1]){
    const g=new GameLoop("xiang"),[a,b]=g.players;
    a.face=facing;b.y=454;a.y=300;
    const ticks=[];
    g.step({x:0,y:0,held:{},pressed:new Set(["awaken"])});
    for(let i=0;i<55;i++)for(const e of g.step())if(e.kind==="slash"){
      assert.equal(choosePose(a).stage,"active");
      assert.equal(choosePose(a).pulse,activePulse(a));
      assert.equal(choosePose(a).pose,"skill3-strike");
      assert.deepEqual([e.x,e.y,e.z],Object.values(attackAnchor(a)));
      assert.equal(e.face,facing);ticks.push(a.age);
    }
    assert.deepEqual(ticks,[11,21,30]);
  }
});

test("all documented states resolve an asset key and limited actors explicitly use existing art",()=>{
  for(const state of animationStates){
    assert.ok(choosePose({id:"xiang",state,age:20}).pose);
  }
  assert.equal(choosePose({id:"sheng",state:"Walk",age:7},true).pose,"idle");
  assert.notEqual(choosePose({id:"xiang",state:"Walk",age:0}).pose,choosePose({id:"xiang",state:"Walk",age:8}).pose);
});
