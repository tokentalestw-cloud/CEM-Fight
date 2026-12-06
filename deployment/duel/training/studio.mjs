import {GameLoop,FixedClock} from './engine.mjs';
import {profiles} from './moves.mjs';
import {InputManager} from './input.mjs';
import {AudioManager,CameraController,EffectManager} from './render.mjs';

const $=id=>document.getElementById(id);
const buttons=[...document.querySelectorAll("[data-action]")];
const input=new InputManager($("stick"),buttons);
const audio=new AudioManager();
const camera=new CameraController($("canvas"));
const clock=new FixedClock();
const takeSnapshot=game=>game.players.map(({x,y,z})=>({x,y,z}));
let game,effects,previous,previousTime=0;
function reset(){
  game=new GameLoop($("character").value);
  game.opponent=$("opponent").value;
  effects=new EffectManager();
  previous=takeSnapshot(game);
}
for(const id of ["character","opponent"]) $(id).addEventListener("change",()=>{$(id).blur();reset();});
for(const id of ["health","energy","debug"]) $(id).addEventListener("change",()=>$(id).blur());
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
    const events=game.step(input.read());
    effects.add(events);audio.play(events);
  });
  const f=game.players[0];
  const label=profiles[f.id].labels;
  buttons.filter(button=>["skill1","skill2","awaken"].includes(button.dataset.action)).forEach((button,i)=>{
    const frames=f.cooldown[button.dataset.action];
    button.textContent=label[i]+(frames?" "+(frames/60).toFixed(1):"");
  });
  if ($("debug").checked) Object.assign($("canvas").dataset,{state:f.state,x:Math.round(f.x),z:Math.round(f.z),combo:f.combo});
  if(active) camera.draw(game,previous,alpha,Math.min(.05,(now-previousTime)/1000),$("debug").checked,effects);
  previousTime=now;
  requestAnimationFrame(render);
}
requestAnimationFrame(render);
