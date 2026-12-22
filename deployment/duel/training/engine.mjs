import {skillResource} from "./skill-resource.mjs";
import {bladeContact} from "./skyblades.mjs";
import {decoySpec} from "./skill-slice.mjs";
import {impactImpulse} from "./impact.mjs";
// CEM Fight — Combat Engine 3.0
// Fixed 60Hz Authoritative Simulation, 32-State CombatStateMachine, LF2 3D Physics,
// Configurable 100-150ms Input Buffer, Combo & Juggle Scaling, Zero-GC Tick Execution.

import {attackAnchor,swingSockets} from "./clips.mjs";
import {profiles, soloWaveRoster, hyReinforcements, hyBalance} from "./moves.mjs";
import {resetFabEncounter,stepFabEncounter} from "./fab-boss.mjs";
import {TAICHUNG,countyFoes} from './taichung.mjs';
import {MIAOLI,locals} from './miaoli.mjs';
import {CH2_STAGES, CH2_ENEMIES, CH2_BOSS_ZEPHYR_X} from "./chapter2-data.mjs";
import {combat} from "./tuning.mjs";
import {react} from "./reactions.mjs";
import {aiCommand} from "./ai.mjs";

import {bounds,cornered} from "./arena.mjs";

export const STEP = 1 / 60;
export {bounds};

export const COMBAT_STATES = Object.freeze([
  "Idle", "Walk", "RunStart", "RunLoop", "RunStop", "Turn",
  "JumpStart", "JumpRise", "JumpApex", "JumpFall", "Landing",
  "Attack1", "Attack2", "Attack3", "HeavyAttack", "AirAttack", "DashAttack",
  "GuardStart", "GuardLoop", "GuardHit", "GuardBreak", "Dodge",
  "HitLight", "HitHeavy", "Launch", "AirHit", "Knockdown", "GetUp",
  "Skill1", "Skill2", "Skill3", "Victory", "Defeat"
]);

const neutral = Object.freeze({x: 0, y: 0, held: {}});
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const approach = (v, target, max) => (v < target ? Math.min(target, v + max) : Math.max(target, v - max));

const disabledStates = new Set([
  "GuardBreak", "GuardHit", "HitLight", "HitHeavy",
  "Launch", "AirHit", "Knockdown", "GetUp", "Defeat", "Victory"
]);
const guardActiveStates = new Set(["GuardStart", "GuardLoop", "GuardHit"]);
const runActiveStates = new Set(["RunStart", "RunLoop"]);
const lightChain = ["Attack1", "Attack2", "Attack3"];
const skillKeys = ["skill1", "skill2", "awaken"];
const skillStates = {skill1: "Skill1", skill2: "Skill2", awaken: "Skill3"};
const bufferedActions = ["jump", "dash", "attack", "heavy", ...skillKeys];
const trackedHeldKeys = ["jump", "dash", "attack", "heavy", "guard", "run", "skill1", "skill2", "awaken", "trainingDummy"];

export class CombatStateMachine {
  static enter(f, nextState) {
    f.prevState = f.state;
    f.state = nextState;
    f.age = 0;
    f.move = null;
    f.moveKey = null;
    f.struck = false;
    f.contacts.clear();
    f.emitted.clear();
    f.presented = -1;
    f.dissolved = false;
  }

  static isDisabled(state) {
    return disabledStates.has(state);
  }

  static isGuarding(state) {
    return guardActiveStates.has(state);
  }
}

function enter(f, state) {
  CombatStateMachine.enter(f, state);
}

function createFighter(id, x, direction, slot = 0, team = slot, y = 372, extra = {}) {
  const profile = profiles[id] ?? profiles.xiang;
  const maxHp = extra.hp ?? profile.hp;
  return {
    id,
    displayName: extra.displayName ?? profile.name,
    enemyArt: extra.enemyArt ?? null,
    bodyHeight: extra.bodyHeight ?? null,
    visualScale: extra.visualScale ?? 1,
    aiStyle: extra.aiStyle ?? profile.style ?? "",
    speedOverride: extra.speed ?? null,
    slot,
    team,
    x,
    y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    face: direction,
    hp: maxHp,
    maxHp,
    guard: 100,
    energy: profile.mp,
    maxEnergy: profile.mp,
    aura: "",
    auraUntil: 0,
    reactionReady: 0,
    slowUntil: 0,
    shieldUntil: 0, shieldArt: null, defenseWeakUntil: 0, counterWallUntil: 0,
    rewindHistory:id==="min"?[]:null,
    aiGuardUntil: 0,
    shieldCounterUntil: 0,
    aiAttackCooldown: extra.initialAttackCooldown ?? 0,
    attackRecoveryMultiplier: extra.attackRecoveryMultiplier ?? 1,
    immobilizedUntil: 0,
    bindKind: null, bindArt: null, bindArtStart: 0, bindImmuneUntil: 0, burnUntil: 0,
    prevState: "Idle",
    state: "Idle",
    age: 0,
    move: null,
    moveKey: null,
    struck: false,
    freeze: 0,
    invul: 0,
    queued: new Map(),
    previous: {
      jump: false, dash: false, attack: false, heavy: false,
      guard: false, run: false, skill1: false, skill2: false, awaken: false, trainingDummy: false
    },
    heldAttack: 0,
    combo: 0,
    comboTimer: 0,
    stun: 0,
    cooldown: {skill1: 0, skill2: 0, awaken: 0},
    knock: false,
    counterStrike: 0,
    hitsTaken: 0,
    airLaunches: 0,
    airHits: 0,
    lastHit: -999,
    walkPhase: 0,
    contacts: new Set(),
    emitted: new Set(),
    presented: -1,
    dissolved: false
  };
}

export function hurtbox(f) {
  if (f.bodyHeight && f.state !== "Knockdown" && f.state !== "Defeat") {
    return [f.x - 23, f.x + 23, f.y - 15, f.y + 15, f.z + 3, f.z + f.bodyHeight];
  }
  if (f.state === "Knockdown" || f.state === "Defeat") {
    return [f.x - 28, f.x + 28, f.y - 18, f.y + 18, f.z, f.z + 34];
  }
  if (f.state === "Dodge" || f.state === "JumpStart" || f.state === "Landing") {
    return [f.x - 24, f.x + 24, f.y - 17, f.y + 17, f.z + 4, f.z + 122];
  }
  if (f.z > 6) {
    return [f.x - 25, f.x + 25, f.y - 18, f.y + 18, f.z + 12, f.z + 142];
  }
  return [f.x - 27, f.x + 27, f.y - 19, f.y + 19, f.z + 8, f.z + 145];
}

export function pushbox(f) {
  const size = 2/3;
  return [f.x - 26*size, f.x + 26*size, f.y - 15*size, f.y + 15*size, f.z, f.z + 48*size];
}

export function activePulse(f) {
  if (!f.move) return -1;
  if (f.move.windows) return f.move.windows.findIndex(([lo, hi]) => f.age >= lo && f.age < hi);
  return f.age >= f.move.start && f.age < f.move.activeEnd ? 0 : -1;
}

export function phase(f) {
  if (!f.move) return "—";
  if (activePulse(f) >= 0) return "Active";
  if (f.age < f.move.start) return "Startup";
  if (f.age < f.move.activeEnd) return "Gap";
  return f.age >= (f.move.cancelStart ?? f.move.activeEnd) ? "Cancel/Recovery" : "Recovery";
}

export function hitbox(f) {
  const pulse = activePulse(f);
  if (pulse < 0 || f.move.projectile?.pulse === pulse || f.move.projectiles?.some(entry=>entry.pulse===pulse) || f.move.spawnDecoy || (f.move.barrierTicks && pulse===0)) return null;
  const [start, end, depth, lo, hi] = f.move.box;
  return [
    f.x + f.face * (f.face === 1 ? start : end),
    f.x + f.face * (f.face === 1 ? end : start),
    f.y - depth / 2,
    f.y + depth / 2,
    Math.max(0, f.z + lo),
    f.z + hi
  ];
}

export function projectileHitbox(p) {
  const half = (p.depth ?? p.move?.projectile?.depth ?? 56) / 2;
  return [p.x - p.radius, p.x + p.radius, p.y - half, p.y + half, p.z - 23, p.z + 23];
}

export function intersects(a, b) {
  return a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2] && a[4] < b[5] && a[5] > b[4];
}

function receiveInput(f, input, bufferTicks) {
  const held = input.held || neutral.held;
  const pressed = input.pressed;
  for (let i = 0; i < bufferedActions.length; i++) {
    const action = bufferedActions[i];
    if ((held[action] && !f.previous[action]) || (pressed && pressed.has(action))) {
      f.queued.set(action, bufferTicks);
    }
  }
  if (held.attack && !f.previous.attack) f.heldAttack = 0;
  if (held.attack) f.heldAttack++;
  if (f.heldAttack >= 24 && f.previous.attack && !held.attack) {
    f.queued.set("heavy", bufferTicks);
  }
  for (let i = 0; i < trackedHeldKeys.length; i++) {
    const k = trackedHeldKeys[i];
    f.previous[k] = Boolean(held[k]);
  }
}

function takeBuffered(f, key) {
  return f.queued.delete(key);
}

const dodgeInvulTicks = f => (f.id === "wei" ? 18 : 16);

function repelNearbyOpponents(center, game, radiusX = 110, pushSpeed = 240) {
  const nearLeftWall = center.x < bounds.minX + 105;
  const nearRightWall = center.x > bounds.maxX - 105;
  for (let i = 0; i < game.players.length; i++) {
    const other = game.players[i];
    if (other === center || other.team === center.team || other.hp <= 0) continue;
    const dx = other.x - center.x;
    const dy = other.y - center.y;
    if (Math.abs(dx) < radiusX && Math.abs(dy) < 48) {
      const dir = nearLeftWall ? 1 : nearRightWall ? -1 : (Math.sign(dx) || -center.face || 1);
      other.vx = dir * pushSpeed;
    }
  }
}

function startMove(f, key, game) {
  const profile = profiles[f.id];
  const move = profile.moves[key];
  if (!move) return false;
  const isSkill = skillKeys.includes(key);
  if (isSkill) {
    if (!skillResource(move,f.cooldown[key],f.energy).ready) return false;
    f.cooldown[key] = move.cooldown;
    if (!game.freeEnergy || f !== game.players[0]) {
      f.energy = Math.max(0, f.energy - move.cost);
    }
  }
  enter(f, key === "guardCounter" ? "HeavyAttack" : skillStates[key] ?? key);
  f.move = move;
  f.moveKey = key;
  f.castOrigin = move.fixedOrigin ? {x:f.x,y:f.y,z:f.z,face:f.face} : null;
  if (move.evade) f.invul = Math.max(f.invul, move.evade);
  f.vx *= 0.28;
  f.vy *= 0.28;

  // Enforce fair AI post-attack recovery window & global multi-enemy stagger token
  const hero = game.players[0];
  if (f !== hero && !move.self) {
    const recMap = combat.aiRecoveryTicks ?? {easy: 96, normal: 72, hard: 52, boss: 54};
    let baseCd = recMap[game.level] ?? recMap.normal;
    if (f.aiStyle === "boss_hy") {
      baseCd = f.hp <= f.maxHp * .2 ? hyBalance.phaseTwoRecovery : hyBalance.recovery;
    } else if (f.aiStyle === "ch2_boss_zephyr_x") {
      const pIdx = clamp((f.bossPhase ?? 1) - 1, 0, 2);
      baseCd = CH2_BOSS_ZEPHYR_X.phases[pIdx].recoveryTicks;
    } else if(locals[f.id]||countyFoes[f.id]){
      baseCd=(locals[f.id]??countyFoes[f.id]).attackCooldown-(f.bossPhase===2?12:0);
    } else if (CH2_ENEMIES[f.id]) {
      baseCd = CH2_ENEMIES[f.id].attackCooldown;
    }
    f.aiAttackCooldown = Math.max(f.aiAttackCooldown ?? 0, baseCd * f.attackRecoveryMultiplier);
    if (hero && f.team !== hero.team) {
      game.aiGlobalAttackCooldown = Math.max(
        game.aiGlobalAttackCooldown ?? 0,
        combat.aiMultiAttackStaggerTicks ?? 38
      );
    }
  }

  // Chapter 2 Support healing & Shielded abilities & Telegraph danger/safe zones
  if (move.healAllies > 0) {
    let lowest = null;
    for (let i = 0; i < game.players.length; i++) {
      const ally = game.players[i];
      if (ally.team !== f.team || ally.hp <= 0 || ally.hp >= ally.maxHp) continue;
      if (!lowest || ally.hp / ally.maxHp < lowest.hp / lowest.maxHp) lowest = ally;
    }
    if (lowest) {
      lowest.hp = Math.min(lowest.maxHp, lowest.hp + move.healAllies);
      game.events.push({kind: "heal", x: lowest.x, y: lowest.y, z: lowest.z, amount: move.healAllies, targetSlot: lowest.slot});
    }
  }
  if (move.grantShield > 0) {
    f.shieldTicks = Math.max(f.shieldTicks ?? 0, move.grantShield);
    game.events.push({kind: "shield", x: f.x, y: f.y, z: f.z, sourceSlot: f.slot, duration: move.grantShield});
  }
  if (move.telegraph > 0 && game.telegraphs) {
    const dur = move.telegraph;
    if (move.telegraphKind === "cataclysm_safe_zone") {
      // Guarantee a reachable, clearly marked SAFE ZONE toward arena center
      const sx = clamp(hero ? hero.x + (hero.x > 480 ? -135 : 135) : 480, bounds.minX+100, bounds.maxX-100);
      const sy = clamp(hero ? hero.y : 376, bounds.minY+46, bounds.maxY-46);
      const safe = {kind: "safe", x: sx, y: sy, rx: 88, ry: 46, remaining: dur + 24, duration: dur + 24};
      game.activeSafeZone = safe;
      game.telegraphs.push(safe);
    } else if((locals[f.id]||countyFoes[f.id])&&!move.projectile&&!move.projectiles){
      const [lo,hi,depth]=move.box;
      game.telegraphs.push({kind:"circle",x:f.x+f.face*(lo+hi)/2,y:f.y,rx:(hi-lo)/2,ry:depth,remaining:dur,duration:dur});
    } else if (move.telegraphKind === "laser") {
      const lx = clamp(f.x + f.face * 185, bounds.minX, bounds.maxX);
      game.telegraphs.push({kind: "laser", x: lx, y: f.y, rx: 175, ry: 30, remaining: dur, duration: dur});
    } else if (f !== hero) {
      const tx = clamp(f.x + f.face * 86, bounds.minX, bounds.maxX);
      game.telegraphs.push({kind: "circle", x: tx, y: f.y, rx: 68, ry: 32, remaining: dur, duration: dur});
    }
  }

  const anchor = attackAnchor(f);
  game.events.push({
    kind: isSkill ? "skill-prep" : "swing",
    stage: "prep",
    x: anchor.x,
    y: anchor.y,
    z: anchor.z,
    id: f.id,
    move: key,
    sourceSlot: f.slot,
    color: profile.color,
    power: move.stop,
    tag: move.tag,
    face: f.face
  });
  if (isSkill) {
    // Also emit swing for audio/test listeners expecting `swing` on attack/skill startup
    game.events.push({
      kind: "swing",
      x: anchor.x,
      y: anchor.y,
      z: anchor.z,
      id: f.id,
      move: key,
      sourceSlot: f.slot,
      color: profile.color,
      power: move.stop,
      tag: move.tag,
      face: f.face
    });
  }
  return true;
}

function trySkillCancel(f, game, excludeKey = null) {
  for (let i = 0; i < skillKeys.length; i++) {
    const id = skillKeys[i];
    if (id === excludeKey) continue;
    if (f.queued.has(id) && startMove(f, id, game)) {
      takeBuffered(f, id);
      return true;
    }
  }
  return false;
}

function aerialStateForVelocity(vz) {
  if (vz > 85) return "JumpRise";
  if (vz < -85) return "JumpFall";
  return "JumpApex";
}

function transitionState(f, input, game) {
  const held = input.held || neutral.held;

  // 1. Active move timeline & cancel windows
  if (f.move) {
    const {move, moveKey, age} = f;
    const lightIdx = lightChain.indexOf(moveKey);
    const earlyEdge = f.id === "xiang" && moveKey === "Attack3" ? 3 : 0;
    const inRecoveryCancel = age >= move.activeEnd - earlyEdge;

    // Emit 4th-stage dissolve event when a skill enters recovery
    if (!f.dissolved && age >= move.activeEnd && skillKeys.includes(moveKey)) {
      f.dissolved = true;
      game.events.push({
        kind: "skill-dissolve",
        stage: "dissolve",
        x: f.x,
        y: f.y,
        z: f.z + 65,
        id: f.id,
        move: moveKey,
        sourceSlot: f.slot,
        color: profiles[f.id].color,
        face: f.face
      });
    }

    // Skill-to-Skill cancel (on hit or late active/recovery for chainable skills)
    if (move.skillChain && age >= move.activeEnd - 1 && trySkillCancel(f, game, moveKey)) return;

    // Normal / DashAttack / Heavy -> Skill cancel
    if (!skillKeys.includes(moveKey) && inRecoveryCancel && (f.struck || age >= move.activeEnd + 1) && trySkillCancel(f, game)) {
      return;
    }

    // Launcher -> Jump cancel into aerial follow-up!
    if (move.jumpCancel && f.struck && inRecoveryCancel && f.z === 0 && takeBuffered(f, "jump")) {
      enter(f, "JumpStart");
      return;
    }

    // Dodge cancel during recovery
    if (age >= move.activeEnd && f.z === 0 && takeBuffered(f, "dash")) {
      if (input.x) f.face = Math.sign(input.x);
      enter(f, "Dodge");
      f.invul = dodgeInvulTicks(f);
      return;
    }

    // DashAttack -> Attack2 chain
    if (moveKey === "DashAttack" && age >= move.activeEnd && age <= move.end && takeBuffered(f, "attack")) {
      startMove(f, "Attack2", game);
      return;
    }

    // 3-hit Light Attack chain: Attack1 -> Attack2 -> Attack3
    if (lightIdx >= 0 && lightIdx < 2 && age >= move.activeEnd - 1 && age <= move.end && takeBuffered(f, "attack")) {
      startMove(f, lightChain[lightIdx + 1], game);
      return;
    }

    if (age < move.end) return;
    enter(f, f.z > 0 ? aerialStateForVelocity(f.vz) : "Idle");
  }

  // 2. Non-move state locks, recovery & Ukemi
  switch (f.state) {
    case "Victory":
    case "Defeat":
      return;
    case "JumpStart":
      if (f.age < combat.jumpSquatTicks) return;
      f.vz = profiles[f.id].jumpVel ?? combat.defaultJumpVelocity;
      f.z = 0.05;
      enter(f, "JumpRise");
      game.events.push({kind: "dust", x: f.x, y: f.y, color: "#dcebf5", face: -f.face});
      break;
    case "Landing":
      // Allow immediate action cancel out of Landing buffer for responsive controls!
      if (f.age < combat.landingTicks) {
        if (trySkillCancel(f, game)) return;
        if (takeBuffered(f, "dash")) {
          if (input.x) f.face = Math.sign(input.x);
          enter(f, "Dodge");
          f.invul = dodgeInvulTicks(f);
          return;
        }
        if (takeBuffered(f, "heavy")) { startMove(f, "HeavyAttack", game); return; }
        if (takeBuffered(f, "attack")) { startMove(f, "Attack1", game); return; }
        if (f.age >= 1 && takeBuffered(f, "jump")) { enter(f, "JumpStart"); return; }
        return;
      }
      break;
    case "Dodge":
      if (f.age >= 7 && takeBuffered(f, "attack")) {
        if (input.x) f.face = Math.sign(input.x);
        startMove(f, "DashAttack", game);
        return;
      }
      if (f.age < 15) return;
      break;
    case "GuardHit":
      if (f.id === "sheng" && f.age >= 2 && f.shieldCounterUntil >= game.tick && takeBuffered(f,"attack")) {
        f.shieldCounterUntil=0;
        startMove(f,"guardCounter",game);
        return;
      }
      // Allow guard-roll / guard-jump out of blockstun so players are never pinned in corners!
      if (f.age >= 4 && f.z === 0) {
        if (takeBuffered(f, "dash")) {
          if (input.x) f.face = Math.sign(input.x);
          enter(f, "Dodge");
          f.invul = dodgeInvulTicks(f);
          game.events.push({kind: "dust", x: f.x, y: f.y, color: "#dcebf5", face: -f.face});
          return;
        }
        if (takeBuffered(f, "jump")) {
          if (input.x) f.face = Math.sign(input.x);
          enter(f, "JumpStart");
          return;
        }
      }
      if (f.age < 9) return;
      if (held.guard && f.z === 0) { enter(f, "GuardLoop"); return; }
      break;
    case "GuardBreak":
      if (f.age < 44) return;
      f.guard = 48;
      break;
    case "HitLight":
      if (f.age < f.stun) return;
      break;
    case "HitHeavy":
      if (f.z > 0 || f.age < f.stun) return;
      if (f.knock) {
        f.knock = false;
        enter(f, "Knockdown");
        game.events.push({kind: "dust", x: f.x, y: f.y, color: "#d8e6f0", power: 4});
        return;
      }
      break;
    case "Launch":
    case "AirHit":
      // Ukemi / Aerial Tech when stun expires while descending
      if (f.z > 12 && f.vz < 0 && f.age >= f.stun && !f.knock && (takeBuffered(f, "jump") || takeBuffered(f, "dash"))) {
        f.vz = 260;
        f.vx = (input.x ? Math.sign(input.x) : -f.face) * 210;
        f.invul = combat.ukemiWindowTicks;
        f.airHits = 0;
        enter(f, "JumpFall");
        game.events.push({kind: "ukemi", x: f.x, y: f.y, z: f.z + 50, color: profiles[f.id].color});
        return;
      }
      if (f.z > 0 || f.age < f.stun) return;
      if (f.knock) {
        f.knock = false;
        enter(f, "Knockdown");
        game.events.push({kind: "dust", x: f.x, y: f.y, color: "#d8e6f0", power: 4});
        return;
      }
      break;
    case "Knockdown":
      if (f.age < combat.knockdownTicks) return;
      enter(f, "GetUp");
      f.invul = combat.wakeInvulTicks;
      repelNearbyOpponents(f, game, 108, 235);
      return;
    case "GetUp":
      if (f.age < combat.getUpTicks) return;
      break;
  }

  // 3. Neutral / Locomotion / Guard / Action dispatch
  if (held.trainingDummy) {
    if (f.state !== "Idle") enter(f, "Idle");
    return;
  }

  // Allow Dodge or Jump directly out of an active Guard stance so cornered players can escape smoothly
  if (held.guard && f.z === 0) {
    if (guardActiveStates.has(f.state)) {
      if (takeBuffered(f, "dash")) {
        if (input.x) f.face = Math.sign(input.x);
        enter(f, "Dodge");
        f.invul = dodgeInvulTicks(f);
        game.events.push({kind: "dust", x: f.x, y: f.y, color: "#dcebf5", face: -f.face});
        return;
      }
      if (takeBuffered(f, "jump")) {
        if (input.x) f.face = Math.sign(input.x);
        enter(f, "JumpStart");
        return;
      }
    }
    if (f.state === "GuardStart") {
      if (f.age >= combat.guardStartTicks) enter(f, "GuardLoop");
    } else if (f.state !== "GuardLoop") {
      enter(f, "GuardStart");
    }
    return;
  }

  if (f.z === 0 && takeBuffered(f, "dash")) {
    if (input.x) f.face = Math.sign(input.x);
    enter(f, "Dodge");
    f.invul = dodgeInvulTicks(f);
    game.events.push({kind: "dust", x: f.x, y: f.y, color: "#dcebf5", face: -f.face});
    return;
  }

  if (f.z === 0 && takeBuffered(f, "jump")) {
    if (input.x) f.face = Math.sign(input.x);
    enter(f, "JumpStart");
    return;
  }

  const wasRunning = runActiveStates.has(f.state);
  const inputMag = Math.hypot(input.x, input.y);
  const reversingRun = wasRunning && input.x !== 0 && Math.sign(input.x) !== f.face;

  if (input.x && !reversingRun) {
    f.face = Math.sign(input.x);
  }

  if (trySkillCancel(f, game)) return;

  if (takeBuffered(f, "heavy")) {
    if (input.x) f.face = Math.sign(input.x);
    startMove(f, f.z > 0 ? "AirAttack" : "HeavyAttack", game);
    return;
  }

  if (takeBuffered(f, "attack")) {
    if (input.x) f.face = Math.sign(input.x);
    if (f.z > 0) {
      startMove(f, "AirAttack", game);
    } else if (input.y > 0.78) {
      startMove(f, "HeavyAttack", game);
    } else if (wasRunning || (held.run && inputMag > 0.25)) {
      startMove(f, "DashAttack", game);
    } else {
      startMove(f, "Attack1", game);
    }
    return;
  }

  // Aerial state progression: JumpRise -> JumpApex -> JumpFall
  if (f.z > 0) {
    const airNext = aerialStateForVelocity(f.vz);
    if (f.state !== airNext) enter(f, airNext);
    return;
  }

  // Natural grounded locomotion transitions:
  // Idle -> RunStart -> RunLoop -> Turn / RunStop -> Idle
  if (reversingRun) {
    f.face = Math.sign(input.x);
    enter(f, "Turn");
    game.events.push({kind: "dust", x: f.x, y: f.y, color: "#dcebf5", face: -f.face});
    return;
  }

  if (f.state === "Turn") {
    if (f.age < combat.turnTicks) return;
    enter(f, inputMag > 0.1 ? (held.run ? "RunLoop" : "Walk") : "Idle");
    return;
  }

  if (inputMag > 0.1) {
    if (held.run) {
      if (f.state === "RunStart") {
        if (f.age >= combat.runStartTicks) enter(f, "RunLoop");
      } else if (f.state !== "RunLoop") {
        enter(f, "RunStart");
        game.events.push({kind: "dust", x: f.x, y: f.y, color: "#dcebf5", face: -f.face});
      }
    } else if (f.state !== "Walk") {
      enter(f, "Walk");
    }
    return;
  }

  // Decelerating from run into RunStop -> Idle
  if (wasRunning || (Math.abs(f.vx) > 235 && f.state !== "RunStop")) {
    enter(f, "RunStop");
    game.events.push({kind: "dust", x: f.x, y: f.y, color: "#dcebf5", face: f.face});
    return;
  }
  if (f.state === "RunStop") {
    if (f.age < combat.runStopTicks && Math.abs(f.vx) > 25) return;
    enter(f, "Idle");
    return;
  }

  if (f.state !== "Idle") enter(f, "Idle");
}

function stepPhysics(f, input, events, tick) {
  if (f.freeze > 0) return;
  const profile = profiles[f.id];
  const length = Math.max(1, Math.hypot(input.x, input.y));
  const slowMul = tick < f.slowUntil ? 0.62 : 1;
  const baseWalk = f.speedOverride ?? profile.speed;
  const isRunning = runActiveStates.has(f.state) || f.state === "Turn";
  const runSpeed=f.speedOverride ? baseWalk*1.32 : profile.runSpeed ?? baseWalk*1.47;
  const topSpeed=(isRunning?runSpeed:baseWalk)*slowMul;

  const accelStep = (profile.accel ?? combat.groundAccel) * STEP;
  const decelStep = (profile.decel ?? combat.groundDecel) * STEP;

  if (f.state === "Dodge") {
    const dodgeSpeed = f.id === "wei" ? 565 : 505;
    f.vx = f.face * (f.age < 11 ? dodgeSpeed : dodgeSpeed * 0.45);
    f.vy = clamp(input.y, -1, 1) * 115;
  } else if (f.move) {
    if (f.age <= f.move.activeEnd && f.move.drive) {
      f.vx = f.face * f.move.drive;
    } else {
      f.vx = approach(f.vx, 0, decelStep * 0.85);
    }
    f.vy = approach(f.vy, 0, decelStep * 0.65);
  } else if (disabledStates.has(f.state)) {
    const airDrag = f.z > 0 ? 8 : f.state === "HitHeavy" || f.state === "GuardHit" ? 16 : 20;
    f.vx = approach(f.vx, 0, airDrag);
    f.vy = approach(f.vy, 0, airDrag);
  } else if (f.state === "RunStop") {
    f.vx = approach(f.vx, 0, combat.runStopDecel * STEP);
    f.vy = approach(f.vy, 0, combat.runStopDecel * STEP * 0.75);
  } else if (f.state === "Landing" || f.state === "JumpStart") {
    f.vx = approach(f.vx, 0, decelStep * 0.75);
    f.vy = approach(f.vy, 0, decelStep * 0.75);
  } else if (guardActiveStates.has(f.state)) {
    f.vx = approach(f.vx, 0, decelStep);
    f.vy = approach(f.vy, 0, decelStep);
  } else if (f.z > 0) {
    const airCtrl = profile.airControl ?? combat.defaultAirControl;
    const targetVx = (input.x / length) * topSpeed * 0.92;
    const targetVy = (input.y / length) * topSpeed * 0.62;
    f.vx = approach(f.vx, input.x ? targetVx : f.vx * 0.992, accelStep * airCtrl);
    f.vy = approach(f.vy, input.y ? targetVy : f.vy * 0.985, accelStep * airCtrl * 0.72);
  } else {
    const targetVx = (input.x / length) * topSpeed;
    const targetVy = (input.y / length) * topSpeed * 0.68;
    f.vx = approach(f.vx, targetVx, input.x ? accelStep : decelStep);
    f.vy = approach(f.vy, targetVy, input.y ? accelStep * 0.75 : decelStep * 0.75);
  }

  const startX=f.x,startY=f.y;
  f.x = clamp(f.x + f.vx * STEP, bounds.minX, bounds.maxX);
  f.y = clamp(f.y + f.vy * STEP, bounds.minY, bounds.maxY);

  if (f.z > 0 || f.vz > 0) {
    f.z = Math.max(0, f.z + f.vz * STEP);
    const inJuggle = f.state === "Launch" || f.state === "AirHit";
    const grav = (inJuggle ? combat.launchGravity * (1 + f.airHits * combat.juggleGravityGrowth) : combat.airGravity);
    const gravityScale=inJuggle ? 1 : f.vz>0 ? (f.vz<100?.81:1) : 1.10;
    f.vz -= grav * gravityScale * STEP;
    if (f.z === 0) {
      f.vz = 0;
      f.airLaunches = 0;
      f.airHits = 0;
      if (!f.move && !disabledStates.has(f.state)) {
        enter(f, "Landing");
      }
      events.push({kind: "dust", x: f.x, y: f.y, color: "#d6e7ef", power: 2});
      events.push({kind:"footstep",x:f.x,y:f.y,z:0,id:f.id,power:3});
    }
  }

  const oldStride=Math.floor(f.walkPhase);
  f.walkPhase += Math.hypot(f.x-startX,f.y-startY) / 24;
  if(f.z===0&&(f.state==="Walk"||f.state==="RunLoop")&&Math.floor(f.walkPhase)>oldStride){
    events.push({kind:"footstep",x:f.x,y:f.y,z:0,id:f.id,power:f.state==="RunLoop"?2:1});
  }
}

function separateFighters(a, b) {
  // Never trap dodging, jumping, knocked-down, waking-up, or corner-invulnerable fighters!
  if (
    a.state === "Dodge" || b.state === "Dodge" ||
    a.state === "GetUp" || b.state === "GetUp" ||
    a.state === "Knockdown" || b.state === "Knockdown" ||
    a.z > 22 || b.z > 22 ||
    (a.invul > 0 && (a.x < bounds.minX + 105 || a.x > bounds.maxX - 105)) ||
    (b.invul > 0 && (b.x < bounds.minX + 105 || b.x > bounds.maxX - 105))
  ) {
    return;
  }
  const boxA = pushbox(a), boxB = pushbox(b);
  if (!intersects(boxA, boxB)) return;
  const sign = b.x >= a.x ? 1 : -1;
  const xSpan = boxA[1] - boxA[0], ySpan = boxA[3] - boxA[2];
  const xGap = xSpan - Math.abs(a.x - b.x);
  const yGap = ySpan - Math.abs(a.y - b.y);
  // At the side wall, separate horizontally into the playable area. Otherwise
  // a shallow lane overlap can repeatedly undo every attempted depth movement.
  const atWall = Math.min(a.x,b.x) <= bounds.minX+.6 || Math.max(a.x,b.x) >= bounds.maxX-.6;
  if (atWall || xGap <= yGap * 1.65) {
    a.x = clamp(a.x - sign * xGap / 2, bounds.minX, bounds.maxX);
    b.x = clamp(a.x + sign * xSpan, bounds.minX, bounds.maxX);
    a.x = clamp(b.x - sign * xSpan, bounds.minX, bounds.maxX);
  } else {
    const direction = b.y >= a.y ? 1 : -1;
    a.y = clamp(a.y - direction * yGap / 2, bounds.minY, bounds.maxY);
    b.y = clamp(a.y + direction * ySpan, bounds.minY, bounds.maxY);
    a.y = clamp(b.y - direction * ySpan, bounds.minY, bounds.maxY);
  }
}

function resolveHitTier(move, moveKey) {
  if (skillKeys.includes(moveKey)) return "skill";
  if (moveKey === "HeavyAttack" || moveKey === "guardCounter" || moveKey === "Attack3" || move.down || (move.stop ?? 3) >= 5) return "heavy";
  return "light";
}

function damageFloor(f, game) {
  if (game.mode === "solo" && game.isBossStage && f.id === "hy" && !game.hyAlliesCalled) {
    return Math.ceil(f.maxHp * .2);
  }
  return game.freeHealth ? 1 : 0;
}

// Player ultimates commit immediately: normal hits deal damage but cannot cancel.
export function ultimateProtection(f, incoming, attacker, game) {
  if(!f?.move||f.moveKey!=="awaken"||f.state!=="Skill3"||f.hp<=0||f.age>=f.move.activeEnd)return false;
  if(profiles[f.id]?.encounterOnly||profiles[f.id]?.isBoss)return false;
  if(incoming?.breakArmor===true||incoming?.grab===true||incoming?.kind==="grab")return false;
  const boss=profiles[attacker?.id]?.isBoss||attacker?.id==="hy"||attacker?.id==="ch2_boss_zephyr_x";
  return !(boss&&(incoming?.down||incoming?.lift>240||incoming?.telegraphKind==="cataclysm_safe_zone"));
}
export function applyHit(a, b, move, point, game) {
  const committed=ultimateProtection(b,move,a,game);
  const block = guardActiveStates.has(b.state) && b.face * (a.x - b.x) >= 0;
  const combo = a.combo + 1;
  const bonus = a.id === "qi" && move.tag === "crystal" && b.aura === "crystal" && b.auraUntil >= game.tick ? 1.22 : 1;
  const blockRatio = b.id === "sheng" ? 0.14 : (1 - (profiles[b.id].guardMitigation ?? 0.72));
  const amount = Math.max(
    1,
    Math.round(
      move.damage *
      bonus *
      Math.max(combat.minimumDamage, 1 - (combo - 1) * combat.decay) *
      (block ? blockRatio : 1) *
      (b.shieldUntil > game.tick || (b.shieldTicks ?? 0) > 0 ? 0.52 : 1) *
      (b.defenseWeakUntil>game.tick ? 1.16 : 1) *
      (committed ? .7 : 1)
    )
  );
  if (move.telegraphKind === "cataclysm_safe_zone" && game.activeSafeZone) {
    const sz = game.activeSafeZone;
    const nx = (b.x - sz.x) / Math.max(1, sz.rx);
    const ny = (b.y - sz.y) / Math.max(1, sz.ry);
    if (nx * nx + ny * ny <= 1.05) {
      game.events.push({kind: "evade", x: b.x, y: b.y, z: b.z, targetSlot: b.slot});
      return;
    }
  }
  const armor = committed || (b.move?.armor && b.age < b.move.activeEnd && (b.moveKey!=="awaken"||profiles[b.id]?.encounterOnly||profiles[b.id]?.isBoss));
  const perfectGuard=block && b.state==="GuardStart" && b.age<=2;
  const counterHit=!block&&!armor&&b.move&&b.age<b.move.start;

  b.hp = Math.max(damageFloor(b, game), b.hp - amount);

  const moveKey = move.key ?? a.moveKey ?? "Attack1";
  const tier = resolveHitTier(move, moveKey);
  const rawStop = move.stop ?? (tier === "skill" ? 6 : tier === "heavy" ? 5 : 3);
  const stop = Math.max(2, Math.min(tier === "light" ? 3 : 5, Math.round(rawStop * combat.hitStopScale)));
  a.freeze = Math.max(a.freeze, stop);
  // Avoid repeated hit-stop stalling the protected cast indefinitely.
  b.freeze = Math.max(b.freeze, committed ? 0 : stop);

  if (!block) {
    b.counterStrike = 90;
    a.combo = combo;
    a.comboTimer = combat.comboWindow;
    b.hitsTaken++;
    b.lastHit = game.tick;
  } else {
    b.guard = Math.max(0, b.guard - Math.round((move.break ?? 22)*(perfectGuard?.58:1)));
  }

  if (b.hp === 0) {
    enter(b, "Defeat");
  } else if (block && b.guard === 0) {
    enter(b, "GuardBreak");
  } else if (block) {
    if (b.id === "sheng" && b.state === "GuardStart") b.shieldCounterUntil=game.tick+14;
    enter(b, "GuardHit");
    const push = impactImpulse(a,b,Math.min(175,Math.abs(move.push ?? 140)*.42),profiles[b.id].mass,1);
    b.vx=push.vx; b.vy=push.vy;
  } else if (!armor) {
    const wasAirborne = b.z > 2;
    if (wasAirborne) b.airHits++;
    if (move.lift > 0 && wasAirborne) b.airLaunches++;
    else if (move.lift > 0) b.airLaunches = 1;

    const isAiVsPlayer = b.slot === 0 && a.slot !== 0;
    const playerAntiGang = isAiVsPlayer && b.hitsTaken >= (combat.playerAntiGangMaxHits ?? 3);

    b.knock = Boolean(
      move.down ||
      playerAntiGang ||
      b.hitsTaken >= combat.maximumChain ||
      b.airLaunches > combat.maximumAirLaunches ||
      b.airHits > combat.maximumAirHits
    );
    const adjustedStun = isAiVsPlayer ? Math.max(9, Math.round((move.stun ?? 16) * 0.72)) : move.stun;
    b.stun = b.knock ? 18 : adjustedStun + (counterHit?3:0);

    let hitState = "HitLight";
    if (move.lift > 0 && !wasAirborne) {
      hitState = "Launch";
    } else if (wasAirborne) {
      hitState = "AirHit";
    } else if (b.knock || tier !== "light") {
      hitState = "HitHeavy";
    }
    enter(b, hitState);

    const attraction = a.id === "chi" && move.push < 0 && b.aura === "metal" && b.auraUntil >= game.tick ? 1.35 : 1;
    const weight = tier === "skill" ? 1.12 : tier === "heavy" ? 1.1 : 1;
    const push = impactImpulse(a,b,move.push,profiles[b.id].mass ?? 1,weight,combat.knockbackScale*attraction);
    b.vx=push.vx; b.vy=push.vy;
    if (move.lift > 0) {
      const gravPenalty = Math.max(0.55, 1 - b.airHits * 0.12);
      b.vz = (b.knock ? Math.min(move.lift, 265) : move.lift) * gravPenalty;
      if (b.z === 0) b.z = 0.05;
    } else if (wasAirborne) {
      b.vz = Math.max(b.vz, 175 * Math.max(0.45, 1 - b.airHits * 0.14));
    } else if (b.knock) {
      b.vz = 235;
      b.z = 0.05;
    }
    if (b.knock) {
      b.invul = 56;
      if (playerAntiGang) {
        repelNearbyOpponents(b, game, 128, 260);
      }
    }
  }

  if (block && b.counterWallUntil>game.tick) {
    b.counterWallUntil=0;
    game.pending.push({at:game.tick+8,source:b,target:a,vfxKind:"counter_wall_impact",action:{
      damage:19,range:145,depth:65,push:200,lift:0}});
  }
  if (!block) {
    if (move.defenseDebuff && b.hp>0) b.defenseWeakUntil=game.tick+move.defenseDebuff;
    if (move.followup && b.hp>0) game.pending.push({at:game.tick+move.followup.delay,source:a,target:b,key:moveKey,action:move.followup});
    if (move.chain && b.hp>0) {
      const {damage,range,depth}=move.chain;
      const next=game.players.find(target=>target!==b&&target.team!==a.team&&target.hp>0&&
        Math.abs(target.x-b.x)<=range&&Math.abs(target.y-b.y)<=depth&&Math.abs(target.z-b.z)<105);
      if(next)game.pending.push({at:game.tick+7,source:a,target:next,key:moveKey,anchor:{x:b.x,y:b.y,z:b.z},
        action:{damage,range,depth,push:60,lift:0}});
    }
    if (move.immobilize && !armor && b.hp > 0 && !b.knock && b.z <= 2) {
      b.bindKind = null;
      b.bindArt = null;
      b.bindArtStart=0;
      b.immobilizedUntil = game.tick + move.immobilize + stop;
      b.vx = 0; b.vy = 0;
      game.events.push({kind: "immobilized", x: b.x, y: b.y, z: 62, id: a.id, color: "#a9f6ff", power: 3});
    }
    if (move.bind && !armor && b.hp>0 && !b.knock && b.z<=2 && game.tick>=b.bindImmuneUntil) {
      const duration=profiles[b.id].isBoss?Math.min(14,move.bind.duration):move.bind.duration;
      b.immobilizedUntil=game.tick+duration+stop;
      b.bindKind=move.bind.kind;
      b.bindArt=a.id==="qi" && move.bind.kind==="crystal" ? moveKey==="awaken" ? "joints" : "prison" :
        a.id==="chi" && move.bind.kind==="metal" ? "magnet-hand" : null;
      b.bindArtStart=b.bindArt ? game.tick : 0;
      b.bindImmuneUntil=b.immobilizedUntil+84;
      b.vx=b.vy=0;
    }
    if (move.burn && b.hp>0 && game.tick>=b.burnUntil) {
      const {amount,pulses,interval}=move.burn;
      b.burnUntil=game.tick+interval*(pulses+1);
      for(let pulse=1;pulse<=pulses;pulse++)game.pending.push({
        at:game.tick+pulse*interval,amount,source:a,target:b,
        name:move.bind?.kind==="roots"?"根傷":"燃燒"
      });
    }
    if (move.slow) b.slowUntil = game.tick + move.slow;
    if (a.id === "fu" && moveKey === "HeavyAttack") {
      a.energy = Math.min(a.maxEnergy, a.energy + 8);
    }
    if (a.id === "hy") {
      a.energy = Math.min(a.maxEnergy, a.energy + 6);
    }
    const reaction = react(a, b, move.tag, game.tick);
    if (reaction) {
      if (a.id === "yun") a.energy = Math.min(a.maxEnergy, a.energy + 9);
      game.pending.push({...reaction, at: game.tick + reaction.delay, source: a, target: b});
    }
  }

  game.events.push({
    kind: block ? "block" : "hit",
    stage: "impact",
    tier,
    perfectGuard,counterHit:Boolean(counterHit), armored:committed,
    vfxKind: move.vfxKind ?? null,
    ...(move.fxFrom ? {fxFrom:move.fxFrom} : {}),
    x: point[0],
    y: point[1],
    z: point[2],
    amount,
    combo: a.combo,
    source: a.id,
    target: b.id,
    sourceSlot: a.slot,
    targetSlot: b.slot,
    move: moveKey,
    color: profiles[a.id].color,
    power: stop,
    tag: move.tag,
    face: a.face,
    guardBreak: block && b.guard === 0,
    knockdown: Boolean(b.knock)
  });
}

function trainingOpponentInput(a, b, tick, mode) {
  if (mode === "boss_hy") {
    b.aiStyle = "boss_hy";
    return aiCommand(b, a, tick, "hard", true);
  }
  if (mode === "cpu") {
    return aiCommand(b, a, tick, "normal", true);
  }
  if (mode === "dummy") return {x: 0, y: 0, held: {trainingDummy: true}};
  const dx = a.x - b.x, dy = a.y - b.y;
  const absX = Math.abs(dx), absY = Math.abs(dy);
  const inRange = absX < 115 && absY < 26;
  const cooling = (b.aiAttackCooldown ?? 0) > 0;
  const targetCornered = cornered(a.x);
  const guarding = mode === "guard" ||
    (mode === "random" && (((Math.imul((tick / 40) | 0, 2654435761) >>> 0) % 11) < 5));
  if (mode === "guard" || mode === "random" || mode === "counter") {
    const canCounter = mode === "counter" && b.counterStrike > 0 && !cooling && inRange && tick % 28 === 0;
    return {x: 0, y: 0, held: {guard: guarding, attack: canCounter}};
  }
  // mode === "attack": measured 1.3s intervals and steps back when cooling down near corners
  const standOff = cooling || targetCornered ? 156 : 96;
  const retreatDir = dx !== 0 ? -Math.sign(dx) : (a.x < 480 ? 1 : -1);
  let moveX = 0;
  if (absX > standOff + 14) moveX = Math.sign(dx);
  else if ((cooling || targetCornered) && absX < standOff - 22) moveX = retreatDir;
  return {
    x: moveX,
    y: absY > 15 ? Math.sign(dy) : 0,
    held: {attack: !cooling && inRange && !guarding && tick % 78 < 4, guard: guarding, run: !cooling && absX > 290}
  };
}

function pulseMove(move,pulse) {
  if(move.vortex&&pulse>0)return {...move,push:315,lift:205};
  if(move.finalImpulse&&pulse===move.windows?.length-1)return {...move,...move.finalImpulse};
  return move;
}

export class GameLoop {
  constructor(id = "xiang", config = {}) {
    const mode = config.mode ?? "training";
    this.mode = mode;
    this.level = config.level ?? "normal";
    this.tick = 0;
    this.opponent = config.opponent ?? "dummy";
    this.inputBufferTicks = clamp(
      config.inputBufferTicks ?? combat.inputBufferTicks,
      combat.minInputBufferTicks,
      combat.maxInputBufferTicks
    );
    this.freeHealth = mode === "training";
    this.freeEnergy = mode === "training";
    this.aiGlobalAttackCooldown = 0;
    this.events = [];
    this.projectiles = [];
    this.pending = [];
    this.telegraphs = [];
    this.activeSafeZone = null;
    this.result = null;
    this._contacts = [];
    this._opponents = [];
    this.chapter = config.chapter ?? 1;
    this.campaignStages=this.chapter===4?TAICHUNG:this.chapter===3?MIAOLI:this.chapter===2?CH2_STAGES:soloWaveRoster;
    this.bossPhase = 1;
    this.triggeredBossPhases = new Set([1]);
    this.bossIntroTicks = 0;
    this.bossDefeated = false;
    this.stageAscensionTicks = 0;
    this.soloWaveIndex = 0;
    this.soloWaveCount = 1;
    this.waveLabel = "";
    this._pendingNextWave = false;
    this.debugBossPhase = config.debugBossPhase ?? null;

    if (mode === "solo") {
      this.heroId = id;
      this.soloStageIndex = this.campaignStages!==soloWaveRoster || config.allowChapter1StageSelect === true ? clamp(Math.trunc(config.stageIndex)||0, 0, this.campaignStages.length - 1) : 0;
      this.soloTransitionTicks = 0;
      this.players = [createFighter(id, 210, 1, 0, 0, 376)];
      this.props = [];
      this._spawnSoloStage(this.soloStageIndex, 0);
      return;
    }

    const lineup = config.lineup ?? [id, id === "fu" ? "xiang" : "fu"];
    const positions = mode === "duel" ? [[240,376],[700,376]] : lineup.length === 4
      ? [[260, 355], [700, 355], [190, 420], [770, 420]]
      : [[337, 372], [505, 372]];
    this.players = lineup.map((name, i) =>
      createFighter(name, positions[i][0], i % 2 ? -1 : 1, i, mode === "teams" ? i % 2 : i, positions[i][1])
    );
    this.map = config.map ?? "lawn";
    this.props = mode === "training" || mode === "duel" ? [] : [{x: 478, y: 320, hp: 28}, {x: 687, y: 432, hp: 28}];
  }

  skipBossIntro() {
    if (this.bossIntroTicks > 0) {
      this.bossIntroTicks = 0;
      this.events.push({kind: "boss-intro-end"});
    }
  }

  _spawnSoloStage(index, waveIndex = 0) {
    this.soloStageIndex = index;
    this.soloWaveIndex = waveIndex;
    this._pendingNextWave = false;
    this.fabEncounter=null;
    this.telegraphs.length = 0;
    this.activeSafeZone = null;
    this.pending.length = 0;
    this.projectiles.length = 0;
    this.props=this.props?.filter(prop=>!prop.decoy)??[];
    this.aiGlobalAttackCooldown = 18;
    const hero = this.players[0];
    if(hero.rewindHistory)hero.rewindHistory.length=0;

    if (this.campaignStages!==soloWaveRoster) {
      const stage = this.campaignStages[clamp(index, 0, this.campaignStages.length - 1)];
      const wave = stage.waves[clamp(waveIndex, 0, stage.waves.length - 1)];
      this.map = stage.id;
      this.stageTitle = stage.stageTitle;
      this.stageIntroText = stage.introText;
      this.soloWaveCount = stage.waves.length;
      this.waveLabel = wave.label;
      this.isBossStage = Boolean(stage.isBoss);
      this.hyAlliesCalled = false;
      this.stageAscensionTicks = 0;

      if (waveIndex === 0) {
        hero.x = 185;
        hero.y = 376;
        hero.z = 0;
        hero.immobilizedUntil = 0;
        hero.vx = 0; hero.vy = 0; hero.vz = 0;
        hero.face = 1;
        if (index > 0) {
          hero.hp = Math.min(hero.maxHp, hero.hp + 150);
          hero.energy = Math.min(hero.maxEnergy, hero.energy + 50);
        }
        enter(hero, "Idle");
      }
      this.players.length = 1;

      if (stage.isBoss && this.chapter===2) {
        const b = CH2_BOSS_ZEPHYR_X;
        const bossFighter = createFighter(b.id, 725, -1, 1, 1, 376, {
          displayName: b.name,
          enemyArt: b.art,
          hp: b.maxHp,
          speed: b.speed,
          visualScale: b.scale,
          bodyHeight: b.bodyHeight,
          aiStyle: b.aiType,
          initialAttackCooldown: 66
        });
        this.bossPhase = 1;
        this.triggeredBossPhases = new Set([1]);
        this.bossDefeated = false;
        this.bossIntroTicks = this.debugBossPhase ? 0 : b.introTicks;
        if (this.debugBossPhase === 2) {
          bossFighter.hp = Math.floor(bossFighter.maxHp * 0.68);
          this.bossPhase = 2;
          this.triggeredBossPhases.add(2);
        } else if (this.debugBossPhase === 3) {
          bossFighter.hp = Math.floor(bossFighter.maxHp * 0.28);
          this.bossPhase = 3;
          this.triggeredBossPhases.add(2);
          this.triggeredBossPhases.add(3);
        }
        bossFighter.bossPhase = this.bossPhase;
        this.players.push(bossFighter);
        resetFabEncounter(this);
      } else {
        const spawnCoords = [[620, 340], [725, 405], [820, 355], [865, 425]];
        let slotIdx = 0;
        for (const [enemyId, count] of wave.enemies) {
          const spec = (this.chapter===4?countyFoes:this.chapter===3?locals:CH2_ENEMIES)[enemyId];
          if (!spec) continue;
          for (let c = 0; c < count; c++) {
            const [sx, sy] = spawnCoords[slotIdx % spawnCoords.length];
            this.players.push(createFighter(spec.id, sx, -1, slotIdx + 1, 1, sy, {
              displayName: spec.name,
              enemyArt: `${spec.assetRef}.webp`,
              hp: spec.maxHp,
              speed: spec.speed,
              visualScale: spec.scale,
              bodyHeight: spec.bodyHeight,
              aiStyle: spec.aiType,
              initialAttackCooldown: 28 + slotIdx * 24
            }));
            slotIdx++;
          }
        }
      }
      return;
    }

    // Chapter 1 (Unchanged)
    const wave = soloWaveRoster[clamp(index, 0, soloWaveRoster.length - 1)];
    this.map = wave.stage;
    this.stageTitle = wave.stageTitle;
    this.soloWaveCount = 1;
    this.waveLabel = wave.stageTitle;
    this.isBossStage = Boolean(wave.isBoss);
    this.hyAlliesCalled = false;
    hero.x = 185;
    hero.y = 376;
    hero.z = 0;
    hero.immobilizedUntil = 0;
    hero.vx = 0; hero.vy = 0; hero.vz = 0;
    hero.face = 1;
    if (index > 0) {
      hero.hp = Math.min(hero.maxHp, hero.hp + 140);
      hero.energy = Math.min(hero.maxEnergy, hero.energy + 45);
    }
    enter(hero, "Idle");
    this.players.length = 1;

    if (wave.isBoss) {
      this.players.push(createFighter(wave.baseId, 710, -1, 1, 1, 376, {
        displayName: wave.name,
        enemyArt: null,
        hp: wave.hp,
        speed: wave.speed,
        visualScale: wave.scale,
        aiStyle: wave.style,
        initialAttackCooldown: 68
      }));
    } else {
      const spawnCoords = [[620, 340], [715, 401], [818, 362], [870, 424]];
      for (const [i, enemy] of wave.enemies.entries()) {
        const [sx, sy] = spawnCoords[i];
        this.players.push(createFighter(enemy.id, sx, -1, i + 1, 1, sy, {
          displayName: enemy.name, enemyArt: enemy.art, hp: enemy.hp, speed: enemy.speed,
          visualScale: enemy.scale, bodyHeight: enemy.bodyHeight, aiStyle: enemy.style,
          initialAttackCooldown: 24 + i * 24
        }));
      }
    }
    this.projectiles.length = 0;
    this.pending.length = 0;
  }

  getOpponents(f) {
    const out = this._opponents;
    out.length = 0;
    for (let i = 0; i < this.players.length; i++) {
      const other = this.players[i];
      if (other.team !== f.team && other.hp > 0) out.push(other);
    }
    return out;
  }

  nearestOpponent(f) {
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < this.players.length; i++) {
      const other = this.players[i];
      if (other.team === f.team || other.hp <= 0) continue;
      const d = Math.hypot(other.x - f.x, other.y - f.y);
      if (d < bestDist) {
        bestDist = d;
        best = other;
      }
    }
    if (this.mode==="solo" && f.team!==0) {
      for(const prop of this.props) {
        if(!prop.decoy || prop.team===f.team || prop.hp<=0)continue;
        const distance=Math.hypot(prop.x-f.x,prop.y-f.y);
        if(distance<=decoySpec.aggro && distance*.65<bestDist){
          best=prop;bestDist=distance*.65;
        }
      }
    }
    return best;
  }

  snapshot() {
    const fighters = this.players.map(f => ({
      id: f.id, slot: f.slot, team: f.team, x: f.x, y: f.y, z: f.z, vx: f.vx, vy: f.vy, vz: f.vz,
      face: f.face, state: f.state, age: f.age, hp: f.hp, energy: f.energy, guard: f.guard,
      cooldown: {...f.cooldown}, move: f.move ? f.moveKey : null, combo: f.combo,
      aura: f.aura, auraUntil: f.auraUntil, invul: f.invul, freeze: f.freeze
    }));
    const projectiles = this.projectiles.map(p => ({
      owner: p.owner.slot, x: p.x, y: p.y, z: p.z, vx:p.vx, vz:p.vz??0, delay:p.delay??0, life: p.life, move: p.move.key, kind: p.kind ?? null
    }));
    return {tick: this.tick, mode: this.mode, fighters, projectiles, props:this.props.map(p=>({...p})), result: this.result};
  }

  spawnHyAllies() {
    this.hyAlliesCalled = true;
    for (const ally of hyReinforcements) {
      this.players.push(createFighter(ally.id, ally.x, -1, this.players.length, 1, ally.y, {
        enemyArt: ally.art, visualScale: ally.scale, initialAttackCooldown: ally.cooldown,
        attackRecoveryMultiplier: 3
      }));
    }
    this.events.push({kind: "hy-reinforcements"});
  }

  step(input = neutral, remote) {
    this.tick++;
    this.events = [];
    if (this.mode !== "training" && this.result !== null) return this.events;

    if (this.mode === "solo" && this.bossIntroTicks > 0) {
      this.bossIntroTicks--;
      if (this.bossIntroTicks === 0) {
        this.events.push({kind: "boss-intro-end"});
      }
      return this.events;
    }

    if (this.mode === "solo" && this.stageAscensionTicks > 0) {
      this.stageAscensionTicks--;
      if (this.stageAscensionTicks === 0) {
        this._spawnSoloStage(this.soloStageIndex + 1, 0);
      }
      return this.events;
    }

    if (this.mode === "solo" && this.soloTransitionTicks > 0) {
      this.soloTransitionTicks--;
      if (this.soloTransitionTicks === 0) {
        if (this._pendingNextWave) {
          this._spawnSoloStage(this.soloStageIndex, this.soloWaveIndex + 1);
        } else {
          this._spawnSoloStage(this.soloStageIndex + 1, 0);
        }
      }
      return this.events;
    }

    // Tick down telegraphs & safe zone & active enemy shields
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      this.telegraphs[i].remaining--;
      if (this.telegraphs[i].remaining <= 0) {
        if (this.telegraphs[i] === this.activeSafeZone) this.activeSafeZone = null;
        this.telegraphs.splice(i, 1);
      }
    }
    for (let i = 0; i < this.players.length; i++) {
      if (this.players[i].shieldTicks > 0) this.players[i].shieldTicks--;
    }

    if (this.aiGlobalAttackCooldown > 0) this.aiGlobalAttackCooldown--;

    for(let i=this.props.length-1;i>=0;i--){
      const prop=this.props[i];
      if(prop.decoy && (prop.hp<=0 || prop.until<=this.tick))this.props.splice(i,1);
    }
    const hero = this.players[0];
    stepFabEncounter(this,applyHit,enter);
    if (this.mode === "training" && this.freeHealth) {
      if (this.result !== null) this.result = null;
      for (let i = 0; i < this.players.length; i++) {
        const pf = this.players[i];
        if (pf.hp <= 0) {
          pf.hp = pf.maxHp;
          enter(pf, "Idle");
        }
      }
    }

    for (let i = 0; i < this.players.length; i++) {
      const f = this.players[i];
      if(f.bindKind&&(f.hp<=0||f.immobilizedUntil<=this.tick)){f.bindKind=null;f.bindArt=null;f.bindArtStart=0;}
      if (f.hp <= 0 && f.state === "Defeat") {
        f.age++;
        continue;
      }
      if (f !== hero && !f.move && f.aiAttackCooldown > 0) {
        f.aiAttackCooldown--;
      }
      if(f.rewindHistory && this.tick%5===0){
        if(f.rewindHistory.length>=12)f.rewindHistory.shift();
        f.rewindHistory.push({x:f.x,y:f.y});
      }
      const target = this.nearestOpponent(f);
      const canAiAttack = f.team === hero.team || this.aiGlobalAttackCooldown <= 0;
      const command = f === hero
        ? input
        : this.mode === "duel" ? (remote ?? neutral)
        : !target
          ? neutral
          : this.mode === "training"
            ? (remote ?? trainingOpponentInput(target, f, this.tick, this.opponent))
            : aiCommand(f, target, this.tick, this.level, canAiAttack);

      if (this.mode !== "duel" && f !== hero && target && !f.move && !disabledStates.has(f.state) && f.state !== "Dodge") {
        f.face = Math.sign(target.x - f.x) || f.face;
      }

      if (f.immobilizedUntil > this.tick) {
        f.queued.clear();
        f.vx = 0; f.vy = 0;
        if (f.freeze > 0) f.freeze--;
        continue;
      }

      // Capture inputs BEFORE hitstop check so Hitstop never drops buffered player inputs
      receiveInput(f, command, this.inputBufferTicks);

      if (f.freeze > 0) {
        f.freeze--;
        continue;
      }

      for (const [key, time] of f.queued) {
        if (time > 1) f.queued.set(key, time - 1);
        else f.queued.delete(key);
      }
      for (let k = 0; k < skillKeys.length; k++) {
        const sk = skillKeys[k];
        if (f.cooldown[sk] > 0) f.cooldown[sk]--;
      }
      if (f.invul > 0) f.invul--;
      if (f.counterStrike > 0) f.counterStrike--;

      if (f.comboTimer > 0) {
        f.comboTimer--;
      } else if (f.combo > 0) {
        f.combo = 0;
        this.events.push({kind: "combo-end", sourceSlot: f.slot});
      }

      if (this.tick > f.lastHit + 85) f.hitsTaken = 0;
      if (!guardActiveStates.has(f.state) && !disabledStates.has(f.state)) {
        f.guard = Math.min(100, f.guard + 0.39);
      }
      const regenRate = f.id === "xuan" && f.state === "Idle" ? 0.33 : 0.14;
      f.energy = (this.freeEnergy && f === hero)
        ? f.maxEnergy
        : Math.min(f.maxEnergy, f.energy + regenRate);

      f.age++;
      transitionState(f, command, this);
      stepPhysics(f, command, this.events, this.tick);
    }

    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        if (this.players[i].hp > 0 && this.players[j].hp > 0) {
          separateFighters(this.players[i], this.players[j]);
        }
      }
    }

    const contacts = this._contacts;
    contacts.length = 0;

    const recordContact = (attacker, target, move, box, sweep=null) => {
      if (!box || target.invul > 0 || target.hp <= 0) return false;
      if (target.state === "Knockdown" || target.state === "GetUp" || target.state === "Defeat") return false;
      const hurt = hurtbox(target);
      const crossing=sweep?bladeContact(sweep.proj,sweep.from,hurt):null;
      if (sweep ? !crossing : !intersects(box, hurt)) return false;
      const point = crossing ?? [
        (Math.max(box[0], hurt[0]) + Math.min(box[1], hurt[1])) * 0.5,
        (Math.max(box[2], hurt[2]) + Math.min(box[3], hurt[3])) * 0.5,
        (Math.max(box[4], hurt[4]) + Math.min(box[5], hurt[5])) * 0.5
      ];
      contacts.push([attacker, target, move, point]);
      return true;
    };

    for (let i = 0; i < this.players.length; i++) {
      const attacker = this.players[i];
      const pulse = activePulse(attacker);
      if (pulse < 0 || attacker.freeze > 0) continue;

      if (attacker.presented !== pulse) {
        attacker.presented = pulse;
        const anchor = attackAnchor(attacker);
        this.events.push({
          kind: "slash",
          stage: "release",
          vfxKind: attacker.move.vfxKind ?? null,
          pulse,
          x: anchor.x,
          y: anchor.y,
          z: anchor.z,
          id: attacker.id,
          sourceSlot: attacker.slot,
          power: attacker.move.stop,
          tag: attacker.move.tag,
          move: attacker.moveKey,
          range: attacker.move.box[1],
          sockets:swingSockets(attacker),
          originX: attacker.x,
          face: attacker.face,
          color: profiles[attacker.id].color
        });
      }

      if (attacker.move.spawnDecoy || (attacker.move.barrierTicks && pulse===0)) {
        if(attacker.emitted.has(pulse))continue;
        attacker.emitted.add(pulse);
        if(attacker.move.spawnDecoy){
          const previous=this.props.findIndex(p=>p.decoy&&p.owner===attacker.slot);
          if(previous>=0)this.props.splice(previous,1);
          this.props.push({decoy:true,owner:attacker.slot,team:attacker.team,
            x:clamp(attacker.x+attacker.face*decoySpec.offset,bounds.minX,bounds.maxX),
            y:attacker.y,z:0,hp:decoySpec.hp,maxHp:decoySpec.hp,until:this.tick+decoySpec.lifetime});
        }else{
          attacker.shieldUntil=this.tick+attacker.move.barrierTicks;
          attacker.shieldArt=attacker.id==="sheng"?"fortress":null;
        }
        this.events.push({kind:"support",x:attacker.x,y:attacker.y,z:74,id:attacker.id,
          move:attacker.moveKey,sourceSlot:attacker.slot});
        continue;
      }
      if (attacker.move.self) {
        if (attacker.emitted.has(pulse)) continue;
        attacker.emitted.add(pulse);
        const m = attacker.move;
        if (m.self === "heal") attacker.hp = Math.min(attacker.maxHp, attacker.hp + m.power);
        const artOrigin=m.self==="rewind"?{x:attacker.x,y:attacker.y}:null;
        if (m.self === "rewind" && attacker.rewindHistory?.length) {
          const point=attacker.rewindHistory[0];
          attacker.x=point.x;attacker.y=point.y;
          attacker.vx=attacker.vy=0;
          attacker.rewindHistory.length=0;
        }
        if (m.self === "shield") {
          attacker.shieldUntil = this.tick + m.hold;
          attacker.shieldArt=attacker.id==="sheng"&&m.counterWall?"counter":null;
          if(m.counterWall)attacker.counterWallUntil=this.tick+m.counterWall;
          attacker.guard = Math.min(100, attacker.guard + m.power);
        }
        this.events.push({
          kind: "support",
          stage: "release",
          id: attacker.id,
          move: attacker.moveKey,
          x: attacker.x,
          y: attacker.y,
          z: 80,
          color: profiles[attacker.id].color,
          power: 4,
          ...(artOrigin ? {artOrigin} : {})
        });
        continue;
      }

      const move = attacker.move;
      const impact = pulseMove(move,pulse);
      const projSpecs = move.projectiles ?? (move.projectile ? [move.projectile] : null);
      if (projSpecs && !attacker.emitted.has(pulse)) {
        const origin=attacker.castOrigin??attacker;
        const waveContacts=[];
        for (let sIdx = 0; sIdx < projSpecs.length; sIdx++) {
          const spec = projSpecs[sIdx];
          if (spec.pulse !== pulse) continue;
          attacker.emitted.add(pulse);
          if(move.healOnCast)attacker.hp=Math.min(attacker.maxHp,attacker.hp+move.healOnCast);
          this.projectiles.push({
            owner: attacker,
            id: attacker.id,
            kind: spec.kind ?? null,
            age: 0,
            color: profiles[attacker.id].color,
            x: origin.x + origin.face * spec.offset,
            y: origin.y+(spec.lane??0),
            z: origin.z + spec.height,
            depth: spec.depth ?? 56,
            radius: spec.radius,
            vx: origin.face * spec.speed,
            ...(spec.fall?{vz:-spec.fall,delay:spec.delay,face:origin.face,visualWave:spec.group??0,
              targets:waveContacts[spec.group??0]??=new Set()}:{}),
            life: spec.life,
            ...(spec.kind==="floating_blade"?{targets:waveContacts[0]??=new Set(),visualLane:sIdx-1}:{}),
            ...(["thorn_field","fire_dragon"].includes(spec.kind)?{targets:new Set()}:{}),
            move: {...impact, key: attacker.moveKey, damage: spec.damage, vfxKind: spec.kind ?? move.vfxKind}
          });
        }
      }

      const box = hitbox(attacker);
      for (let pIdx = 0; pIdx < this.props.length; pIdx++) {
        const prop = this.props[pIdx];
        const key = prop.decoy ? `decoy:${pulse}:${prop.owner}` : 1000 + pulse * 10 + pIdx;
        if (!box || prop.hp === 0 || (prop.decoy && prop.team===attacker.team) || attacker.contacts.has(key)) continue;
        if (!intersects(box, [prop.x - 18, prop.x + 18, prop.y - 16, prop.y + 16, 0, 62])) continue;
        attacker.contacts.add(key);
        prop.hp = Math.max(0, prop.hp - move.damage);
        if (!prop.hp) {
          this.events.push({kind: "debris", x: prop.x, y: prop.y, z: 37, color: "#f0b869", power: 5});
        }
      }

      for (let tIdx = 0; tIdx < this.players.length; tIdx++) {
        const target = this.players[tIdx];
        if (target.team === attacker.team || target.hp <= 0) continue;
        const key = pulse * 10 + target.slot;
        if (!attacker.contacts.has(key) && recordContact(attacker, target, impact, box)) {
          attacker.contacts.add(key);
          attacker.struck = true;
        }
      }
    }

    // Step projectiles with swap-pop compaction (zero array allocation)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      if(proj.delay>0){proj.delay--;continue;}
      proj.age = (proj.age ?? 0) + 1;
      const lastX = proj.x;
      const sweep=proj.vz?{proj,from:[proj.x,proj.y,proj.z]}:null;
      proj.x += proj.vx * STEP;
      if(proj.vz)proj.z=Math.max(0,proj.z+proj.vz*STEP);
      const box = projectileHitbox(proj);
      box[0] = Math.min(box[0], lastX - proj.radius);
      box[1] = Math.max(box[1], lastX + proj.radius);
      for(const prop of this.props){
        if(!prop.decoy || prop.hp<=0 || prop.team===proj.owner.team || proj.targets)continue;
        if(intersects(box,[prop.x-20,prop.x+20,prop.y-17,prop.y+17,0,100])){
          prop.hp=Math.max(0,prop.hp-proj.move.damage);
          proj.life=0;
          break;
        }
      }
      for (let tIdx = 0; proj.life>0 && tIdx < this.players.length; tIdx++) {
        const target = this.players[tIdx];
        if (proj.targets?.has(target.slot) || target.team === proj.owner.team || target.hp <= 0) continue;
        if (recordContact(proj.owner, target, proj.move, box, sweep)) {
          if(proj.owner.moveKey===proj.move.key && proj.owner.move)proj.owner.struck=true;
          if(proj.targets)proj.targets.add(target.slot);
          else {proj.life = 0;break;}
        }
      }
      proj.life--;
      if(proj.vz && proj.z===0){
        if(proj.kind==="skyblade_final")this.events.push({kind:"debris",x:proj.x,y:proj.y,z:0,
          color:"#84cfff",power:3});
        proj.life=0;
      }
      if (proj.life <= 0 || proj.x < bounds.minX - 60 || proj.x > bounds.maxX + 60) {
        const tail = this.projectiles.length - 1;
        if (i !== tail) this.projectiles[i] = this.projectiles[tail];
        this.projectiles.pop();
      }
    }

    for (let i = 0; i < contacts.length; i++) {
      const [attacker, target, move, point] = contacts[i];
      applyHit(attacker, target, move, point, this);
    }

    // Delayed elemental/research reactions (in-place compaction)
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const event = this.pending[i];
      if (event.at > this.tick) continue;
      const t = event.target;
      if(event.action && t.hp>0 && event.source.hp>0 && t.team!==event.source.team && !t.invul &&
        !["Knockdown","GetUp","Defeat"].includes(t.state)){
        const origin=event.anchor??event.source;
        const {damage,range,depth,push,lift}=event.action;
        if(Math.abs(t.x-origin.x)<=range&&Math.abs(t.y-origin.y)<=depth&&Math.abs(t.z-origin.z)<115){
          applyHit(event.source,t,{damage,push,lift,stop:2,stun:12,key:event.key??"skill2",tag:null,breakArmor:event.action.kind==="grab",fxFrom:event.anchor,vfxKind:event.action.kind==="grab"&&event.source.id==="chi"?"metal_slam":event.vfxKind},
            [t.x,t.y,t.z+74],this);
        }
      }
      if (!event.action && t.hp > 0) {
        t.hp = Math.max(damageFloor(t, this), t.hp - event.amount);
        if (!t.hp) enter(t, "Defeat");
        this.events.push({
          kind: "reaction",
          source: event.source.id,
          sourceSlot: event.source.slot,
          targetSlot: t.slot,
          x: t.x,
          y: t.y,
          z: t.z + 92,
          amount: event.amount,
          name: event.name,
          power: 5,
          color: profiles[event.source.id].color
        });
      }
      const tail = this.pending.length - 1;
      if (i !== tail) this.pending[i] = this.pending[tail];
      this.pending.pop();
    }

    if (this.mode === "solo" && this.chapter === 1 && this.isBossStage && !this.hyAlliesCalled) {
      const boss = this.players[1];
      if (hero.hp > 0 && boss && boss.hp <= Math.ceil(boss.maxHp * .2)) this.spawnHyAllies();
    }

    if((this.chapter===3||this.chapter===4) && this.isBossStage && this.bossPhase===1){
      const king=this.players[1];
      if(king.hp>0 && king.hp<=king.maxHp*.5){
        this.bossPhase=king.bossPhase=2;
        this.events.push({kind:"boss-phase",phase:2,nameZh:this.chapter===4?"金鼓齊鳴，閃出鼓陣":"桐雪暴起，離開石虎身邊",nameEn:this.chapter===4?"Drumroll":"Tungfall"});
      }
    }
    // Chapter 2 Final Boss Zephyr-X strict one-time 3-phase transitions (70% & 30%)
    if (this.mode === "solo" && this.chapter === 2 && this.isBossStage) {
      const boss = this.players[1];
      if (boss && boss.hp > 0) {
        const ratio = boss.hp / Math.max(1, boss.maxHp);
        if (ratio <= 0.70 && !this.triggeredBossPhases.has(2)) {
          this.triggeredBossPhases.add(2);
          this.bossPhase = 2;
          boss.bossPhase = 2;
          boss.shieldTicks = Math.max(boss.shieldTicks ?? 0, 150);
          boss.aiAttackCooldown = 36;
          this.telegraphs.length = 0;
          this.events.push({
            kind: "boss-phase",
            phase: 2,
            nameZh: CH2_BOSS_ZEPHYR_X.phases[1].nameZh,
            nameEn: CH2_BOSS_ZEPHYR_X.phases[1].nameEn
          });
        }
        if (ratio <= 0.30 && !this.triggeredBossPhases.has(3)) {
          this.triggeredBossPhases.add(3);
          this.bossPhase = 3;
          boss.bossPhase = 3;
          boss.aiAttackCooldown = 36;
          this.telegraphs.length = 0;
          this.events.push({
            kind: "boss-phase",
            phase: 3,
            nameZh: CH2_BOSS_ZEPHYR_X.phases[2].nameZh,
            nameEn: CH2_BOSS_ZEPHYR_X.phases[2].nameEn
          });
        }
      }
    }

    // Mode victory / Solo wave progression
    if (this.mode === "solo") {
      if (hero.hp <= 0) {
        this.result = 1;
      } else {
        let enemiesAlive = 0;
        for (let i = 1; i < this.players.length; i++) {
          if (this.players[i].hp > 0) enemiesAlive++;
        }
        if (enemiesAlive === 0) {
          if (this.campaignStages!==soloWaveRoster) {
            const stage = this.campaignStages[this.soloStageIndex];
            if (this.soloWaveIndex < stage.waves.length - 1) {
              this._pendingNextWave = true;
              this.soloTransitionTicks = 35;
              this.events.push({
                kind: "wave-clear",
                stageId: stage.id,
                waveIndex: this.soloWaveIndex,
                nextWaveLabel: stage.waves[this.soloWaveIndex + 1].label
              });
            } else if (this.soloStageIndex >= this.campaignStages.length - 1) {
              this.bossDefeated = true;
              this.fabEncounter=null;
              this.telegraphs.length = 0;
              this.activeSafeZone = null;
              this.projectiles.length = 0;
              this.result = 0;
              if (hero.state !== "Victory") enter(hero, "Victory");
              this.events.push({kind: "chapter"+this.chapter+"-clear", stageId: stage.id});
            } else {
              this._pendingNextWave = false;
              if (stage.hasAscensionOutro) {
                this.stageAscensionTicks = 90;
              } else {
                this.soloTransitionTicks = 50;
              }
              this.events.push({
                kind: "stage-clear",
                chapter: this.chapter,
                stageId: stage.id,
                stageIndex: this.soloStageIndex,
                nextStage: this.campaignStages[this.soloStageIndex + 1].stageTitle
              });
            }
          } else {
            if (this.soloStageIndex >= soloWaveRoster.length - 1) {
              this.result = 0;
              if (hero.state !== "Victory") enter(hero, "Victory");
              this.events.push({kind: "chapter1-clear"});
            } else {
              this._pendingNextWave = false;
              this.soloTransitionTicks = 45;
              this.events.push({
                kind: "stage-clear",
                chapter: 1,
                stageIndex: this.soloStageIndex,
                nextStage: soloWaveRoster[this.soloStageIndex + 1].stageTitle
              });
            }
          }
        }
      }
      return this.events;
    }

    if (this.mode !== "training" || !this.freeHealth) {
      let winningTeam = null;
      let multipleTeams = false;
      let anyAlive = false;
      for (let i = 0; i < this.players.length; i++) {
        const f = this.players[i];
        if (f.hp <= 0) continue;
        anyAlive = true;
        if (winningTeam === null) winningTeam = f.team;
        else if (winningTeam !== f.team) {
          multipleTeams = true;
          break;
        }
      }
      if (!multipleTeams) {
        this.result = anyAlive ? winningTeam : -1;
        for (let i = 0; i < this.players.length; i++) {
          const f = this.players[i];
          if (f.hp > 0 && f.state !== "Victory") enter(f, "Victory");
        }
      }
    }

    return this.events;
  }
}

export class FixedClock {
  constructor() {
    this.accumulator = 0;
    this.previous = null;
  }
  advance(ms, callback, rate=1) {
    if (this.previous === null) this.previous = ms;
    this.accumulator += rate * Math.min(0.1, Math.max(0, (ms - this.previous) / 1000));
    this.previous = ms;
    while (this.accumulator >= STEP) {
      callback();
      this.accumulator -= STEP;
    }
    return this.accumulator / STEP;
  }
}
