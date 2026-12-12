// CEM Fight — Chapter 2: Wind City: The Hsinchu Uprising (風城異變・竹塹之戰)
// Data-driven stage definitions, 18 enemies, Final Boss Zephyr-X, and Asset Manifest.

export const CHAPTER2_META = {
  id: "ch2",
  number: 2,
  titleZh: "風城異變・竹塹之戰",
  titleEn: "Wind City: The Hsinchu Uprising",
  subtitle: "竹塹古城 → 南寮港灣 → 客家山城 → 神木禁地 → 晶核工廠 → 最終 Boss：天晶總裁 Zephyr-X",
  nextChapterId: "ch3", // Future Chapter 3 extension hook
  targetPlaytimeMinutes: [16, 24]
};

export const CH2_ASSET_MANIFEST = {
  version: "2.0.0-beta",
  basePath: "/duel/art/chapter2",
  backgrounds: {
    ch2_stage01: {
      main: "chapter2/backgrounds/stage01/bg.webp",
      thumb: "chapter2/backgrounds/stage01/bg.webp",
      type: "generated-art+parallax"
    },
    ch2_stage02: {
      main: "chapter2/backgrounds/stage02/bg.webp",
      thumb: "chapter2/backgrounds/stage02/bg.webp",
      type: "generated-art+parallax"
    },
    ch2_stage03: {
      main: "chapter2/backgrounds/stage03/bg.webp",
      thumb: "chapter2/backgrounds/stage03/bg.webp",
      type: "generated-art+parallax"
    },
    ch2_stage04: {
      main: "chapter2/backgrounds/stage04/bg.webp",
      thumb: "chapter2/backgrounds/stage04/bg.webp",
      type: "generated-art+parallax"
    },
    ch2_stage05: {
      main: "chapter2/backgrounds/stage05/bg.webp",
      thumb: "chapter2/backgrounds/stage05/bg.webp",
      type: "generated-art+parallax"
    },
    ch2_stage06: {
      main: "chapter2/backgrounds/stage06/bg.webp",
      thumb: "chapter2/backgrounds/stage06/bg.webp",
      type: "generated-art+parallax"
    }
  },
  boss: {
    ch2_boss_zephyr_x: {
      sprite: "chapter2/boss/redraw-zephyr-executive.webp",
      type: "generated-art+rig-fx"
    }
  },
  enemies: {
    // Production campaign waves use the illustrated assetRef per enemy.
    // Procedural drawing remains for diagnostic actors that lack a sprite reference.
    fallbackMode: "procedural-distinct"
  },
  audio: {
    ch2_stage01: {theme: "ancient_wind", label: "東方古城與竹林風聲", type: "procedural-webaudio"},
    ch2_stage02: {theme: "harbor_breeze", label: "海浪、海風、活潑冒險", type: "procedural-webaudio"},
    ch2_stage03: {theme: "hakka_market", label: "溫暖市集與輕快節奏", type: "procedural-webaudio"},
    ch2_stage04: {theme: "mystic_grove", label: "神秘森林與低沉環境音", type: "procedural-webaudio"},
    ch2_stage05: {theme: "crystal_factory", label: "電子節奏與機械運作聲", type: "procedural-webaudio"},
    ch2_stage06: {theme: "zephyr_boss", label: "史詩管弦與電子融合（三階段動態）", type: "procedural-webaudio"}
  }
};

// Shared AI Archetype identifiers (all 9 required types)
export const CH2_AI_TYPES = Object.freeze({
  FAST_MELEE: "ch2_fast_melee",
  HEAVY_MELEE: "ch2_heavy_melee",
  RANGED: "ch2_ranged",
  FLYING: "ch2_flying",
  CHARGER: "ch2_charger",
  ASSASSIN: "ch2_assassin",
  SUPPORT: "ch2_support",
  SHIELDED: "ch2_shielded",
  BOSS: "ch2_boss_zephyr_x"
});

// 18 Regular Enemies — Data-driven configuration
// Calibrated against Chapter 1 final regular enemies (HP 155–215, dmg 13–21, speed 94–202)
export const CH2_ENEMIES = {
  // ---- Stage 2-1: 竹塹古城・風起迎曦 (Diff 1.00) ----
  ch2_bamboo_imp: {
    id: "ch2_bamboo_imp",
    name: "竹葉小妖",
    nameEn: "Bamboo Imp",
    stage: "ch2_stage01",
    aiType: CH2_AI_TYPES.FAST_MELEE,
    maxHp: 145,
    speed: 178,
    damage: 12,
    attackRange: 84,
    attackCooldown: 56,
    detectionRange: 440,
    scale: 0.62,
    bodyHeight: 74,
    hitbox: [10, 86, 36, 0, 82],
    hurtbox: [24, 24, 74],
    knockback: 140,
    telegraphTicks: 10,
    difficultyMod: 1.0,
    color: "#57d98b",
    accent: "#d9ff9e",
    shape: "bamboo_imp",
    assetRef: "chapter2/enemies/redraw-bamboo-imp",
    animationSet: "fast_melee"
  },
  ch2_stone_guardian: {
    id: "ch2_stone_guardian",
    name: "風城石兵",
    nameEn: "Stone Guardian",
    stage: "ch2_stage01",
    aiType: CH2_AI_TYPES.HEAVY_MELEE,
    maxHp: 245,
    speed: 104,
    damage: 21,
    attackRange: 106,
    attackCooldown: 88,
    detectionRange: 420,
    scale: 0.96,
    bodyHeight: 118,
    hitbox: [12, 114, 46, 0, 116],
    hurtbox: [36, 34, 118],
    knockback: 265,
    telegraphTicks: 22,
    difficultyMod: 1.0,
    color: "#8fa6a8",
    accent: "#ffd57e",
    shape: "stone_guardian",
    assetRef: "chapter2/enemies/redraw-stone-guardian",
    animationSet: "heavy_melee"
  },
  ch2_wind_sprite: {
    id: "ch2_wind_sprite",
    name: "旋風精靈",
    nameEn: "Wind Sprite",
    stage: "ch2_stage01",
    aiType: CH2_AI_TYPES.RANGED,
    maxHp: 155,
    speed: 148,
    damage: 14,
    attackRange: 310,
    attackCooldown: 78,
    detectionRange: 520,
    scale: 0.74,
    bodyHeight: 88,
    hitbox: [8, 92, 38, 12, 92],
    hurtbox: [26, 24, 88],
    knockback: 175,
    telegraphTicks: 16,
    difficultyMod: 1.0,
    color: "#7bf0dc",
    accent: "#e3fff9",
    shape: "wind_sprite",
    projectileKind: "wind_blade",
    projectileSpeed: 410,
    assetRef: "chapter2/enemies/redraw-wind-sprite",
    animationSet: "ranged"
  },

  // ---- Stage 2-2: 南寮港灣・逆風海岸 (Diff 1.10) ----
  ch2_kite_phantom: {
    id: "ch2_kite_phantom",
    name: "風箏幽靈",
    nameEn: "Kite Phantom",
    stage: "ch2_stage02",
    aiType: CH2_AI_TYPES.FLYING,
    maxHp: 165,
    speed: 168,
    damage: 16,
    attackRange: 195,
    attackCooldown: 76,
    detectionRange: 520,
    scale: 0.78,
    bodyHeight: 92,
    hoverZ: 54,
    hitbox: [10, 112, 42, -16, 110],
    hurtbox: [28, 28, 92],
    knockback: 190,
    telegraphTicks: 18,
    difficultyMod: 1.1,
    color: "#ff7e6b",
    accent: "#5ce1ff",
    shape: "kite_phantom",
    assetRef: "chapter2/enemies/redraw-kite-phantom",
    animationSet: "flying"
  },
  ch2_mudskipper: {
    id: "ch2_mudskipper",
    name: "彈塗魚戰士",
    nameEn: "Mudskipper Fighter",
    stage: "ch2_stage02",
    aiType: CH2_AI_TYPES.CHARGER,
    maxHp: 175,
    speed: 162,
    damage: 15,
    attackRange: 150,
    attackCooldown: 66,
    detectionRange: 470,
    scale: 0.74,
    bodyHeight: 84,
    hitbox: [10, 104, 40, 0, 88],
    hurtbox: [28, 26, 84],
    knockback: 210,
    telegraphTicks: 15,
    difficultyMod: 1.1,
    color: "#4db8d6",
    accent: "#ffe082",
    shape: "mudskipper",
    assetRef: "chapter2/enemies/redraw-mudskipper",
    animationSet: "charger"
  },
  ch2_fiddler_crab: {
    id: "ch2_fiddler_crab",
    name: "招潮蟹",
    nameEn: "Fiddler Crab",
    stage: "ch2_stage02",
    aiType: CH2_AI_TYPES.HEAVY_MELEE,
    maxHp: 265,
    speed: 112,
    damage: 23,
    attackRange: 116,
    attackCooldown: 86,
    detectionRange: 430,
    scale: 0.94,
    bodyHeight: 102,
    hitbox: [12, 124, 48, 0, 108],
    hurtbox: [38, 34, 102],
    knockback: 295,
    telegraphTicks: 22,
    difficultyMod: 1.1,
    color: "#ff6f4c",
    accent: "#fff1d0",
    shape: "fiddler_crab",
    assetRef: "chapter2/enemies/redraw-fiddler-crab",
    animationSet: "heavy_melee"
  },

  // ---- Stage 2-3: 客家山城・百味妖市 (Diff 1.20) ----
  ch2_meatball_mimic: {
    id: "ch2_meatball_mimic",
    name: "貢丸怪",
    nameEn: "Meatball Mimic",
    stage: "ch2_stage03",
    aiType: CH2_AI_TYPES.CHARGER,
    maxHp: 195,
    speed: 166,
    damage: 17,
    attackRange: 168,
    attackCooldown: 68,
    detectionRange: 480,
    scale: 0.76,
    bodyHeight: 82,
    hitbox: [8, 102, 42, 0, 86],
    hurtbox: [30, 30, 82],
    knockback: 235,
    telegraphTicks: 16,
    difficultyMod: 1.2,
    color: "#d99b66",
    accent: "#fff0c4",
    shape: "meatball_mimic",
    assetRef: "chapter2/enemies/redraw-meatball-mimic",
    animationSet: "charger"
  },
  ch2_noodle_yokai: {
    id: "ch2_noodle_yokai",
    name: "米粉妖",
    nameEn: "Noodle Yokai",
    stage: "ch2_stage03",
    aiType: CH2_AI_TYPES.FAST_MELEE,
    maxHp: 175,
    speed: 158,
    damage: 16,
    attackRange: 148,
    attackCooldown: 64,
    detectionRange: 470,
    scale: 0.82,
    bodyHeight: 96,
    hitbox: [12, 152, 42, 10, 100],
    hurtbox: [28, 26, 96],
    knockback: 185,
    telegraphTicks: 14,
    difficultyMod: 1.2,
    color: "#f5ebd6",
    accent: "#e87848",
    shape: "noodle_yokai",
    assetRef: "chapter2/enemies/redraw-noodle-yokai",
    animationSet: "fast_melee"
  },
  ch2_persimmon_sprite: {
    id: "ch2_persimmon_sprite",
    name: "柿餅精靈",
    nameEn: "Persimmon Sprite",
    stage: "ch2_stage03",
    aiType: CH2_AI_TYPES.RANGED,
    maxHp: 170,
    speed: 144,
    damage: 16,
    attackRange: 320,
    attackCooldown: 76,
    detectionRange: 520,
    scale: 0.72,
    bodyHeight: 84,
    hitbox: [8, 86, 36, 10, 86],
    hurtbox: [26, 26, 84],
    knockback: 185,
    telegraphTicks: 16,
    difficultyMod: 1.2,
    color: "#ff8d2e",
    accent: "#ffe680",
    shape: "persimmon_sprite",
    projectileKind: "persimmon_disc",
    projectileSpeed: 390,
    assetRef: "chapter2/enemies/redraw-persimmon-sprite",
    animationSet: "ranged"
  },
  ch2_tea_sorcerer: {
    id: "ch2_tea_sorcerer",
    name: "擂茶法師",
    nameEn: "Tea Sorcerer",
    stage: "ch2_stage03",
    aiType: CH2_AI_TYPES.SUPPORT,
    maxHp: 205,
    speed: 126,
    damage: 17,
    attackRange: 270,
    attackCooldown: 92,
    detectionRange: 520,
    scale: 0.88,
    bodyHeight: 106,
    hitbox: [-40, 150, 56, 0, 110],
    hurtbox: [30, 28, 106],
    knockback: 195,
    telegraphTicks: 22,
    healAmount: 26,
    healCooldown: 240,
    difficultyMod: 1.2,
    color: "#6ea854",
    accent: "#f7d47c",
    shape: "tea_sorcerer",
    projectileKind: "tea_wave",
    projectileSpeed: 340,
    assetRef: "chapter2/enemies/redraw-tea-sorcerer",
    animationSet: "support"
  },

  // ---- Stage 2-4: 神木禁地・迷霧森林 (Diff 1.35) ----
  // Fantasy crystal-wind spirit forms (no realistic harm to wildlife)
  ch2_leopard_cat_assassin: {
    id: "ch2_leopard_cat_assassin",
    name: "石虎刺客",
    nameEn: "Leopard Cat Assassin",
    stage: "ch2_stage04",
    aiType: CH2_AI_TYPES.ASSASSIN,
    maxHp: 185,
    speed: 204,
    damage: 19,
    attackRange: 145,
    attackCooldown: 72,
    detectionRange: 520,
    scale: 0.8,
    bodyHeight: 90,
    hitbox: [12, 126, 40, 6, 94],
    hurtbox: [26, 26, 90],
    knockback: 200,
    telegraphTicks: 20,
    difficultyMod: 1.35,
    color: "#3ce8c8",
    accent: "#ffe680",
    shape: "leopard_cat_assassin",
    assetRef: "chapter2/enemies/redraw-leopard-cat-assassin",
    animationSet: "assassin"
  },
  ch2_ancient_tree_spirit: {
    id: "ch2_ancient_tree_spirit",
    name: "神木樹靈",
    nameEn: "Ancient Tree Spirit",
    stage: "ch2_stage04",
    aiType: CH2_AI_TYPES.HEAVY_MELEE,
    maxHp: 315,
    speed: 98,
    damage: 24,
    attackRange: 124,
    attackCooldown: 92,
    detectionRange: 440,
    scale: 1.06,
    bodyHeight: 128,
    hitbox: [10, 134, 52, 0, 126],
    hurtbox: [40, 36, 128],
    knockback: 310,
    telegraphTicks: 24,
    difficultyMod: 1.35,
    color: "#3f7a58",
    accent: "#66ffdd",
    shape: "ancient_tree_spirit",
    assetRef: "chapter2/enemies/redraw-ancient-tree-spirit",
    animationSet: "heavy_melee"
  },
  ch2_rainbow_barbet: {
    id: "ch2_rainbow_barbet",
    name: "五色鳥",
    nameEn: "Rainbow Barbet",
    stage: "ch2_stage04",
    aiType: CH2_AI_TYPES.FLYING,
    maxHp: 175,
    speed: 172,
    damage: 17,
    attackRange: 295,
    attackCooldown: 78,
    detectionRange: 540,
    scale: 0.74,
    bodyHeight: 84,
    hoverZ: 62,
    hitbox: [10, 96, 38, -14, 96],
    hurtbox: [26, 26, 84],
    knockback: 185,
    telegraphTicks: 18,
    difficultyMod: 1.35,
    color: "#38d9a9",
    accent: "#ff6b8b",
    shape: "rainbow_barbet",
    projectileKind: "prism_feather",
    projectileSpeed: 430,
    assetRef: "chapter2/enemies/redraw-rainbow-barbet",
    animationSet: "flying"
  },
  ch2_tung_fairy: {
    id: "ch2_tung_fairy",
    name: "桐花精靈",
    nameEn: "Tung Blossom Fairy",
    stage: "ch2_stage04",
    aiType: CH2_AI_TYPES.SUPPORT,
    maxHp: 195,
    speed: 142,
    damage: 15,
    attackRange: 280,
    attackCooldown: 96,
    detectionRange: 540,
    scale: 0.76,
    bodyHeight: 92,
    hoverZ: 34,
    hitbox: [-36, 138, 52, 0, 96],
    hurtbox: [26, 24, 92],
    knockback: 160,
    telegraphTicks: 22,
    healAmount: 32,
    healCooldown: 260,
    difficultyMod: 1.35,
    color: "#f4f8ff",
    accent: "#72ffe0",
    shape: "tung_fairy",
    projectileKind: "blossom_orb",
    projectileSpeed: 360,
    assetRef: "chapter2/enemies/redraw-tung-fairy",
    animationSet: "support"
  },

  // ---- Stage 2-5: 晶核工廠・失控科技 (Diff 1.50) ----
  ch2_wafer_sentinel: {
    id: "ch2_wafer_sentinel",
    name: "晶圓機兵",
    nameEn: "Wafer Sentinel",
    stage: "ch2_stage05",
    aiType: CH2_AI_TYPES.RANGED,
    maxHp: 215,
    speed: 146,
    damage: 19,
    attackRange: 340,
    attackCooldown: 74,
    detectionRange: 560,
    scale: 0.88,
    bodyHeight: 108,
    hitbox: [10, 102, 40, 12, 108],
    hurtbox: [30, 28, 108],
    knockback: 215,
    telegraphTicks: 18,
    difficultyMod: 1.5,
    color: "#52c4ff",
    accent: "#d6f2ff",
    shape: "wafer_sentinel",
    projectileKind: "wafer_disc",
    projectileSpeed: 460,
    assetRef: "chapter2/enemies/redraw-wafer-sentinel",
    animationSet: "ranged"
  },
  ch2_cleanroom_android: {
    id: "ch2_cleanroom_android",
    name: "無塵室機械人",
    nameEn: "Cleanroom Android",
    stage: "ch2_stage05",
    aiType: CH2_AI_TYPES.RANGED,
    maxHp: 230,
    speed: 138,
    damage: 22,
    attackRange: 350,
    attackCooldown: 88,
    detectionRange: 560,
    scale: 0.92,
    bodyHeight: 112,
    hitbox: [12, 260, 40, 16, 110],
    hurtbox: [30, 28, 112],
    knockback: 235,
    telegraphTicks: 26,
    difficultyMod: 1.5,
    color: "#dbe8f5",
    accent: "#a56eff",
    shape: "cleanroom_android",
    projectileKind: "laser_beam",
    projectileSpeed: 540,
    assetRef: "chapter2/enemies/redraw-cleanroom-android",
    animationSet: "ranged"
  },
  ch2_glass_chimera: {
    id: "ch2_glass_chimera",
    name: "琉璃幻獸",
    nameEn: "Glass Chimera",
    stage: "ch2_stage05",
    aiType: CH2_AI_TYPES.SHIELDED,
    maxHp: 285,
    speed: 162,
    damage: 22,
    attackRange: 145,
    attackCooldown: 78,
    detectionRange: 500,
    scale: 0.96,
    bodyHeight: 110,
    hitbox: [12, 134, 46, 0, 112],
    hurtbox: [36, 32, 110],
    knockback: 270,
    telegraphTicks: 20,
    shieldDuration: 150,
    shieldCooldown: 300,
    difficultyMod: 1.5,
    color: "#a2e8ff",
    accent: "#d68cff",
    shape: "glass_chimera",
    assetRef: "chapter2/enemies/redraw-glass-chimera",
    animationSet: "shielded"
  },
  ch2_patrol_drone: {
    id: "ch2_patrol_drone",
    name: "巡邏無人機",
    nameEn: "Patrol Drone",
    stage: "ch2_stage05",
    aiType: CH2_AI_TYPES.FLYING,
    maxHp: 190,
    speed: 176,
    damage: 18,
    attackRange: 330,
    attackCooldown: 76,
    detectionRange: 560,
    scale: 0.72,
    bodyHeight: 78,
    hoverZ: 66,
    hitbox: [8, 96, 38, -14, 92],
    hurtbox: [28, 26, 78],
    knockback: 180,
    telegraphTicks: 18,
    difficultyMod: 1.5,
    color: "#6be0ff",
    accent: "#ff5ca8",
    shape: "patrol_drone",
    projectileKind: "drone_bolt",
    projectileSpeed: 470,
    assetRef: "chapter2/enemies/redraw-patrol-drone",
    animationSet: "flying"
  }
};

// Final Boss: 天晶總裁 Zephyr-X (3-Phase Sovereign)
export const CH2_BOSS_ZEPHYR_X = {
  id: "ch2_boss_zephyr_x",
  name: "天晶總裁 Zephyr-X",
  nameEn: "Zephyr-X, Chief Executive of the Crystal Fab",
  role: "第二章最終 Boss · 晶圓廠生產危機",
  stage: "ch2_stage06",
  aiType: CH2_AI_TYPES.BOSS,
  isBoss: true,
  maxHp: 1080, // Calibrated for ~3–5 min intense 3-phase battle
  speed: 174,
  runSpeed: 268,
  scale: 1.48, // Imposing 2.5x–3x presence balanced for arena framing
  bodyHeight: 168,
  color: "#d4af37",
  accent: "#66f2ff",
  shape: "zephyr_x",
  art: "chapter2/boss/redraw-zephyr-executive.webp",
  introTicks: 210, // ~3.5 seconds skippable intro
  phases: [
    {
      phase: 1,
      id: "ancient_guardian",
      nameZh: "第一階段：Wafer 晶圓攻擊",
      nameEn: "Ancient Guardian",
      hpThreshold: 1.0,
      recoveryTicks: 64,
      cadence: 28,
      attacks: ["heavy_slash", "wafer", "mo"]
    },
    {
      phase: 2,
      id: "crystal_awakening",
      nameZh: "第二階段：機台 MO 異常",
      nameEn: "Crystal Awakening",
      hpThreshold: 0.7,
      recoveryTicks: 54,
      cadence: 24,
      shieldDuration: 180,
      attacks: ["wafer", "mo", "blink_strike", "stand"]
    },
    {
      phase: 3,
      id: "storm_cataclysm",
      nameZh: "第三階段：生產會議究責",
      nameEn: "Storm Cataclysm",
      hpThreshold: 0.3,
      recoveryTicks: 46,
      cadence: 20,
      attacks: ["wafer", "mo", "meeting", "stand"]
    }
  ]
};

// Six Chapter 2 Stages with multi-wave rosters, difficulty curves & parallax specs
export const CH2_STAGES = [
  {
    id: "ch2_stage01",
    index: 0,
    code: "2-1",
    stageTitle: "2-1 竹塹古城・風起迎曦",
    nameZh: "竹塹古城・風起迎曦",
    nameEn: "Ancient Gate — Rising Wind",
    timeOfDay: "dawn",
    difficultyMod: 1.0,
    targetMinutes: [2, 3],
    palette: {primary: "#3cb878", secondary: "#6d8a96", accent: "#f6c96b"},
    audioTheme: "ancient_wind",
    introText: "清晨九降風掠過迎曦門，受晶核感染的竹林精怪與古城石兵正逼近廣場。",
    waves: [
      {label: "第 1 波 · 迎曦風起", enemies: [["ch2_bamboo_imp", 2]]},
      {label: "第 2 波 · 古城守衛", enemies: [["ch2_bamboo_imp", 2], ["ch2_stone_guardian", 1]]},
      {label: "第 3 波 · 旋風合擊", enemies: [["ch2_bamboo_imp", 1], ["ch2_stone_guardian", 1], ["ch2_wind_sprite", 1]]}
    ]
  },
  {
    id: "ch2_stage02",
    index: 1,
    code: "2-2",
    stageTitle: "2-2 南寮港灣・逆風海岸",
    nameZh: "南寮港灣・逆風海岸",
    nameEn: "Harbor of the Wild Winds",
    timeOfDay: "afternoon",
    difficultyMod: 1.1,
    targetMinutes: [2, 3],
    palette: {primary: "#2a9df4", secondary: "#f0f7ff", accent: "#ff7e5f"},
    audioTheme: "harbor_breeze",
    introText: "午後海風捲起南寮彩箏，異變的潮間帶戰士與空中風箏幽靈封鎖了港灣碼頭。",
    waves: [
      {label: "第 1 波 · 潮間突襲", enemies: [["ch2_mudskipper", 2]]},
      {label: "第 2 波 · 逆風俯衝", enemies: [["ch2_kite_phantom", 1], ["ch2_mudskipper", 2]]},
      {label: "第 3 波 · 巨螯鎮港", enemies: [["ch2_fiddler_crab", 1], ["ch2_kite_phantom", 1], ["ch2_mudskipper", 1]]}
    ]
  },
  {
    id: "ch2_stage03",
    index: 2,
    code: "2-3",
    stageTitle: "2-3 客家山城・百味妖市",
    nameZh: "客家山城・百味妖市",
    nameEn: "Market of Enchanted Delights",
    timeOfDay: "dusk",
    difficultyMod: 1.2,
    targetMinutes: [3, 4],
    palette: {primary: "#f2993f", secondary: "#b84534", accent: "#ffd98a"},
    audioTheme: "hakka_market",
    introText: "黃昏紅磚老街燈籠高掛，受到晶核波動的貢丸、米粉、柿餅與擂茶靈怪鬧翻山城。",
    waves: [
      {label: "第 1 波 · 老街騷動", enemies: [["ch2_meatball_mimic", 2], ["ch2_noodle_yokai", 1]]},
      {label: "第 2 波 · 柿餅飛陣", enemies: [["ch2_persimmon_sprite", 2], ["ch2_meatball_mimic", 1]]},
      {label: "第 3 波 · 擂茶結界", enemies: [["ch2_tea_sorcerer", 1], ["ch2_noodle_yokai", 1], ["ch2_persimmon_sprite", 1]]},
      {label: "第 4 波 · 百味總動員", enemies: [["ch2_meatball_mimic", 1], ["ch2_noodle_yokai", 1], ["ch2_persimmon_sprite", 1], ["ch2_tea_sorcerer", 1]]}
    ]
  },
  {
    id: "ch2_stage04",
    index: 3,
    code: "2-4",
    stageTitle: "2-4 神木禁地・迷霧森林",
    nameZh: "神木禁地・迷霧森林",
    nameEn: "Forbidden Grove of Ancient Spirits",
    timeOfDay: "night",
    difficultyMod: 1.35,
    targetMinutes: [3, 4],
    palette: {primary: "#1e5645", secondary: "#1a3358", accent: "#52ffe8"},
    audioTheme: "mystic_grove",
    introText: "入夜紅檜神木林螢光閃爍，晶能化身的山林精靈在迷霧中展開策略包圍。",
    waves: [
      {label: "第 1 波 · 迷霧潛影", enemies: [["ch2_leopard_cat_assassin", 2]]},
      {label: "第 2 波 · 林冠震盪", enemies: [["ch2_rainbow_barbet", 1], ["ch2_leopard_cat_assassin", 1], ["ch2_ancient_tree_spirit", 1]]},
      {label: "第 3 波 · 桐花甦生", enemies: [["ch2_tung_fairy", 1], ["ch2_ancient_tree_spirit", 1], ["ch2_leopard_cat_assassin", 1]]},
      {label: "第 4 波 · 禁地試煉", enemies: [["ch2_leopard_cat_assassin", 1], ["ch2_ancient_tree_spirit", 1], ["ch2_rainbow_barbet", 1], ["ch2_tung_fairy", 1]]}
    ]
  },
  {
    id: "ch2_stage05",
    index: 4,
    code: "2-5",
    stageTitle: "2-5 晶核工廠・失控科技",
    nameZh: "晶核工廠・失控科技",
    nameEn: "Crystal Core Facility",
    timeOfDay: "midnight",
    difficultyMod: 1.5,
    targetMinutes: [3, 5],
    palette: {primary: "#38b6ff", secondary: "#845ef7", accent: "#e8f4ff"},
    audioTheme: "crystal_factory",
    introText: "深夜晶圓產線全面過載，突破無塵室機兵與琉璃幻獸，直逼浮空要塞升空核心！",
    hasAscensionOutro: true,
    waves: [
      {label: "第 1 波 · 晶圓警戒", enemies: [["ch2_wafer_sentinel", 2], ["ch2_patrol_drone", 1]]},
      {label: "第 2 波 · 雷射封鎖", enemies: [["ch2_cleanroom_android", 2], ["ch2_wafer_sentinel", 1]]},
      {label: "第 3 波 · 琉璃防線", enemies: [["ch2_glass_chimera", 1], ["ch2_patrol_drone", 1], ["ch2_cleanroom_android", 1]]},
      {label: "第 4 波 · 核心過載", enemies: [["ch2_wafer_sentinel", 1], ["ch2_cleanroom_android", 1], ["ch2_glass_chimera", 1], ["ch2_patrol_drone", 1]]}
    ]
  },
  {
    id: "ch2_stage06",
    index: 5,
    code: "2-6",
    stageTitle: "2-6 風城天穹・終極晶核",
    nameZh: "風城天穹・終極晶核",
    nameEn: "Citadel of the Crystal Storm",
    timeOfDay: "storm",
    difficultyMod: 1.6,
    targetMinutes: [3, 5],
    isBoss: true,
    bossId: "ch2_boss_zephyr_x",
    palette: {primary: "#2a1442", secondary: "#d4af37", accent: "#74f9ff"},
    audioTheme: "zephyr_boss",
    introText: "天晶廠最後一座機台突然停線。生產警報響起，天晶總裁 Zephyr-X 親自來究責。",
    waves: [
      {label: "最終決戰 · 天晶總裁 Zephyr-X", boss: "ch2_boss_zephyr_x", enemies: []}
    ]
  }
];

export const CH2_STAGE_MAP = Object.freeze(
  Object.fromEntries(CH2_STAGES.map(s => [s.id, s]))
);

export function isChapter2Stage(stageId) {
  return Object.hasOwn(CH2_STAGE_MAP, stageId);
}

// Per-stage asset loader / unloader with safe fallback
export class Chapter2AssetManager {
  constructor() {
    this.cache = new Map();
    this.activeStage = null;
  }

  getStageUrls(stageId) {
    const urls = [];
    const bg = CH2_ASSET_MANIFEST.backgrounds[stageId];
    if (bg?.main) urls.push(bg.main);
    if (stageId === "ch2_stage06" && CH2_ASSET_MANIFEST.boss.ch2_boss_zephyr_x?.sprite) {
      urls.push(CH2_ASSET_MANIFEST.boss.ch2_boss_zephyr_x.sprite, "chapter2/boss/fab-supervisors.webp", "chapter2/boss/fab-engineers.webp");
    }
    return urls;
  }

  loadImage(relUrl) {
    if (this.cache.has(relUrl)) return this.cache.get(relUrl);
    if (typeof Image === "undefined") {
      const stub = {src: "/duel/art/" + relUrl, complete: true, naturalWidth: 1280, naturalHeight: 720, failed: false};
      this.cache.set(relUrl, stub);
      return stub;
    }
    const img = new Image();
    img.decoding = "async";
    img.failed = false;
    img.onerror = () => { img.failed = true; };
    img.src = "/duel/art/" + relUrl;
    this.cache.set(relUrl, img);
    return img;
  }

  async preloadStage(stageId) {
    if (this.activeStage && this.activeStage !== stageId) {
      this.releaseUnused(stageId);
    }
    this.activeStage = stageId;
    const urls = this.getStageUrls(stageId);
    await Promise.all(urls.map(u => {
      const img = this.loadImage(u);
      return img.decode ? img.decode().catch(() => {}) : Promise.resolve();
    }));
  }

  releaseUnused(keepStageId) {
    const keep = new Set(this.getStageUrls(keepStageId));
    for (const [url, img] of this.cache.entries()) {
      if (!keep.has(url)) {
        try { img.src = ""; } catch {}
        this.cache.delete(url);
      }
    }
  }
}
