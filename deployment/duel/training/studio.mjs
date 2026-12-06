import {GameLoop,FixedClock,phase} from './engine.mjs';
import {profiles} from './moves.mjs';
import {InputManager} from './input.mjs';
import {AudioManager,CameraController,EffectManager} from './render.mjs';

const $=id=>document.getElementById(id);
const buttons=[...document.querySelectorAll("[data-action]")];
const skills = buttons.filter(button=>["skill1","skill2","awaken"].includes(button.dataset.action));
const debugBoxes = ["hit","hurt","push","projectile"];
const telemetry=$("lab-telemetry");
const input=new InputManager($("stick"),buttons);
const audio=new AudioManager();
const camera=new CameraController($("canvas"));
const clock=new FixedClock();
const takeSnapshot=game=>game.players.map(({x,y,z})=>({x,y,z}));
let game,effects,previous,previousTime=0,stats;
function reset(){
  game=new GameLoop($("character").value);
  game.opponent=$("opponent").value;
  effects=new EffectManager();
  stats={damage:0,maxCombo:0,move:null,moveDamage:0,skill:0,inputs:[]};
  previous=takeSnapshot(game);
}
for(const id of ["character","opponent"]) $(id).addEventListener("change",()=>{$(id).blur();reset();});
for(const id of ["health","energy","debug",...debugBoxes.map(key=>"show-"+key)]) $(id).addEventListener("change",()=>$(id).blur());
$("reset").onclick=()=>{$("reset").blur();reset();};
addEventListener("pointerdown",()=>audio.unlock(),{once:true});
addEventListener("keydown",()=>audio.unlock(),{once:true});
reset();

function render(now){
  const active=!document.body.classList.contains("portrait-blocked")&&!document.hidden;
  const alpha=clock.advance(now,()=>{
    if(!active)return;
    previous=takeSnapshot(game);
    game.freeHealth=$("health").checked;
    game.freeEnergy=$("energy").checked;
    const command=input.read();
    if (command.pressed.size) {
      stats.inputs.push(...command.pressed);
      stats.inputs=stats.inputs.slice(-8);
    }
    const events=game.step(command);
    const f=game.players[0];
    const move=f.move?f.moveKey:null;
    if(move!==stats.move&&["skill1","skill2","awaken"].includes(move)) stats.skill=0;
    stats.move=move;
    stats.maxCombo=Math.max(stats.maxCombo,f.combo);
    for(const event of events) {
      if(event.source!==f.id||!event.amount) continue;
      stats.damage+=event.amount;
      if(["skill1","skill2","awaken"].includes(event.move)) stats.skill+=event.amount;
    }
    effects.add(events);audio.play(events);
  });
  const f=game.players[0];
  const label=profiles[f.id].labels;
  for(let i=0;i<skills.length;i++){
    const button=skills[i], id=button.dataset.action;
    const remaining=f.cooldown[id], seconds=remaining?(remaining/60).toFixed(1):"";
    if (button.querySelector("b").textContent!==label[i]) button.querySelector("b").textContent=label[i];
    if (button.querySelector("small").textContent!==seconds){
      button.querySelector("small").textContent=seconds;
      button.classList.toggle("cooling",Boolean(remaining));
      button.style.setProperty("--cooldown",100*remaining/profiles[f.id].moves[id].cooldown+"%");
    }
  }
  const debug=$("debug").checked;
  const options=debug?Object.fromEntries(debugBoxes.map(key=>[key,$("show-"+key).checked])):null;
  telemetry.hidden=$("debug-options").hidden=!debug;
  if(debug) {
    const canvas=$("canvas");
    Object.assign(canvas.dataset,{state:f.state,x:Math.round(f.x),z:Math.round(f.z),combo:f.combo,tick:game.tick});
    if(game.tick%8===0) {
      const m=f.move;
      const activeFrames=m?.windows?.reduce((sum,[start,end])=>sum+end-start,0)??(m?m.activeEnd-m.start:0);
      telemetry.textContent=`累積傷害 ${stats.damage}｜最大連擊 ${stats.maxCombo}｜單次技能傷害 ${stats.skill}｜${f.state} #${f.age} · 步態 ${Math.floor(f.walkPhase)%4+1}/4 ${phase(f)}`+
        (m?`｜S ${m.start} / A ${activeFrames} / R ${m.end-m.activeEnd}`:"")+
        `｜輸入 ${stats.inputs.join(" · ")}`;
    }
  }
  if(active) camera.draw(game,previous,alpha,Math.min(.05,(now-previousTime)/1000),options,effects);
  previousTime=now;
  requestAnimationFrame(render);
}
requestAnimationFrame(render);
