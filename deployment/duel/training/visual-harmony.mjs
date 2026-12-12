// Screen-space key direction: -1 lights from the left, 1 from the right.
const preset = (light, shade, dust, panel, key, backdrop = null, enemies = {}) =>
  Object.freeze({
    light, shade, dust, dustCore: light, panel: panel + "ee", trim: light,
    key, backdrop, enemies: Object.freeze(enemies)
  });

const redrawn = new Set(["bamboo_imp","stone_guardian","wind_sprite","kite_phantom","mudskipper","fiddler_crab","meatball_mimic","noodle_yokai","persimmon_sprite","tea_sorcerer","leopard_cat_assassin","ancient_tree_spirit","rainbow_barbet","tung_fairy","wafer_sentinel","cleanroom_android","glass_chimera","patrol_drone"]);
const chapter2Enemies = (...names) => Object.fromEntries(names.map(name =>
  ["chapter2/enemies/" + name + ".webp", "chapter2/enemies/" + (redrawn.has(name)?"redraw-":"harmony-") + name.replaceAll("_","-") + ".webp"]
));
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
    "chapter2/backgrounds/stage01/harmony.webp",chapter2Enemies("bamboo_imp","stone_guardian","wind_sprite")),
  ch2_stage02: preset("#bfdae1","#33414c","#aab8b3","#24343e",1,"chapter2/backgrounds/stage02/harmony.webp",
    chapter2Enemies("mudskipper","fiddler_crab","kite_phantom")),
  ch2_stage03: preset("#e9bc86","#51362c","#b59e89","#322921",-1,"chapter2/backgrounds/stage03/harmony.webp",
    chapter2Enemies("meatball_mimic","noodle_yokai","persimmon_sprite","tea_sorcerer")),
  ch2_stage04: preset("#b6cfaa","#263e3d","#8d9e86","#213333",-1,"chapter2/backgrounds/stage04/harmony.webp",
    chapter2Enemies("leopard_cat_assassin","rainbow_barbet","ancient_tree_spirit","tung_fairy")),
  ch2_stage05: preset("#abd5d9","#293c42","#82979c","#222f3a",1,
    "chapter2/backgrounds/stage05/harmony.webp",chapter2Enemies("wafer_sentinel","patrol_drone","cleanroom_android","glass_chimera")),
  ch2_stage06: preset("#cabcdf","#3b344c","#a29ab2","#292536",-1,
    "chapter2/backgrounds/stage06/harmony.webp",{"chapter2/boss/zephyr_x.webp":"chapter2/boss/redraw-executive.svg"})
});

// Character art is mandatory for chapter two, not an optional scene grading feature.
export const chapter2PaintedArt = Object.freeze(Object.assign({}, ...Object.entries(harmonyStages)
  .filter(([stage])=>stage.startsWith("ch2_")).map(([,p])=>p.enemies)));
export function chapter2EnemyArt(path) {
  return typeof path==="string"&&Object.hasOwn(chapter2PaintedArt,path)?chapter2PaintedArt[path]:null;
}
export function stageHarmony(stage, enabled) {
  return enabled && Object.hasOwn(harmonyStages, stage) ? harmonyStages[stage] : null;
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

// Legacy backgrounds retain their landmarks; grade only the background layer.
// Cache one viewport-sized result, never apply this filter to actors or HUD.
const legacyGrades=Object.freeze({lawn:"saturate(.84) contrast(.94)",cafeteria:"saturate(.86) contrast(.94)",materials:"saturate(.80) contrast(.95)",delta:"saturate(.86) contrast(.94)"});
export function legacyBackdropGrade(stage) {
  return Object.hasOwn(legacyGrades,stage) ? legacyGrades[stage] : null;
}
