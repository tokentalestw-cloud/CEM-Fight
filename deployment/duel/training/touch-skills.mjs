import {skillResource,skillHardLock} from "./skill-resource.mjs";
import {applyControlTheme} from "./control-themes.mjs";
export function createTouchSkillDisplay(root) {
  const parts = ["skill1","skill2","awaken"].map(key=>{
    const element = root.querySelector(`[data-action="${key}"]`);
    return {key,element, label:element.querySelector("b"), icon:element.querySelector("span"), time:element.querySelector("small")};
  });
  const write = (el,text) => {if (el.textContent !== text) el.textContent = text;};
  return (profile,cooldown,energy,ticksPerSecond=1,fighter=null,tick=0) => {
    applyControlTheme(root,profile);
    for (let i=0;i<parts.length;i++) {
      const {key,element,label,icon,time} = parts[i], ultimate = key==="awaken";
      const index = i;
      const command=ultimate?"大絕":`技能${index+1}`;
      const move = profile.moves[key];
      const resource=skillResource(move,cooldown[key]??0,energy,ticksPerSecond);
      const {seconds}=resource;
      const lock=fighter?skillHardLock(fighter,tick):"";
      const ready=resource.ready&&!lock;
      element.hidden=!move;
      if(!move)continue;
      element.classList.toggle("skill-ready",ready);
      const text = seconds > 0 ? resource.countdown : lock ? lock : !ready ? "缺 "+Math.ceil(resource.deficit)+" 氣" : "可施放";
      const state=seconds>0?"cooldown":lock?"locked":ready?"ready":"energy";
      if(element.dataset.skillState!==state)element.dataset.skillState=state;
      const disabled=String(!ready);
      if(element.getAttribute("aria-disabled")!==disabled)element.setAttribute("aria-disabled",disabled);
      element.classList.toggle("cooling",seconds > 0);
      element.classList.toggle("unavailable",Boolean(lock)||energy < move.cost);
      if (ultimate) element.classList.toggle("ultimate-ready",ready);
      write(label,command);
      const skillName=profile.labels[index];
      if(element.title!==skillName+" · "+resource.cost+" 氣")element.title=skillName+" · "+resource.cost+" 氣";
      // Icon artwork is installed once per character; never overwrite its SVG.
      if (time.textContent !== text || time.dataset.skill !== key) {
        time.dataset.skill = key;
        time.textContent=text;

      }
      const fill=(resource.fraction*100).toFixed(1)+"%";
      if(element.style.getPropertyValue("--cooldown")!==fill)element.style.setProperty("--cooldown",fill);
      const name = `${command} · ${profile.labels[index]} · ${resource.cost} 氣`;
      const accessible = text ? `${name}，${seconds > 0 ? text+" 秒冷卻" : text}` : name;
      if (element.getAttribute("aria-label") !== accessible) element.setAttribute("aria-label",accessible);
    }
  };
}
