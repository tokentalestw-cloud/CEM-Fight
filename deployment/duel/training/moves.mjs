// Combat Engine 3.0 — Authoritative Move Timelines, Physics Profiles & Combo Cancel Rules
// Frame counts at fixed 60Hz. Box format: [frontMinX, frontMaxX, halfDepthY, minZ, maxZ].
import {additions} from "./roster-data.mjs";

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

// 6 NTHU Solo Campaign Fantasy Opponents (distinct archetypes, zero mechanical devices!)
export const soloWaveRoster = [
  {
    stage: "lawn", stageTitle: "清華大草坪", enemyId: "squirrel", baseId: "wei",
    name: "靈尾松鼠精", count: 3, hp: 230, speed: 248, scale: 0.88,
    art: "enemy-squirrel.png", color: "#4fe3d2", style: "acrobat"
  },
  {
    stage: "cafeteria", stageTitle: "清華小吃部", enemyId: "chef", baseId: "fu",
    name: "食神鐵鍋主廚", count: 3, hp: 290, speed: 204, scale: 1.02,
    art: "enemy-chef.png", color: "#ff8c42", style: "brawler"
  },
  {
    stage: "library", stageTitle: "清華圖書館", enemyId: "scholar", baseId: "min",
    name: "古籍靈墨術士", count: 3, hp: 275, speed: 200, scale: 0.96,
    art: "enemy-scholar.png", color: "#6ad8ff", style: "memory"
  },
  {
    stage: "plum", stageTitle: "清大梅園", enemyId: "swordsman", baseId: "xiang",
    name: "寒梅孤影劍客", count: 3, hp: 320, speed: 252, scale: 1.00,
    art: "enemy-swordsman.png", color: "#9ec9ff", style: "blade"
  },
  {
    stage: "materials", stageTitle: "清大材料館前", enemyId: "golem", baseId: "sheng",
    name: "晶相岩脈巨靈", count: 3, hp: 385, speed: 172, scale: 1.12,
    art: "enemy-golem.png", color: "#c59cff", style: "vanguard"
  },
  {
    stage: "delta", stageTitle: "台達館前面", enemyId: "phoenix", baseId: "qi",
    name: "赤曜靈羽炎凰", count: 3, hp: 360, speed: 236, scale: 1.06,
    art: "enemy-phoenix.png", color: "#ff6680", style: "crystal"
  }
];
