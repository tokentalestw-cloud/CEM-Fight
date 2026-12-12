import {applyControlTheme} from "./control-themes.mjs";
export function createTouchSkillDisplay(root) {
  const parts = ["skill1","skill2","awaken"].map(key=>{
    const element = root.querySelector(`[data-action="${key}"]`);
    return {key,element, label:element.querySelector("b"), icon:element.querySelector("span"), time:element.querySelector("small")};
  });
  const write = (el,text) => {if (el.textContent !== text) el.textContent = text;};
  return (profile,cooldown,energy,ticksPerSecond=1) => {
    applyControlTheme(root,profile);
    for (let i=0;i<parts.length;i++) {
      const {key,element,label,icon,time} = parts[i], ultimate = key==="awaken";
      const index = i;
      const move = profile.moves[key], seconds = Math.max(0,cooldown[key] || 0)/ticksPerSecond;
      element.hidden=!move;
      if(!move)continue;
      const ready = seconds===0 && energy >= move.cost;
      element.classList.toggle("skill-ready",ready);
      const text = seconds > 0 ? seconds.toFixed(1) : !ready ? "能量不足" : ultimate ? "就緒" : "";
      const disabled=String(!ready);
      if(element.getAttribute("aria-disabled")!==disabled)element.setAttribute("aria-disabled",disabled);
      element.classList.toggle("cooling",seconds > 0);
      element.classList.toggle("unavailable",energy < move.cost);
      if (ultimate) element.classList.toggle("ultimate-ready",ready);
      write(label,ultimate ? profile.labels[index] : profile.labels[index]);
      // Icon artwork is installed once per character; never overwrite its SVG.
      if (time.textContent !== text || time.dataset.skill !== key) {
        time.dataset.skill = key;
        time.textContent=text;

      }
      const fill=Math.min(100,seconds*6000/(move.cooldown || 180)).toFixed(1)+"%";
      if(element.style.getPropertyValue("--cooldown")!==fill)element.style.setProperty("--cooldown",fill);
      const name = ultimate ? `大絕 · ${profile.labels[index]}` : profile.labels[index];
      const accessible = text ? `${name}，${seconds > 0 ? text+" 秒冷卻" : text}` : name;
      if (element.getAttribute("aria-label") !== accessible) element.setAttribute("aria-label",accessible);
    }
  };
}
