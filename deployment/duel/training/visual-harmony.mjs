import { CH2_ENEMIES } from "./chapter2-data.mjs";

// Screen-space key direction: -1 lights from the left, 1 from the right.
const preset = (light, shade, dust, panel, key, backdrop = null, enemies = {}) =>
  Object.freeze({
    light, shade, dust, dustCore: light, panel: panel + "ee", trim: light,
    key, backdrop, enemies: Object.freeze(enemies)
  });

// Regular Chapter 2 actors already use the production sprite in the combat model.
// The atmosphere preset never swaps back to the old geometric sprite, even in rollback.
const chapter2Enemies = stage => Object.fromEntries(
  Object.values(CH2_ENEMIES).filter(enemy => enemy.stage === stage).map(({assetRef}) => {
    const art = assetRef + ".webp";
    return [art, art];
  })
);
const campus = Object.freeze({
  "enemy-campus-dog.webp":"harmony-campus-dog.webp",
  "enemy-squirrel.png":"harmony-campus-squirrel.webp"
});

export const harmonyStages = Object.freeze({
  lawn: preset("#e5cfa0","#303929","#b7ac90","#222921",-1,null,campus),
  cafeteria: preset("#e2ac75","#423128","#a99d8e","#2e2320",1,null,campus),
  library: preset("#afd4d5","#263843","#999f9e","#21303b",1,"harmony-library.webp",campus),
  plum: preset("#e3b8ae","#483742","#bba39b","#312731",-1,"harmony-plum.webp",campus),
  materials: preset("#acd1d1","#283740","#8d9eaa","#222e37",1,null,campus),
  delta: preset("#ebc596","#453728","#b4a18b","#2f2724",-1),
  ch2_stage01: preset("#dfc397","#252d29","#bdb097","#192520",-1,
    "chapter2/backgrounds/stage01/harmony.webp",chapter2Enemies("ch2_stage01")),
  ch2_stage02: preset("#bfdae1","#33414c","#aab8b3","#24343e",1,"chapter2/backgrounds/stage02/harmony.webp",
    chapter2Enemies("ch2_stage02")),
  ch2_stage03: preset("#e9bc86","#51362c","#b59e89","#322921",-1,"chapter2/backgrounds/stage03/harmony.webp",
    chapter2Enemies("ch2_stage03")),
  ch2_stage04: preset("#b6cfaa","#263e3d","#8d9e86","#213333",-1,"chapter2/backgrounds/stage04/harmony.webp",
    chapter2Enemies("ch2_stage04")),
  ch2_stage05: preset("#abd5d9","#293c42","#82979c","#222f3a",1,
    "chapter2/backgrounds/stage05/harmony.webp",chapter2Enemies("ch2_stage05")),
  ch2_stage06: preset("#cabcdf","#3b344c","#a29ab2","#292536",-1,
    "chapter2/backgrounds/stage06/harmony.webp",{"chapter2/boss/redraw-zephyr-executive.webp":"chapter2/boss/redraw-zephyr-executive.webp"})
});

const campus41 = {
  ...campus,
  "enemy-bike-admin.webp":"harmony-bike-admin.webp",
  "enemy-strange-person.webp":"harmony-strange-person.webp"
};
const delta41 = {
  "@hy":"harmony-hy.webp",
  "enemy-george.webp":"harmony-george.webp",
  "enemy-tr.webp":"harmony-tr.webp"
};
const backdrops41 = {
  lawn:"harmony-lawn.webp",
  cafeteria:"harmony-cafeteria.webp",
  materials:"harmony-materials.webp",
  delta:"harmony-delta.webp"
};
export const harmony41Stages = Object.freeze(Object.fromEntries(Object.entries(harmonyStages).map(([key, base]) => [
  key,Object.freeze({
    ...base,
    backdrop:backdrops41[key] ?? base.backdrop,
    enemies:Object.freeze(key==="delta" ? delta41 : ["lawn","cafeteria","materials","library","plum"].includes(key) ? campus41 : key==="ch2_stage01" ? {...base.enemies,"chapter2/enemies/redraw-bamboo-imp.webp":"chapter2/enemies/harmony-bamboo-imp.webp"} : base.enemies),
    foreground:key==="ch2_stage01" ? "chapter2/backgrounds/stage01/harmony-bamboo-canopy.webp" : null,
    polish:true
  })
])));

export function stageHarmony(stage, enabled, polish=false) {
  const list=polish?harmony41Stages:harmonyStages;
  return enabled && Object.hasOwn(list, stage) ? list[stage] : null;
}

export function drawHarmonyBackdrop(ctx, image, w, h, cameraX) {
  const cover = Math.max(w / image.naturalWidth, h / image.naturalHeight) * 1.035;
  const dw = image.naturalWidth * cover;
  const dh = image.naturalHeight * cover;
  const drift = Math.max(-1, Math.min(1, (cameraX - 480) / 260));
  ctx.save();
  ctx.resetTransform();
  ctx.drawImage(image, (w - dw) * (.5 + drift * .32), (h - dh) * .50, dw, dh);
  ctx.restore();
}

// Independent RGBA layer. Art contains only upper-corner silhouettes.
export function drawHarmonyCanopy(ctx, image, w, h, cameraX) {
  const dx=Math.max(-1,Math.min(1,(cameraX-480)/260)) * w * .018;
  ctx.save();
  ctx.resetTransform();
  ctx.globalAlpha=.55;
  ctx.drawImage(image,-w*.022-dx,0,w*1.044,h*.63);
  ctx.restore();
}

// Legacy backgrounds retain their landmarks; grade only the background layer.
// Cache one viewport-sized result, never apply this filter to actors or HUD.
const legacyGrades=Object.freeze({lawn:"saturate(.84) contrast(.94)",cafeteria:"saturate(.86) contrast(.94)",materials:"saturate(.80) contrast(.95)",delta:"saturate(.86) contrast(.94)"});
export function legacyBackdropGrade(stage) {
  return Object.hasOwn(legacyGrades,stage) ? legacyGrades[stage] : null;
}
