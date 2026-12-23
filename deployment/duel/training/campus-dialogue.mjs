import {highPortrait} from "./depth.mjs";

// Each scene uses a real first-wave opponent. Do not key portraits off
// fighter IDs alone: the squirrel borrows Wei's combat profile.
const lab={
  fu:["測我的拳頭有多硬？","測你的臉。拳頭放下。"],
  sheng:["測我的盾牌嗎？","測你。盾牌先放旁邊。"],
  xiang:["要測我這把刀有多硬嗎？","刀不用。你把安全帽戴好。"],
  qi:["要幾顆結晶當試片？","一顆。你站進去就好。"],
  xuan:["我帶了盆栽，可以測它嗎？","植物是對照組。你是實驗組。"],
  chi:["我能控制金屬，這台車不會砸到我。","所以我借了台碳纖維的。"],
  min:["這次實驗可以消除記憶嗎？","可以。上次你也這樣問。"],
  wei:["我閃得比閃電還快。","很好，這次測煞車。"],
  yun:["試管跟燒杯都準備好了！","先收起來。今天的試管是你。"]
};
const scenes={
  lawn:["松鼠","harmony-campus-squirrel.webp","同學，這塊草坪禁止野餐。","有告示牌嗎？","有啊，我埋起來了。"],
  cafeteria:["校狗","harmony-campus-dog.webp","雞排掉在地上，三秒內還能吃。","可是我還沒掉啊。","我知道。我數到三。"],
  library:["奇怪人物","enemy-strange-person.webp","噓，這裡是靜音區。","那你幹嘛握拳？","我切震動了。"],
  plum:["管理員","enemy-bike-admin.webp","同學，你叫的共享單車到了。","可以送到我這邊嗎？","可以。頭低一點。"],
  materials:["管理員","enemy-bike-admin.webp","今天的材料實驗，要測耐衝擊性。"],
  delta:["HY","hy_idle.png","打贏我就能畢業。","真的？只要一次？","實驗要有再現性，請做三次取平均。"]
};
export function campusScript(game){
  if(game.mode!=="solo"||game.chapter!==1||!Object.hasOwn(scenes,game.map))return null;
  const [name,portrait,...lines]=scenes[game.map];
  const id=game.players[0].id;
  if(game.map==="materials")lines.push(...(lab[id]??["試片在哪裡？","正在跟我說話。"]));
  return {name,portrait,lines};
}

export function campusDialogue(root,profiles,clear){
  const next=root.querySelector("#talk-next"),skip=root.querySelector("#talk-skip");
  const hero=root.querySelector(".talk-hero"),foe=root.querySelector(".talk-foe");
  const room=document.getElementById("room");
  let story,index,profile,ready,waiting;
  function render(){
    const player=index%2===1,last=index===story.lines.length-1;
    root.dataset.speaker=player?"hero":"foe";
    root.style.setProperty("--speaker",player?profile.color:"#ffc267");
    root.querySelector(".talk-name").textContent=player?profile.name:story.name;
    root.querySelector(".talk-line").textContent=story.lines[index];
    root.querySelector(".talk-progress").textContent=(index+1)+" / "+story.lines.length;
    next.textContent=last?"開戰":"下一句";
  }
  function close(){
    root.hidden=true;
    room.inert=false;
    clear(true);
    story=null;
  }
  function finish(){
    if(ready)return close();
    waiting=true;
    next.textContent="準備中";
    skip.hidden=true;
  }
  function advance(){
    if(waiting)return;
    if(index===story.lines.length-1)return finish();
    index++;
    render();
  }
  root.addEventListener("click",e=>{
    if(skip.contains(e.target))finish();
    else advance();
  });
  window.addEventListener("keydown",e=>{
    if(root.hidden||root.closest("[inert]")||e.metaKey||e.ctrlKey||e.altKey)return;
    e.stopImmediatePropagation();
    if(e.code==="Tab"){
      e.preventDefault();
      (document.activeElement===next&&!skip.hidden?skip:next).focus({preventScroll:true});
    }
    if(!["Space","Enter","Escape","ArrowRight"].includes(e.code))return;
    e.preventDefault();
    if(e.repeat)return;
    if(e.code==="Escape"||e.target===skip&&e.code!=="ArrowRight")finish();
    else advance();
  },true);
  return {
    get active(){return !root.hidden;},
    close,
    show(game,loading=false){
      story=campusScript(game);
      if(!story)return;
      clear(false);
      index=0;ready=!loading;waiting=false;
      const id=game.players[0].id;
      profile=profiles[id];
      const hd=highPortrait(id);
      hero.className="talk-hero talk-"+id;
      if(hd?.naturalWidth===2172){
        hero.classList.add("talk-hd");
        hero.src=hd.src;
      }else hero.src="/duel/art/"+id+"_portrait.png";
      foe.src="/duel/art/"+story.portrait;
      root.dataset.map=game.map;
      root.querySelector(".talk-campus").src="/duel/art/harmony-"+game.map+".webp";
      root.querySelector(".talk-number").textContent="1–"+(game.soloStageIndex+1);
      root.querySelector(".talk-location").textContent=game.stageTitle.replace("第一章最終戰 · ","");
      render();
      room.inert=true;
      root.hidden=false;
      skip.hidden=false;
      next.focus({preventScroll:true});
    },
    loaded(){
      ready=true;
      if(waiting&&!root.hidden)close();
    }
  };
}
