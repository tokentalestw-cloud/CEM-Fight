const glyphs = {
  fire:["◉","∿"], impact:["◆","⌄"], metal:["➤","⟰"], crystal:["◇","⬡"],
  plant:["❧","✿"], magnet:["⟜","⊕"], memory:["▣","◫"], electric:["ϟ","↯"], molecule:["⟗","⊙"]
};

export function chooseTouchSkill(moves, cooldown, energy) {
  const ready = key => !(cooldown[key] > 0) && energy >= moves[key].cost;
  if (ready("skill1")) return "skill1";
  if (ready("skill2")) return "skill2";
  return (cooldown.skill2 || 0) < (cooldown.skill1 || 0) ? "skill2" : "skill1";
}

export function createTouchSkillDisplay(root) {
  const parts = ["skill1","awaken"].map(key=>{
    const element = root.querySelector(`[data-action="${key}"]`);
    return {element, label:element.querySelector("b"), icon:element.querySelector("span"), time:element.querySelector("small")};
  });
  const write = (el,text) => {if (el.textContent !== text) el.textContent = text;};
  return (profile,cooldown,energy,ticksPerSecond=1) => {
    const fallback = chooseTouchSkill(profile.moves,cooldown,energy);
    for (let i=0;i<parts.length;i++) {
      const {element,label,icon,time} = parts[i], ultimate = i===1;
      const key = ultimate ? "awaken" : fallback;
      const index = ultimate ? 2 : key==="skill1" ? 0 : 1;
      const move = profile.moves[key], seconds = Math.max(0,cooldown[key] || 0)/ticksPerSecond;
      const ready = seconds===0 && energy >= move.cost;
      const text = seconds > 0 ? seconds.toFixed(1) : !ready ? "能量不足" : ultimate ? "就緒" : "";
      if (element.dataset.inputAction !== key) element.dataset.inputAction=key;
      element.classList.toggle("cooling",seconds > 0);
      element.classList.toggle("unavailable",energy < move.cost);
      if (ultimate) element.classList.toggle("ultimate-ready",ready);
      write(label,ultimate ? "大絕" : profile.labels[index]);
      write(icon,ultimate ? "✦" : glyphs[move.tag]?.[index] ?? "➤");
      if (time.textContent !== text || time.dataset.skill !== key) {
        time.dataset.skill = key;
        time.textContent=text;
        element.style.setProperty("--cooldown",Math.min(100,seconds*6000/(move.cooldown || 180))+"%");
      }
      const name = ultimate ? `大絕 · ${profile.labels[index]}` : profile.labels[index];
      const accessible = text ? `${name}，${seconds > 0 ? text+" 秒冷卻" : text}` : name;
      if (element.getAttribute("aria-label") !== accessible) element.setAttribute("aria-label",accessible);
    }
  };
}
