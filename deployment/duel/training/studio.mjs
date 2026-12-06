import {GameLoop,FixedClock,phase} from './engine.mjs';
import {profiles} from './moves.mjs';
import {visuals} from './animation-data.mjs';
import {InputManager} from './input.mjs';
import {AudioManager,CameraController,EffectManager} from './render.mjs';

const $=id=>document.getElementById(id);
// Keep the game viewport locked: block page pan/zoom gestures except inside scrollable panels.
const scrollable=target=>target instanceof Element&&target.closest("#alpha-setup,.lab-settings");
document.addEventListener("touchmove",event=>{if(event.touches.length>1||!scrollable(event.target))event.preventDefault();},{passive:false});
for(const type of ["gesturestart","gesturechange"])document.addEventListener(type,event=>event.preventDefault(),{passive:false});
addEventListener("scroll",()=>{if(scrollX||scrollY)scrollTo(0,0);});
const buttons=[...document.querySelectorAll("[data-action]")];
const skills = buttons.filter(button=>["skill1","skill2","awaken"].includes(button.dataset.action));
const skillIcons={
  fire:["◉","∿","✹"],impact:["◆","⌄","✹"],metal:["➤","⟰","⟡"],crystal:["◇","⬡","❖"],
  plant:["❧","✿","♧"],magnet:["⟜","⊕","⟲"],memory:["▣","◫","⟳"],
  electric:["ϟ","↯","⟐"],molecule:["⟗","⊙","⬢"]
};
const debugBoxes = ["hit","hurt","push","projectile"];
const telemetry=$("lab-telemetry");
const input=new InputManager($("stick"),buttons);
const audio=new AudioManager();
const camera=new CameraController($("canvas"));
const clock=new FixedClock();
const takeSnapshot=game=>game.players.map(({x,y,z})=>({x,y,z}));
const alphaMode=location.pathname.replace(/\/$/, "")==="/alpha";
const roster=Object.keys(profiles).sort((a,b)=>visuals[a].number.localeCompare(visuals[b].number));
for(const id of roster)$("character").append(new Option(visuals[id].number+" "+profiles[id].name,id));
$("character").value="xiang";
let game,effects,previous,previousTime=0,stats,config={},paused=false,loading=false,started=false;
let selection="xiang",mode="versus",stage="mode",stamp=0,previewToken=0;
function reset(){
  game=new GameLoop($("character").value,config);
  game.map=alphaMode?(config.map??"lawn"):($("map-select")?.value??"lawn");
  camera.prepare(game.players);
  game.opponent=$("opponent").value;
  camera.damageBars.clear();
  effects=new EffectManager();
  stats={damage:0,maxCombo:0,move:null,skill:0,inputs:[],comboEnd:-1000};
  previous=takeSnapshot(game);
}
for(const id of ["character","opponent"]) $(id).addEventListener("change",()=>{$(id).blur();if(!alphaMode)reset();});
$("map-select")?.addEventListener("change",()=>{$("map-select").blur();if(game&&!alphaMode)game.map=$("map-select").value;});
for(const id of ["health","energy","debug",...debugBoxes.map(key=>"show-"+key)]) $(id).addEventListener("change",()=>$(id).blur());
$("reset").onclick=()=>{$("reset").blur();if(!alphaMode)reset();};
const preferences=["quality","opacity","sound","haptics","music","joystick"];
for(const id of preferences){
  const control=$(id),checkbox=control.type==="checkbox";
  try{
    const saved=localStorage.getItem("cem.alpha."+id);
    if(saved!==null){
      if(checkbox)control.checked=saved==="true";
      else control.value=saved;
    }
  }catch{}
  control.addEventListener("change",()=>{
    try{localStorage.setItem("cem.alpha."+id,checkbox?control.checked:control.value);}catch{}
  });
}
const joystick=()=>{input.floating=$("joystick").value==="float";$("stick-zone").classList.toggle("floating",input.floating);};
$("joystick").addEventListener("change",joystick);joystick();
const quality=()=>camera.setQuality(+$("quality").value);
const opacity=()=>$("touch").style.setProperty("--touch-opacity",+$("opacity").value/100);
$("quality").addEventListener("change",quality);quality();
$("opacity").addEventListener("input",opacity);opacity();
addEventListener("pointerdown",()=>audio.unlock(),{once:true});
addEventListener("keydown",()=>audio.unlock(),{once:true});

function panel(message,{resume=false,retry=false,exit=false}={}){
  $("match-message").textContent=message;
  $("match-panel").hidden=!message;
  $("match-stats").hidden=!retry;
  if(retry){
    const seconds=Math.floor(game.tick/60);
    const time=`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,"0")}`;
    $("match-stats").textContent=`用時 ${time} · 造成傷害 ${stats.damage} · 最大連擊 ${stats.maxCombo}`;
  }
  $("resume").hidden=!resume;$("retry").hidden=!retry;$("exit-match").hidden=!exit;
}
function navigate(next){
  stage=next;previewToken++;
  $("setup-title").textContent={mode:"選擇對戰模式",roster:"選擇研究員",map:"選擇場地"}[next];
  $("alpha-modes").hidden=next!=="mode";$("alpha-roster").hidden=next!=="roster";$("alpha-maps").hidden=next!=="map";
  $("setup-back").hidden=next==="mode";
}
function showProfile(id){
  selection=id;const p=profiles[id],area=$("alpha-profile");
  const difficulty={fu:"中",sheng:"易",xiang:"中",qi:"難",xuan:"中",chi:"難",min:"難",wei:"中",yun:"難"}[id];
  area.replaceChildren();
  const preview=document.createElement("figure"),art=document.createElement("img"),caption=document.createElement("figcaption");
  art.src="/duel/art/"+id+"_idle.png";art.alt=p.name+"全身原畫";
  caption.textContent=visuals[id].number+"  /  "+p.role;
  preview.append(art,caption);preview.className="alpha-figure";area.append(preview);
  const bars=document.createElement("div");bars.className="alpha-stats";
  for(const [label,value,max] of [["生命",p.hp,320],["能量",p.mp,150],["移速",p.speed,320]]){
    const row=document.createElement("label"),meter=document.createElement("meter");
    meter.max=max;meter.value=value;row.append(label+" "+value,meter);bars.append(row);
  }
  const title=document.createElement("h3");title.textContent=p.name+" · "+p.role;area.append(title);
  const stats=document.createElement("p");stats.textContent=`難度 ${difficulty} · 重量 ${p.mass}`;area.append(stats,bars);
  const list=document.createElement("ul");
  p.labels.forEach((label,i)=>{
    const li=document.createElement("li"),button=document.createElement("button");
    const key=["skill1","skill2","awaken"][i],m=p.moves[key];
    button.type="button";
    button.textContent=(skillIcons[m.tag]?.[i]??"✦")+" "+label;
    button.setAttribute("aria-label","預覽"+label);
    button.onclick=()=>{
      const controller=camera.animation(id),ticket=++previewToken,start=performance.now();
      function previewFrame(now){
        if(ticket!==previewToken||selection!==id||stage!=="roster")return;
        const age=Math.floor((now-start)/16.667);
        if(age>=m.end){art.src=controller.idle.src;return;}
        const img=controller.frame({id,state:"Skill"+(i+1),age,move:m,moveKey:key});
        if(art.src!==img.src)art.src=img.src;
        requestAnimationFrame(previewFrame);
      }
      requestAnimationFrame(previewFrame);
    };
    li.append(button,document.createTextNode(" "+p.skills[i]));list.append(li);
  });
  const passive=document.createElement("li");passive.textContent=p.passive[1]+" — "+p.passive[2];list.append(passive);area.append(list);
  area.style.setProperty("--accent",p.color);
  if(visuals[id].placeholder){const note=document.createElement("small");note.textContent="部分動作使用原畫暫用格";area.append(note);}
  for(const button of $("alpha-cards").children) button.setAttribute("aria-pressed",String(button.dataset.id===id));
}
function begin(){
  const others=roster.filter(id=>id!==selection);
  config={mode,level:$("difficulty").value,map:config.map??"lawn",
    lineup:[selection,...others.slice(0,mode==="versus"?1:3)]};
  $("character").value=selection;
  started=true;paused=false;loading=true;
  $("alpha-setup").hidden=true;$("battle").hidden=false;
  $("pause").hidden=false;$("arena-title").textContent="Alpha 對戰";
  document.body.classList.add("alpha-live");
  reset();
  panel("正在準備戰鬥…");
  const ticket=++stamp;
  Promise.all(camera.prepare(game.players).map(image=>image.decode().catch(()=>{}))).then(()=>{
    if(ticket!==stamp)return;
    loading=false;panel("");
  });
}
if(alphaMode){
  document.title="CEM Fight｜Alpha 對戰";
  document.body.classList.add("alpha-mode");
  document.querySelector(".lab-settings summary").textContent="遊戲設定";
  document.querySelector(".lab-settings section").setAttribute("aria-label","遊戲設定");
  $("character").hidden=true;$("battle").hidden=true;$("alpha-setup").hidden=false;
  $("arena-title").textContent="CEM Fight Alpha";
  for(const id of roster){
    const b=document.createElement("button"),img=new Image();
    b.dataset.id=id;img.src="/duel/art/"+id+"_portrait.png";img.alt="";
    const caption=document.createElement("span"),number=document.createElement("small");
    number.textContent=visuals[id].number;caption.append(number,profiles[id].name);
    b.style.setProperty("--accent",profiles[id].color);
    b.append(img,caption);b.onclick=()=>showProfile(id);$("alpha-cards").append(b);
  }
  showProfile(selection);navigate("mode");
  document.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>{mode=b.dataset.mode;navigate("roster");});
  document.querySelectorAll("[data-map]").forEach(b=>b.onclick=()=>{config.map=b.dataset.map;begin();});
  $("select-map").onclick=()=>navigate("map");
  $("setup-back").onclick=()=>navigate(stage==="map"?"roster":"mode");
  $("pause").onclick=()=>{
    if(!started||loading||game.result!==null)return;
    paused=true;$("pause").blur();document.querySelector(".lab-settings").open=true;
    panel("已暫停",{resume:true,exit:true});
  };
  $("resume").onclick=()=>{$("resume").blur();paused=false;document.querySelector(".lab-settings").open=false;panel("");};
  $("retry").onclick=begin;
  $("exit-match").onclick=()=>{
    stamp++;started=false;paused=false;$("battle").hidden=true;$("pause").hidden=true;
    document.querySelector(".lab-settings").open=false;
    document.body.classList.remove("alpha-live");$("alpha-setup").hidden=false;navigate("mode");
  };
}
reset();

function render(now){
  const active=!document.body.classList.contains("portrait-blocked")&&!document.hidden&&(!alphaMode||started);
  audio.music(active&&alphaMode&&!paused&&!loading&&game.result===null&&$("music").checked);
  const alpha=clock.advance(now,()=>{
    if(!active||paused||loading||(alphaMode&&game.result!==null))return;
    previous=takeSnapshot(game);
    game.freeHealth=!alphaMode&&$("health").checked;
    game.freeEnergy=!alphaMode&&$("energy").checked;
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
      if(event.kind==="combo-end"&&event.sourceSlot===0)stats.comboEnd=game.tick;
      if(event.sourceSlot!==f.slot||!event.amount) continue;
      stats.damage+=event.amount;
      if(["skill1","skill2","awaken"].includes(event.move)) stats.skill+=event.amount;
    }
    effects.add(events);audio.muted=!$("sound").checked;audio.play(events);
    if($("haptics").checked&&events.some(e=>e.kind==="hit"&&e.sourceSlot===0))navigator.vibrate?.(Math.max(...events.filter(e=>e.kind==="hit"&&e.sourceSlot===0).map(e=>Math.min(32,7+e.power*2))));
    if(alphaMode&&game.result!==null)panel(game.result===-1?"平手":game.result===f.team?"作戰勝利":"作戰失敗",{retry:true,exit:true});
  });
  const f=game.players[0];
  const label=profiles[f.id].labels;
  for(let i=0;i<skills.length;i++){
    const button=skills[i], id=button.dataset.action;
    const remaining=f.cooldown[id], seconds=remaining?(remaining/60).toFixed(1):"";
    button.classList.toggle("unavailable",f.energy<profiles[f.id].moves[id].cost);
    if (button.querySelector("b").textContent!==label[i]) button.querySelector("b").textContent=label[i];
    const icon=button.querySelector("span");
    const glyph=skillIcons[profiles[f.id].moves[id].tag]?.[i]??["➤","⤒","✦"][i];
    if(icon.textContent!==glyph)icon.textContent=glyph;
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
  game.displayDamage=stats.damage;
  game.comboNotice=game.tick-stats.comboEnd<45;
  if(active){
    const elapsed=(now-previousTime)/1000;
    if(!loading&&!paused)camera.observeFrame(elapsed);
    camera.draw(game,previous,alpha,Math.min(.05,elapsed),options,effects);
  }
  previousTime=now;
  requestAnimationFrame(render);
}
requestAnimationFrame(render);
