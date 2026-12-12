// Original CEM insignias. No external art, image downloads or animation loops.
const themes={
  "福哥":{id:"fu",light:"#ffd39b",metal:"#b65b2c",core:"#54231b",shape:"M32 3 Q38 12 32 18 Q26 12 32 3 M32 61 Q26 52 32 46 Q38 52 32 61 M3 32 Q12 26 18 32 Q12 38 3 32 M61 32 Q52 38 46 32 Q52 26 61 32",icons:["M13 36 L19 23 L28 22 L30 15 L37 16 L39 23 L47 25 L49 39 L40 51 L25 51 Z M24 31 L44 31 M29 23 V31 M38 24 V31","M8 43 L21 28 L17 19 L32 27 L42 13 L40 31 L56 25 L47 43 L34 50 Z M7 52 H56","M15 50 Q5 34 20 27 Q30 19 23 8 Q47 17 48 30 L56 38 L45 40 L39 35 Q26 34 28 48 L38 54 Q23 58 15 50 M43 30 L46 30"]},
  "阿盛":{id:"sheng",light:"#e3d5a2",metal:"#77866e",core:"#253c38",shape:"M7 24 L13 15 L21 15 M43 15 H51 L57 24 M57 40 L51 49 H43 M21 49 H13 L7 40",icons:["M32 9 L49 17 V33 Q46 46 32 55 Q18 46 15 33 V17 Z M32 17 V45 M21 28 H43 M3 23 H11 M3 39 H11","M32 9 L48 16 V34 L32 52 L16 34 V16 Z M25 24 L38 24 L30 33 L39 33 L27 44 M5 13 L11 19 M59 13 L53 19","M8 23 L21 16 L32 23 L43 16 L56 23 V44 L43 51 L32 44 L21 51 L8 44 Z M21 16 V51 M43 16 V51 M32 23 V44"]},
  "阿祥":{id:"xiang",light:"#b8ecff",metal:"#4389b5",core:"#152c50",shape:"M9 21 L21 9 L18 20 Z M43 9 L55 21 L44 18 Z M55 43 L43 55 L46 44 Z M21 55 L9 43 L20 46 Z",icons:["M13 49 L45 12 L54 9 L51 20 L22 53 Z M16 37 L29 50 M8 54 L17 45 M9 28 L27 10 M38 55 L55 37","M12 45 L24 8 L29 12 L25 35 L19 47 Z M28 50 L40 13 L45 17 L41 40 L35 52 Z M44 54 L55 25 L58 29 L54 47","M9 10 L25 23 L23 29 L7 16 Z M26 8 L42 21 L40 27 L24 14 Z M43 10 L57 22 L55 28 L41 16 Z M12 30 L30 44 L28 50 L10 36 Z M34 31 L53 45 L51 51 L32 37 Z"]},
  "阿棋":{id:"qi",light:"#efccff",metal:"#9870ba",core:"#33234f",shape:"M32 4 L38 10 L32 16 L26 10 Z M54 26 L60 32 L54 38 L48 32 Z M32 48 L38 54 L32 60 L26 54 Z M4 32 L10 26 L16 32 L10 38 Z",icons:["M32 9 L52 20 V43 L32 55 L12 43 V20 Z M12 20 L32 32 L52 20 M32 32 V55 M23 30 L23 42 L41 42 L41 30","M12 18 L32 9 L52 18 V47 L32 55 L12 47 Z M32 9 V55 M12 33 L52 33 M20 14 V51 M44 14 V51","M32 7 L40 12 V22 L32 27 L24 22 V12 Z M11 25 L19 20 L27 25 V35 L19 40 L11 35 Z M37 25 L45 20 L53 25 V35 L45 40 L37 35 Z M24 43 L32 38 L40 43 V53 L32 58 L24 53 Z M32 27 V38 M27 30 H37"]},
  "小萱":{id:"xuan",light:"#ddf2b0",metal:"#619a59",core:"#1e4031",shape:"M8 20 Q8 5 23 8 Q24 20 8 20 M44 8 Q59 8 56 23 Q44 24 44 8 M56 44 Q56 59 41 56 Q40 44 56 44 M20 56 Q5 56 8 41 Q20 40 20 56",icons:["M32 53 V21 M32 34 Q8 36 10 14 Q31 11 32 34 M32 27 Q54 29 54 8 Q33 7 32 27 M17 54 H47 M25 47 L32 40 L39 47","M8 45 Q26 37 22 15 Q40 19 32 36 Q49 29 54 9 Q61 38 42 48 Q24 58 8 45 M16 43 L12 26 M40 41 L47 48","M32 8 V53 M32 24 Q13 28 9 12 Q27 5 32 24 M32 31 Q53 32 56 15 Q38 8 32 31 M32 42 Q14 36 6 53 M32 42 Q50 36 58 53 M22 56 L32 44 L42 56"]},
  "小綺":{id:"chi",light:"#ffe8b0",metal:"#b89150",core:"#47352c",shape:"M7 19 L15 10 H23 L18 17 Z M41 10 H49 L57 19 L46 17 Z M57 45 L49 54 H41 L46 47 Z M23 54 H15 L7 45 L18 47 Z",icons:["M9 48 L19 12 L24 19 L18 43 Z M27 51 L36 9 L43 18 L36 44 Z M45 54 L52 23 L57 32 L52 47 Z","M13 15 V34 Q13 52 32 52 Q51 52 51 34 V15 H40 V33 Q40 41 32 41 Q24 41 24 33 V15 Z M13 24 H24 M40 24 H51 M28 10 L36 18 M36 10 L28 18","M11 35 L11 25 L17 22 L21 34 V10 L28 8 L30 29 V6 L37 6 L39 29 V12 L46 14 L47 34 L53 23 L59 28 L54 45 L43 56 H24 Z"]},
  "阿民":{id:"min",light:"#bdeff5",metal:"#b7a477",core:"#26374d",shape:"M32 3 V12 M61 32 H52 M32 61 V52 M3 32 H12 M11 11 L18 18 M53 11 L46 18 M53 53 L46 46 M11 53 L18 46",icons:["M8 16 Q22 10 32 19 Q42 10 56 16 V47 Q42 42 32 51 Q22 42 8 47 Z M32 19 V51 M14 25 L25 28 M14 34 L25 37 M39 28 L50 25","M49 22 Q40 7 23 12 Q8 17 11 35 Q13 52 31 53 Q50 54 54 35 M49 11 V22 H38 M32 18 V33 L42 37","M7 17 L21 10 L29 24 L15 31 Z M36 10 L51 15 L48 31 L33 27 Z M15 38 L29 34 L36 48 L21 56 Z M40 37 L55 35 L57 49 L44 55 Z M32 28 L35 34"]},
  "薇薇":{id:"wei",light:"#fff1a0",metal:"#c2a041",core:"#45402b",shape:"M6 23 L17 9 L15 21 L23 19 L12 33 L14 25 Z M58 41 L47 55 L49 43 L41 45 L52 31 L50 39 Z M36 5 L46 12 M18 52 L28 59",icons:["M29 7 L15 34 H31 L24 57 L51 24 H35 L44 7 Z M5 23 H14 M43 42 H58","M32 6 L21 25 L28 28 L10 56 L43 32 L36 28 L54 9 L42 19 Z M5 39 L13 31 M48 48 L59 38","M7 25 Q12 12 25 15 Q32 4 44 15 Q56 14 58 28 Q46 36 8 30 Z M23 29 L13 45 H25 L18 58 L40 37 H29 L35 29 M46 31 L40 44 H51 L45 58"]},
  "小雲":{id:"yun",light:"#ffd8ed",metal:"#b37ea6",core:"#48314c",shape:"M32 4 L44 11 L44 19 M60 32 L53 44 L45 44 M32 60 L20 53 L20 45 M4 32 L11 20 L19 20",icons:["M32 8 L53 20 V44 L32 56 L11 44 V20 Z M32 8 V32 L11 44 M32 32 L53 44 M11 20 L32 32 L53 20 M27 27 H37 V37 H27 Z","M11 12 L26 20 L26 37 L11 45 L3 37 V20 Z M38 11 L53 19 V36 L38 44 L30 36 V19 Z M23 48 L30 41 L38 48 L30 57 Z M26 28 H30 M14 49 L10 55","M32 9 Q57 9 57 32 Q57 55 32 55 Q7 55 7 32 Q7 13 24 15 Q43 12 44 30 Q45 45 30 45 Q19 45 18 33 Q19 23 31 25 Q39 28 34 35 M32 4 V9 M60 32 H55 M32 60 V55"]},
};
const neutral={id:"neutral",light:"#d5eaf2",metal:"#668b9a",core:"#243748",shape:"M32 4 V12 M32 52 V60 M4 32 H12 M52 32 H60",icons:["M12 50 L50 12 M12 14 L50 52","M12 32 H52 M32 12 V52","M32 6 L58 32 L32 58 L6 32 Z"]};
const utility={
 attack:"M13 51 L43 12 L54 8 L50 20 L22 55 Z M14 35 L30 48 M8 57 L19 46",
 jump:"M13 33 L32 13 L51 33 M21 42 L32 31 L43 42 M32 31 V55",
 dash:"M8 19 H26 M4 30 H19 M10 42 H28 M29 13 L54 32 L29 51 L36 32 Z",
 guard:"M32 8 L51 17 V34 Q48 47 32 56 Q16 47 13 34 V17 Z M32 19 V43 M22 31 H42"
};
export function controlTheme(profile){return Object.hasOwn(themes,profile?.name)?themes[profile.name]:neutral;}
export function controlIcon(path,cls="cem-emblem"){
 return `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><path d="${path}" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
export function applyControlTheme(root,profile){
 const theme=controlTheme(profile);
 if(root.dataset.controlTheme===theme.id)return theme;
 root.dataset.controlTheme=theme.id;
 for(const [key,value] of Object.entries({light:theme.light,metal:theme.metal,core:theme.core}))root.style.setProperty("--cem-control-"+key,value);
 for(const button of root.querySelectorAll(".actions button")){
   const action=button.dataset.action;
   const index=["skill1","skill2","awaken"].indexOf(action);
   const path=index>=0?theme.icons[index]:utility[action];
   if(!path)continue;
   let icon=button.querySelector(".cem-icon");
   if(!icon){
     icon=button.querySelector("span")??document.createElement("span");
     icon.classList.add("cem-icon");icon.setAttribute("aria-hidden","true");
     if(!icon.parentNode){
       const label=button.textContent.trim();button.textContent="";
       button.append(icon);
       const b=document.createElement("b");b.textContent=label;button.append(b);
     }
   }
   icon.innerHTML=controlIcon(path);
   let ornament=button.querySelector(".cem-ornament");
   if(!ornament){ornament=document.createElement("i");ornament.className="cem-ornament";ornament.setAttribute("aria-hidden","true");button.append(ornament);}
   ornament.innerHTML=controlIcon(theme.shape,"cem-frame");
   button.setAttribute("aria-label",button.querySelector("b")?.textContent??action);
 }
 return theme;
}
export const controlThemes=Object.freeze(themes);
