import {amplifyUltimate} from "./ultimate.mjs";
// Combat Engine 3.0 — Authoritative Move Timelines, Physics Profiles & Combo Cancel Rules
// Frame counts at fixed 60Hz. Box format: [frontMinX, frontMaxX, halfDepthY, minZ, maxZ].
import {signatures, skillIndex, upgradeSpecial} from "./signature-skills.mjs";
import {additions} from "./roster-data.mjs";
import {CH2_ENEMIES, CH2_BOSS_ZEPHYR_X} from "./chapter2-data.mjs";

const strike = (active, end, damage, box, extra = {}) => {
  const activeEnd = extra.windows?.at(-1)?.[1] ?? extra.activeEnd ?? (active + 4);
  return {
    start: active,
    activeEnd,
    end,
    damage,
    box,
    stun: 18,
    push: 170,
    lift: 0,
    stop: 3, // Default light hitstop: 3f = 50ms (2-3f light, 4-6f heavy, 6-8f strong skill)
    cost: 0,
    cooldown: 0,
    drive: 0,
    cancelStart: Math.max(active + 1, activeEnd - 2),
    cancelEnd: end - 1,
    ...extra
  };
};

export const profiles = {
  fu: {
    name: "福哥",
    color: "#ffa059",
    speed: 222,
    runSpeed: 334,
    walkRate: 8,
    accel: 2350,
    decel: 2700,
    jumpVel: 580,
    airControl: 0.54,
    guardMitigation: 0.72,
    style: "brawler",
    labels: ["崩拳", "震地", "超載"],
    moves: {
      Attack1: strike(8, 22, 12, [26, 99, 36, 48, 156], {stop: 2, drive: 145, stun: 17, push: 155}),
      Attack2: strike(8, 24, 15, [24, 115, 38, 46, 165], {stop: 3, drive: 195, stun: 19, push: 210}),
      Attack3: strike(12, 33, 21, [18, 126, 42, 42, 174], {push: 355, stop: 5, down: true, drive: 250}),
      DashAttack: strike(7, 24, 17, [16, 128, 42, 38, 162], {drive: 430, push: 295, stop: 4, stun: 21}),
      HeavyAttack: strike(15, 41, 30, [12, 142, 44, 38, 172], {push: 450, stop: 6, down: true, armor: true, break: 65, drive: 260}),
      AirAttack: strike(7, 26, 15, [6, 108, 42, -85, 89], {lift: 235, stop: 3}),
      skill1: strike(13, 36, 29, [18, 148, 49, 34, 167], {drive: 510, push: 470, down: true, stop: 7, cost: 25, cooldown: 210, armor: true, skillChain: true}),
      skill2: strike(16, 46, 25, [-104, 144, 72, 0, 102], {push: 250, lift: 435, stop: 6, cost: 32, cooldown: 340, jumpCancel: true, skillChain: true}),
      awaken: strike(19, 55, 45, [-126, 196, 84, 0, 210], {push: 490, lift: 420, down: true, stop: 8, cost: 72, cooldown: 580, armor: true})
    }
  },
  xiang: {
    name: "阿祥",
    color: "#6abaff",
    speed: 264,
    runSpeed: 392,
    walkRate: 10,
    accel: 2850,
    decel: 3100,
    jumpVel: 615,
    airControl: 0.70,
    guardMitigation: 0.70,
    style: "blade",
    labels: ["穿斬", "浮空刃", "刃域"],
    moves: {
      Attack1: strike(5, 17, 9, [22, 134, 32, 44, 162], {stop: 2, drive: 185, stun: 16}),
      Attack2: strike(6, 20, 12, [18, 150, 38, 46, 175], {stop: 2, drive: 230, stun: 17}),
      Attack3: strike(8, 27, 15, [10, 163, 40, 42, 192], {lift: 395, stop: 4, drive: 215, jumpCancel: true}),
      DashAttack: strike(5, 20, 14, [14, 156, 38, 36, 168], {drive: 455, push: 225, stop: 3, stun: 19}),
      HeavyAttack: strike(11, 34, 23, [7, 170, 43, 38, 172], {push: 315, stop: 5, break: 52, drive: 220}),
      AirAttack: strike(5, 21, 14, [4, 161, 44, -100, 108], {lift: 290, stop: 3, drive: 310}),
      skill1: strike(8, 28, 22, [6, 160, 42, 34, 171], {drive: 640, push: 230, stop: 6, cost: 21, cooldown: 160, skillChain: true}),
      skill2: strike(9, 25, 18, [6, 145, 56, 14, 222], {drive: 255, lift: 430, stop: 6, cost: 25, cooldown: 255, jumpCancel: true, skillChain: true}),
      awaken: strike(11, 49, 12, [-111, 160, 94, 9, 192], {
        activeEnd: 35,
        windows: [[11, 15], [21, 25], [30, 35]],
        push: 55,
        stop: 6,
        cost: 48,
        cooldown: 410,
        projectile: {pulse: 2, offset: 15, height: 90, depth: 74, radius: 48, speed: 465, life: 22, damage: 17}
      })
    }
  }
};

const standard = ["skill1", "skill2", "awaken"];
const known = {
  fu: {
    role: "蓄能拳師", hp: 460, mp: 100, mass: 1.12,
    passive: ["kinetic", "蓄能回饋", "重擊命中回復 8 點能量。"],
    skills: ["崩拳以霸體踏步突進。", "震地扭腰爆發使對手浮空。", "超載引發廣域烈焰震波。"],
    tags: ["fire", "impact", "fire"]
  },
  xiang: {
    role: "金屬刃師", hp: 460, mp: 100, mass: 0.98,
    passive: ["edge", "刃勢", "第三段普攻可提早銜接技能或追擊浮空。"],
    skills: ["穿斬壓低重心高速穿越斬擊。", "浮空刃踏步上挑將對手擊飛。", "刃域放出連續斬擊與遠程刃波。"],
    tags: ["metal", "metal", "metal"]
  }
};

for (const [id, p] of Object.entries(known)) {
  Object.assign(profiles[id], p);
  standard.forEach((key, i) => { profiles[id].moves[key].tag = p.tags[i]; });
  profiles[id].moves.HeavyAttack.tag = "impact";
  profiles[id].moves.DashAttack.tag = p.tags[0];
}

const stylePhysics = {
  sheng: {style: "vanguard",  accel: 1950, decel: 2450, jumpVel: 545, airControl: 0.46, guardMitigation: 0.86, runFactor: 1.42},
  qi:    {style: "crystal",   accel: 2250, decel: 2700, jumpVel: 585, airControl: 0.58, guardMitigation: 0.70, runFactor: 1.46},
  xuan:  {style: "botanical", accel: 2350, decel: 2750, jumpVel: 595, airControl: 0.62, guardMitigation: 0.70, runFactor: 1.46},
  chi:   {style: "magnet",    accel: 2500, decel: 2850, jumpVel: 600, airControl: 0.64, guardMitigation: 0.72, runFactor: 1.48},
  min:   {style: "memory",    accel: 2300, decel: 2750, jumpVel: 590, airControl: 0.60, guardMitigation: 0.70, runFactor: 1.46},
  wei:   {style: "lightning", accel: 3150, decel: 3350, jumpVel: 635, airControl: 0.78, guardMitigation: 0.68, runFactor: 1.52},
  yun:   {style: "molecule",  accel: 2400, decel: 2800, jumpVel: 595, airControl: 0.62, guardMitigation: 0.70, runFactor: 1.46}
};

for (const [id, p] of Object.entries(additions)) {
  const [start, end, base, reach] = p.basic;
  const sp = stylePhysics[id];
  const moves = {
    Attack1: strike(start, end, base, [14, reach, 39, 35, 153], {
      push: 125, stop: 2, drive: id === "wei" ? 210 : id === "sheng" ? 130 : 110
    }),
    Attack2: strike(start + 1, end + 1, base + 2, [16, reach + 11, 45, 32, 169], {
      push: 155, stop: 3, drive: id === "wei" ? 235 : 135
    }),
    Attack3: strike(start + 3, end + 7, base + 5, [10, reach + 26, 48, 34, 180], {
      lift: 255, push: 185, stop: 4, drive: 170, jumpCancel: true
    }),
    DashAttack: strike(Math.max(5, start - 1), end + 2, base + 4, [12, reach + 22, 44, 32, 166], {
      drive: id === "wei" ? 510 : id === "sheng" ? 420 : 360,
      push: id === "sheng" ? 310 : 215,
      stop: id === "sheng" ? 5 : 3,
      armor: id === "sheng"
    }),
    HeavyAttack: strike(start + 5, end + 17, base + 12, [8, reach + 34, 55, 27, 173], {
      tag: "impact", down: true, break: 56, push: 330, stop: 6, drive: 190, armor: id === "sheng"
    }),
    AirAttack: strike(start, end, base + 3, [4, reach + 24, 43, -90, 98], {
      lift: 205, stop: 3
    })
  };
  p.skills.forEach(([, , timing, design], i) => {
    const [warm, stopTick, damage, distance] = timing;
    const {projectile, depth = 54, back = 0, ...spec} = design;
    const defaultStop = i === 2 ? 7 : 6;
    moves[standard[i]] = strike(warm, stopTick, damage, [-back, distance, depth, 9, 182], {
      activeEnd: spec.windows?.at(-1)[1] ?? warm + 5,
      cost: [22, 27, 42][i],
      cooldown: [190, 270, 430][i],
      stop: spec.stop ? Math.min(8, Math.max(6, spec.stop)) : defaultStop,
      skillChain: i < 2,
      jumpCancel: Boolean(spec.lift),
      ...spec,
      ...(projectile ? {projectile: {pulse: 0, offset: 24, height: 76, depth, radius: 27, speed: 435, life: 38, damage}} : {})
    });
  });
  profiles[id] = {
    ...p,
    ...sp,
    runSpeed: Math.round(p.speed * sp.runFactor),
    labels: p.skills.map(s => s[0]),
    skills: p.skills.map(s => s[1]),
    moves
  };
}

// A timed R02 block opens a short shield counter window.
profiles.sheng.moves.guardCounter = strike(6,25,24,[4,132,57,16,155],{
  armor:true,break:42,push:290,drive:260,stop:5,tag:"impact"
});

for (const [id, profile] of Object.entries(profiles)) {
  for (const [key, index] of Object.entries(skillIndex)) {
    const move = upgradeSpecial(profile.moves[key], signatures[id][index][2]);
    profile.moves[key] = key === "awaken" ? amplifyUltimate(move) : move;
  }
}

// Chapter 1 Final Boss — HY (Electrochemistry Principal Investigator)
profiles.hy = {
  name: "HY",
  role: "第一章最終 Boss · 電化學主持",
  isBoss: true,
  color: "#4be8ff",
  hp: 560,
  mp: 135,
  mass: 1.16,
  speed: 224,
  runSpeed: 332,
  walkRate: 9,
  accel: 2500,
  decel: 2850,
  jumpVel: 590,
  airControl: 0.62,
  guardMitigation: 0.78,
  style: "electrochem",
  passive: ["redox", "電位過載", "電芯與 CV 曲線命中時回復能量並強化氧化還原衝擊。"],
  labels: ["雙芯電池", "狂丟論文", "CV充放電"],
  skills: [
    "連續投射 CR2032 鈕扣電池與 18650 圓柱鋰電池轟擊。",
    "甩出滿佈紅字批註的論文風暴，連續打擊並使對手減速。",
    "描繪大型 CV 氧化還原峰與充放電曲線，三段電位掃描引爆全場。"
  ],
  moves: {
    Attack1: strike(6, 20, 12, [18, 138, 40, 36, 158], {stop: 3, drive: 140, push: 155, tag: "electric", vfxKind: "coincell"}),
    Attack2: strike(7, 23, 15, [18, 152, 44, 34, 168], {stop: 3, drive: 175, push: 195, tag: "metal", vfxKind: "cell18650"}),
    Attack3: strike(10, 30, 20, [14, 168, 50, 28, 182], {lift: 320, push: 245, stop: 5, drive: 200, jumpCancel: true, tag: "electric", vfxKind: "cell18650"}),
    DashAttack: strike(6, 22, 16, [14, 156, 44, 32, 166], {drive: 410, push: 240, stop: 4, tag: "electric", vfxKind: "coincell"}),
    HeavyAttack: strike(13, 37, 28, [10, 174, 54, 24, 178], {push: 380, stop: 6, down: true, armor: true, break: 64, tag: "impact", vfxKind: "cell18650"}),
    AirAttack: strike(6, 22, 15, [6, 146, 44, -92, 102], {lift: 220, stop: 3, tag: "electric", vfxKind: "coincell"}),
    // Skill 1: Coin Cell (CR2032) + 18650 Cylindrical Cell dual battery barrage!
    skill1: strike(9, 36, 20, [10, 168, 56, 20, 174], {
      activeEnd: 24,
      windows: [[9, 14], [18, 24]],
      push: 290,
      stop: 6,
      cost: 24,
      cooldown: 165,
      tag: "electric",
      vfxKind: "battery",
      skillChain: true,
      projectiles: [
        {pulse: 0, kind: "coincell", offset: 34, height: 86, depth: 56, radius: 26, speed: 510, life: 36, damage: 18},
        {pulse: 1, kind: "cell18650", offset: 38, height: 74, depth: 64, radius: 34, speed: 430, life: 40, damage: 26}
      ]
    }),
    // Skill 2: 丟論文攻擊 (Flying red-marked thesis/manuscript barrage!)
    skill2: strike(10, 39, 17, [8, 186, 68, 16, 180], {
      activeEnd: 26,
      windows: [[10, 15], [19, 26]],
      push: 220,
      slow: 150,
      stop: 6,
      cost: 28,
      cooldown: 220,
      tag: "memory",
      vfxKind: "paper",
      skillChain: true,
      projectiles: [
        {pulse: 0, kind: "paper", offset: 32, height: 92, depth: 68, radius: 32, speed: 465, life: 38, damage: 17},
        {pulse: 1, kind: "paper", offset: 36, height: 68, depth: 68, radius: 34, speed: 495, life: 38, damage: 19}
      ]
    }),
    // Skill 3: 畫 CV 充放電曲線攻擊 (3-stage Anodic Peak -> Cathodic Peak -> Overcharge GCD Wave!)
    awaken: strike(11, 52, 18, [-96, 228, 112, 0, 198], {
      activeEnd: 39,
      windows: [[11, 16], [22, 27], [33, 39]],
      lift: 310,
      down: true,
      push: 320,
      stop: 7,
      armor: true,
      cost: 48,
      cooldown: 360,
      tag: "crystal",
      vfxKind: "cvcurve",
      projectile: {pulse: 2, kind: "cvcurve", offset: 42, height: 84, depth: 96, radius: 52, speed: 420, life: 32, damage: 24}
    })
  }
};

// Reinforcements are encounter-only; they never enter the playable roster.
export const hyReinforcements = [
  {id: "george", name: "George", color: "#ffb65f", hp: 95, x: 815, y: 416, scale: .79,
    art: "enemy-george.webp", cooldown: 75,
    move: strike(24, 49, 12, [12, 226, 58, 0, 164], {push: 540, stop: 4, vfxKind: "shout"})},
  {id: "tr", name: "TR", color: "#abf2ff", hp: 85, x: 825, y: 327, scale: .92,
    art: "enemy-tr.webp", cooldown: 114,
    move: strike(30, 54, 9, [8, 215, 52, 0, 137], {push: 0, stop: 3, immobilize: 78, vfxKind: "industry-freeze"})}
];
for (const ally of hyReinforcements) {
  profiles[ally.id] = {
    ...profiles.hy, name: ally.name, color: ally.color, hp: ally.hp, speed: 155,
    runSpeed: 210, isBoss: false, encounterOnly: true, style: "hy_support",
    moves: {skill1: ally.move}
  };
}

// Campus enemies have their own attacks and cannot be selected as researchers.
export const hyBalance = {hp: 680, recovery: 102, phaseTwoRecovery: 84, cadence: 29};

const campusEnemies = {
  squirrel: {name:"松鼠", baseId:"wei", hp:155, speed:153, scale:.49,
    art:"enemy-squirrel.png", style:"acrobat", bodyHeight:62},
  campus_dog: {name:"校狗", hp:175, speed:202, scale:.45,
    art:"enemy-campus-dog.webp", style:"campus_chase", bodyHeight:60, color:"#f4a557",
    moves:{Attack1:strike(9,26,13,[10,91,40,0,75],{drive:270,push:135,stop:3})}},
  bike_admin: {name:"鎖腳踏車的管理員", hp:215, speed:121, scale:.91,
    art:"enemy-bike-admin.webp", style:"campus_bike", color:"#e2a769",
    moves:{skill1:strike(47,73,21,[0,0,0,0,0],{
      push:280,stop:4,vfxKind:"bicycle",
      projectile:{pulse:0,kind:"bicycle",offset:44,height:49,depth:43,radius:30,speed:390,life:68,damage:21}
    })}},
  strange_person: {name:"奇怪人物", hp:195, speed:94, scale:.88,
    art:"enemy-strange-person.webp", style:"campus_sneak", color:"#bfc7ab",
    moves:{Attack1:strike(5,31,19,[5,81,36,28,129],{drive:145,push:220,stop:4})}}
};
for (const [id, enemy] of Object.entries(campusEnemies)) {
  if (!enemy.moves) continue;
  profiles[id] = {...profiles.fu, ...enemy, encounterOnly:true, runSpeed:enemy.speed * 1.27};
}

const campusWave = (stage, stageTitle, ...groups) => ({
  stage,stageTitle, enemies:groups.flatMap(([id,count]) =>
    Array.from({length:count}, () => ({...campusEnemies[id], id:campusEnemies[id].baseId ?? id})))
});

export const soloWaveRoster = [
  campusWave("lawn","清華大草坪",["squirrel",2],["campus_dog",1]),
  campusWave("cafeteria","清華小吃部",["campus_dog",2],["squirrel",1]),
  campusWave("library","清華圖書館",["strange_person",2],["squirrel",1]),
  campusWave("plum","清大梅園",["bike_admin",1],["strange_person",1],["campus_dog",1]),
  campusWave("materials","清大材料館前",["bike_admin",2],["campus_dog",1],["strange_person",1]),
  {stage:"delta",stageTitle:"第一章最終戰 · 台達館前",baseId:"hy",
    name:"第一章最終 Boss · HY",hp:hyBalance.hp,speed:184,scale:1.05,style:"boss_hy",isBoss:true}
];

// ============================================================================
// Chapter 2 — Wind City: Register 18 Regular Enemies + Final Boss Zephyr-X
// All marked encounterOnly: true so the playable 9-researcher roster & modular skins stay untouched.
// ============================================================================
for (const [id, spec] of Object.entries(CH2_ENEMIES)) {
  const tg = spec.telegraphTicks ?? 14;
  const ranged = Boolean(spec.projectileKind);
  const moves = {
    Attack1: strike(tg, tg + 22, spec.damage, spec.hitbox, {
      push: spec.knockback,
      drive: spec.aiType === "ch2_charger" ? 310 : spec.aiType === "ch2_assassin" ? 360 : 120,
      stop: spec.aiType === "ch2_heavy_melee" ? 5 : 3,
      down: spec.aiType === "ch2_heavy_melee",
      telegraph: tg
    })
  };
  if (ranged) {
    moves.skill1 = strike(tg + 4, tg + 28, spec.damage, [0, 0, 0, 0, 0], {
      push: spec.knockback,
      stop: 4,
      cooldown: spec.attackCooldown,
      telegraph: tg + 4,
      vfxKind: spec.projectileKind,
      projectile: {
        pulse: 0,
        kind: spec.projectileKind,
        offset: 34,
        height: spec.hoverZ ? 72 : 66,
        depth: 48,
        radius: spec.projectileKind === "laser_beam" ? 34 : 26,
        speed: spec.projectileSpeed ?? 410,
        life: 62,
        damage: spec.damage
      }
    });
  }
  if (spec.aiType === "ch2_support") {
    moves.skill2 = strike(22, 46, 0, [0, 0, 0, 0, 0], {
      cooldown: spec.healCooldown ?? 240,
      healAllies: spec.healAmount ?? 28,
      telegraph: 20,
      vfxKind: "heal_wave"
    });
  }
  if (spec.aiType === "ch2_shielded") {
    moves.skill2 = strike(14, 34, 0, [0, 0, 0, 0, 0], {
      cooldown: spec.shieldCooldown ?? 300,
      grantShield: spec.shieldDuration ?? 150,
      vfxKind: "crystal_shield"
    });
  }
  profiles[id] = {
    ...profiles.fu,
    name: spec.name,
    role: `第二章敵人 · ${spec.nameEn}`,
    color: spec.color,
    hp: spec.maxHp,
    speed: spec.speed,
    runSpeed: Math.round(spec.speed * 1.28),
    mass: spec.aiType === "ch2_heavy_melee" ? 1.45 : 1.0,
    isBoss: false,
    encounterOnly: true,
    isChapter2Enemy: true,
    aiType: spec.aiType,
    style: spec.aiType,
    moves
  };
}

// Final Boss: 天晶風皇 Zephyr-X (3-Phase Sovereign)
profiles.ch2_boss_zephyr_x = {
  ...profiles.hy,
  name: CH2_BOSS_ZEPHYR_X.name,
  role: CH2_BOSS_ZEPHYR_X.role,
  color: CH2_BOSS_ZEPHYR_X.color,
  hp: CH2_BOSS_ZEPHYR_X.maxHp,
  mp: 200,
  mass: 1.55,
  speed: CH2_BOSS_ZEPHYR_X.speed,
  runSpeed: CH2_BOSS_ZEPHYR_X.runSpeed,
  isBoss: true,
  encounterOnly: true,
  isChapter2Boss: true,
  style: "ch2_boss_zephyr_x",
  moves: {
    // Phase 1: Ancient Guardian
    Attack1: strike(16, 40, 20, [14, 178, 56, 0, 170], {push: 260, stop: 5, drive: 140, telegraph: 16, vfxKind: "zephyr_slash"}),
    HeavyAttack: strike(24, 54, 26, [-20, 210, 72, 0, 170], {push: 330, lift: 220, down: true, stop: 6, telegraph: 24, vfxKind: "ground_shockwave"}),
    DashAttack: strike(20, 44, 22, [10, 182, 54, 0, 160], {drive: 430, push: 280, stop: 5, telegraph: 20, vfxKind: "cyclone_dash"}),
    // Phase 2: Crystal Awakening
    skill1: strike(18, 48, 20, [10, 168, 56, 12, 168], {
      activeEnd: 34,
      windows: [[18, 24], [28, 34]],
      push: 240,
      stop: 5,
      cooldown: 140,
      telegraph: 18,
      vfxKind: "wafer_blades",
      projectiles: [
        {pulse: 0, kind: "wafer_disc", offset: 40, height: 92, depth: 58, radius: 30, speed: 460, life: 54, damage: 17},
        {pulse: 1, kind: "wafer_disc", offset: 44, height: 64, depth: 58, radius: 30, speed: 500, life: 54, damage: 18}
      ]
    }),
    skill2: strike(30, 62, 26, [10, 340, 52, 0, 176], {
      activeEnd: 46,
      push: 290,
      stop: 6,
      cooldown: 195,
      telegraph: 30,
      telegraphKind: "laser",
      vfxKind: "tracking_laser",
      projectile: {pulse: 0, kind: "laser_beam", offset: 42, height: 84, depth: 54, radius: 36, speed: 580, life: 42, damage: 24}
    }),
    // Phase 3: Storm Cataclysm (with mandatory SAFE ZONE!)
    awaken: strike(42, 82, 28, [-500, 500, 260, 0, 260], {
      activeEnd: 62,
      windows: [[42, 50], [54, 62]],
      lift: 280,
      down: true,
      push: 310,
      stop: 7,
      cooldown: 280,
      telegraph: 42,
      telegraphKind: "cataclysm_safe_zone",
      vfxKind: "storm_cataclysm"
    })
  }
};

