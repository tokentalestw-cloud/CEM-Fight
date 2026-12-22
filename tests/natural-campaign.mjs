import assert from "node:assert/strict";
import {GameLoop} from "../deployment/duel/training/engine.mjs";

// Only submits controller commands. Fighter HP, resources and coordinates are read-only.
function command(game) {
  const [hero,...enemies]=game.players;
  const targets=enemies.filter(f=>f.hp>0).sort((a,b)=>
    Math.hypot(a.x-hero.x,(a.y-hero.y)*2)-Math.hypot(b.x-hero.x,(b.y-hero.y)*2));
  const target=targets[0];
  const held={},pressed=new Set();
  if(!target)return {x:0,y:0,held,pressed};
  const dx=target.x-hero.x,dy=target.y-hero.y;
  const near=Math.abs(dx)<186&&Math.abs(dy)<50, aligned=Math.abs(dy)<24;
  const x=Math.abs(dx)>71?Math.sign(dx):0,y=Math.abs(dy)>8?Math.sign(dy):0;
  if(!hero.move&&near&&target.move&&target.age<target.move.activeEnd&&hero.face*dx>=0){
    held.guard=true;
  }else if(aligned&&Math.abs(dx)<176){
    if(!hero.cooldown.awaken&&hero.energy>=48)pressed.add("awaken");
    else if(!hero.cooldown.skill1&&hero.energy>=25)pressed.add("skill1");
    else if(!hero.cooldown.skill2&&hero.energy>=32)pressed.add("skill2");
    else if(Math.abs(dx)<115&&game.tick%4===0)pressed.add("attack");
  }
  return {x:!hero.move&&hero.face*dx<0?Math.sign(dx):x,y,held,pressed};
}

const chapter=process.argv.includes("--taichung")?4:process.argv.includes("--miaoli")?3:process.argv.includes("--chapter2")?2:1;
let winner;
for(const hero of chapter>=3?["xiang","fu","xuan"]:chapter===2?["xuan"]:["xiang","fu","sheng","wei"]){
 const game=new GameLoop(hero,{mode:"solo",chapter});
 const stages=[], waves=[], phases=[];
 let wave="";
 let last=-1;
 for(let i=0;i<(chapter>=2?90000:36000)&&game.result===null;i++){
  if(game.soloStageIndex!==last){last=game.soloStageIndex;stages.push({stage:last+1,tick:game.tick,hp:game.players[0].hp});}
  const slot=`${game.soloStageIndex}:${game.soloWaveIndex}`;
  if(slot!==wave){
    wave=slot;
    waves.push({slot,tick:game.tick,enemies:game.players.slice(1).map(f=>f.id)});
  }
  for(const event of game.step(command(game))){
    if(event.kind==="boss-phase")phases.push({phase:event.phase,tick:game.tick});
  }
 }
 const result={hero,chapter,stages,waves,phases,result:game.result,tick:game.tick,hp:game.players[0].hp};
 console.log(JSON.stringify(result));
 if(game.result===0&&stages.length===6){winner=result;break;}
}
assert.ok(winner,"natural run must clear all six stages without state injection");

if(chapter===2)assert.deepEqual(winner.phases.map(p=>p.phase),[2,3]);

if(chapter===4){
  assert.equal(winner.waves.length,11);
  assert.deepEqual(winner.phases.map(p=>p.phase),[2]);
  assert.deepEqual(winner.waves.at(-1).enemies,['tc_marshal']);
}
