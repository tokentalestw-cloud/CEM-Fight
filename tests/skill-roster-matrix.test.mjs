import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {test} from "node:test";
import {GameLoop} from "../deployment/duel/training/engine.mjs";
import {profiles} from "../deployment/duel/training/moves.mjs";

const ids=["fu","sheng","xiang","qi","xuan","chi","min","wei","yun"];
const skills=["skill1","skill2","awaken"];
const input=(skill)=>({x:0,y:0,held:{},pressed:skill?[skill]:[]});
const cases=ids.flatMap(id=>skills.map(skill=>({id,skill})));
test("27 skill commitments spend energy and emit active presentation in solo and training",()=>{
  for(const mode of ["solo","training"])for(const {id,skill} of cases){
    const game=new GameLoop(id,{mode});
    game.freeEnergy=false;
    game.freeHealth=false;
    const [hero]=game.players;
    const start=hero.energy;
    const events=game.step({...input(skill),pressed:new Set([skill])});
    assert.equal(hero.moveKey,skill,`${mode} ${id} ${skill}`);
    assert.ok(hero.energy<start&&hero.cooldown[skill]>0);
    for(let i=0;i<180;i++)events.push(...game.step());
    assert.ok(events.some(e=>(e.kind==="slash"||e.kind==="support")&&e.move===skill&&e.id===id),
      `${mode} ${id} ${skill} release`);
  }
});
test("27 skill commitments use the same timings and cleanup via the shared worker",()=>{
  const rooms=cases.map(({id,skill},i)=>({key:String(i),lineup:[id,"fu"],map:"lawn",inputs:[input(skill),input(null)]}));
  const requests=Array.from({length:234},(_,i)=>JSON.stringify(i===0?rooms:rooms.map(room=>({...room,inputs:[input(null),input(null)]}))));
  const worker=spawnSync(process.execPath,["deployment/duel-core.mjs"],{input:requests.join("\n")+"\n",maxBuffer:24*1024*1024});
  assert.equal(worker.status,0,worker.stderr.toString());
  const packets=worker.stdout.toString().trim().split("\n").map(line=>JSON.parse(line));
  for(const [i,{id,skill}] of cases.entries()){
    const start=packets[0][i].fighters[0];
    assert.equal(start.moveKey,skill);
    assert.ok(start.cooldowns[skill]>0&&start.energy<profiles[id].mp);
    assert.ok(packets.some(packet=>packet[i].events.some(e=>(e.kind==="slash"||e.kind==="support")&&e.move===skill&&e.id===id)));
    assert.equal(packets.at(-1)[i].projectiles.length,0);
  }
});

test("rewind restores position only and molecular field increases subsequent damage",()=>{
  const rewind=new GameLoop("min",{mode:"duel",lineup:["min","fu"]});
  const [min]=rewind.players;
  for(let i=0;i<60;i++)rewind.step({...input(null),pressed:new Set(),x:i<30?1:0});
  const last=min.x;
  min.hp-=40;const hp=min.hp;
  rewind.step({...input("skill2"),pressed:new Set(["skill2"])});
  const rewindEvents=[];
  for(let i=0;i<25;i++)rewindEvents.push(...rewind.step());
  const cue=rewindEvents.find(e=>e.kind==="support"&&e.move==="skill2");
  assert.ok(cue.artOrigin.x>cue.x+10);
  assert.ok(min.x<last-10);
  assert.equal(min.hp,hp);

  const field=new GameLoop("yun",{mode:"duel",lineup:["yun","fu"]});
  Object.assign(field.players[0],{x:420,y:370});
  Object.assign(field.players[1],{x:505,y:370});
  field.step({...input("skill2"),pressed:new Set(["skill2"])});
  for(let i=0;i<30;i++)field.step();
  assert.ok(field.players[1].defenseWeakUntil>field.tick);
});

test("counter wall answers once and the metal hand delivers a delayed slam",()=>{
  const wall=new GameLoop("sheng",{mode:"duel",lineup:["sheng","fu"]});
  const [shield,attacker]=wall.players;
  Object.assign(shield,{x:430,y:370,face:1});
  Object.assign(attacker,{x:514,y:370,face:-1});
  wall.step({...input(null),pressed:new Set(["skill2"])});
  for(let i=0;i<32;i++)wall.step();
  assert.ok(shield.counterWallUntil>wall.tick);
  const events=[];
  for(let i=0;i<65;i++){
    events.push(...wall.step({...input(null),pressed:new Set(),held:{guard:true}},
      {...input(null),pressed:new Set(i===9?["attack"]:[])}));
  }
  assert.equal(events.filter(e=>e.kind==="hit"&&e.sourceSlot===0).length,1);
  assert.equal(shield.counterWallUntil,0);
  const hand=new GameLoop("chi",{mode:"duel",lineup:["chi","fu"]});
  Object.assign(hand.players[0],{x:430,y:370,face:1});
  Object.assign(hand.players[1],{x:520,y:370,face:-1});
  const hits=[];
  for(let i=0;i<65;i++)hits.push(...hand.step({...input(null),pressed:new Set(i===0?["awaken"]:[])}));
  assert.equal(hits.filter(e=>e.kind==="hit"&&e.move==="awaken").length,2);
});
