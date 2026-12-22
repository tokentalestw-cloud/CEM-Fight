import {bounds,cornered} from "./arena.mjs";
import {hyBalance} from "./moves.mjs";
const settings = {
  easy: {reaction: 34, skill: false, guard: false, counter: false},
  normal: {reaction: 24, skill: true, guard: true, counter: false},
  hard: {reaction: 16, skill: true, guard: true, counter: true}
};

const emptyPressed = Object.freeze(new Set());
const wakeOrDownStates = new Set(["Knockdown", "GetUp", "Defeat"]);

export function aiCommand(f, target, tick, level, canAttack = true) {
  const style = f.aiStyle ?? "";
  const x = target.x - f.x;
  const laneOffset = ((f.slot ?? 1) % 3 - 1) * 22;
  const targetY = Math.max(bounds.minY+6, Math.min(bounds.maxY-6, target.y + (canAttack && (f.aiAttackCooldown ?? 0) <= 0 ? 0 : laneOffset)));
  const y = targetY - f.y;
  const absX = Math.abs(x);
  const absY = Math.abs(target.y - f.y);
  const targetCornered = cornered(target.x);
  const targetRecovering = wakeOrDownStates.has(target.state) || (target.invul ?? 0) > 4;
  const attackReady = canAttack && (f.aiAttackCooldown ?? 0) <= 0 && !targetRecovering;
  // Direction away from the player toward open center stage (prevents corner body-blocking!)
  const retreatDir = x !== 0 ? -Math.sign(x) : (target.x < 480 ? 1 : -1);

  if(style==='tc_marshal'){
    const rally=f.bossPhase===2;
    let action;
    if(attackReady&&absY<44){
      if(rally&&!f.cooldown.awaken&&absX<171)action='awaken';
      else if(!f.cooldown.skill1&&absX<208)action='skill1';
      else if(absX<120)action='attack';
      else if(!f.cooldown.skill2&&absX<440)action='skill2';
    }
    return {x:absX>90?Math.sign(x):0,y:Math.abs(y)>10?Math.sign(y):0,
      held:{run:rally&&absX>233},pressed:action?new Set([action]):emptyPressed};
  }
  if(style==='ml_cat'){
    const angry=f.bossPhase===2;
    let action;
    if(attackReady&&absY<46){
      if(angry&&!f.cooldown.awaken&&absX<178)action="awaken";
      else if(!f.cooldown.skill1&&absX<218)action="skill1";
      else if(!f.cooldown.skill2&&absX<382)action="skill2";
      else if(absX<118)action="attack";
    }
    return {x:absX>95?Math.sign(x):0,y:Math.abs(y)>9?Math.sign(y):0,
      held:{run:angry&&absX>190},pressed:action?new Set([action]):emptyPressed};
  }
  if (style === "hy_support") {
    const range = f.id === "tr" ? 190 : 205;
    const canCast = attackReady && absX < range && absY < 35 && target.z < 45;
    return {
      x: absX > range - 12 ? Math.sign(x) : 0,
      y: absY > 20 ? Math.sign(target.y - f.y) : 0,
      held: {},
      pressed: canCast ? new Set(["skill1"]) : emptyPressed
    };
  }

  if (style.startsWith("campus_")) {
    const dog = style === "campus_chase", bike = style === "campus_bike";
    const range = bike ? 250 : dog ? 75 : 63;
    const ready = attackReady && absX < range && absY < (bike ? 27 : 29) && target.z < 42;
    return {
      x: absX > range - 8 ? Math.sign(x) : 0,
      y: absY > 12 ? Math.sign(target.y - f.y) : 0,
      held: {run: dog && absX > 110},
      pressed: ready ? new Set([bike ? "skill1" : "attack"]) : emptyPressed
    };
  }

  // Chapter 2 Shared Data-Driven AI Archetypes (8 regular + 3-phase Boss Zephyr-X)
  if (style === "ch2_boss_zephyr_x") {
    if(f.fabBusy)return {x:0,y:0,held:{},pressed:emptyPressed};
    const phase = f.bossPhase ?? 1;
    const inLane = absY < 56;
    const cadence = phase === 3 ? 20 : phase === 2 ? 24 : 28;
    const due = (tick + f.slot * 7) % cadence === 0;
    let action = null;

    if (due && attackReady) {
      if (phase >= 2 && absX > 260 && tick % 5 === 0) {
        // Phase 2/3 Blink teleport reposition (with safe offset, never on top of player)
        f.x = Math.max(bounds.minX+72, Math.min(bounds.maxX-72, target.x + (target.x > 480 ? -165 : 165)));
        f.y = Math.max(bounds.minY+17, Math.min(bounds.maxY-17, target.y));
        f.face = target.x >= f.x ? 1 : -1;
        action = "attack";
      } else if (absX < 185 && absY < 52) {
        action = tick % 3 === 0 ? "heavy" : "attack";
      } else if (absX >= 185 && absX < 310 && absY < 48 && tick % 4 === 0) {
        action = "dash"; // Telegraphed dash
      }
    }
    const standOff = !attackReady
      ? (targetCornered ? 210 : 175)
      : (phase >= 2 ? 195 : 132);
    let moveX = 0;
    if (absX > standOff + 28) moveX = Math.sign(x);
    else if (!action && absX < standOff - 28) moveX = retreatDir;
    return {
      x: moveX,
      y: Math.abs(y) > 18 ? Math.sign(y) : 0,
      held: {run: attackReady && absX > 300},
      pressed: action ? new Set([action]) : emptyPressed
    };
  }

  if (style.startsWith("ch2_")) {
    const isRanged = style === "ch2_ranged" || style === "ch2_support";
    const isFlying = style === "ch2_flying";
    const isAssassin = style === "ch2_assassin";
    const isCharger = style === "ch2_charger";
    const isShielded = style === "ch2_shielded";
    const isHeavy = style === "ch2_heavy_melee";
    const range = isRanged ? 305 : isFlying ? 235 : isCharger || isAssassin ? 162 : isHeavy ? 145 : 122;
    let action = null;

    if (attackReady) {
      if (style === "ch2_support" && f.cooldown.skill2 === 0 && (tick % 40 === 0)) {
        action = "skill2"; // Ally heal wave
      } else if (isShielded && f.cooldown.skill2 === 0 && (f.shieldTicks ?? 0) <= 0 && absX < 250) {
        action = "skill2"; // Timed crystal shield
      } else if (isAssassin && absX > 155 && absX < 340 && f.cooldown.skill1 === 0 && tick % 4 === 0) {
        // Leopard Cat Assassin: shadow-step behind player then strike!
        f.x = Math.max(bounds.minX+48, Math.min(bounds.maxX-48, target.x - Math.sign(x || 1) * 96));
        f.y = Math.max(bounds.minY+12, Math.min(bounds.maxY-14, target.y));
        f.face = target.x >= f.x ? 1 : -1;
        action = "skill1";
      } else if (f.cooldown.skill1 === 0 && absX < range + 55 && absY < 48 && (isRanged || isFlying || tick % 3 === 0)) {
        action = "skill1"; // Signature enemy skill (shockwave, twin blades, mud glob, bounce slam, laser, wafer discs, etc.)
      } else if (absX < range && absY < 38 && target.z < (isFlying ? 115 : 56)) {
        action = "attack"; // Primary unique attack
      }
    }

    const desired = !attackReady
      ? (targetCornered ? 186 : 152 + ((f.slot ?? 1) % 2) * 20)
      : (isRanged ? 225 : isFlying ? 170 : isAssassin ? 125 : 88);
    let moveX = 0;
    if (absX > desired + 18) moveX = Math.sign(x);
    else if (!action && absX < desired - 22) moveX = retreatDir;

    return {
      x: moveX,
      y: Math.abs(y) > 15 ? Math.sign(y) : 0,
      held: {run: (isCharger || isAssassin) && attackReady && absX > 130},
      pressed: action ? new Set([action]) : emptyPressed
    };
  }


  // Dedicated Chapter 1 Final Boss HY AI: cycles Coin/18650 Battery, Paper Barrage, and CV Charge-Discharge Curve with fair punish windows!
  if (style === "boss_hy") {
    const inLane = absY < 54;
    const cadence = hyBalance.cadence;
    const due = (tick + f.slot * 7) % cadence === 0;

    if (due && absX < 135 && inLane && target.move && target.age < target.move.activeEnd) {
      if (tick % 7 === 0) {
        return {x: retreatDir, y: 0, held: {run: false}, pressed: new Set(["dash"])};
      }
      f.aiGuardUntil = tick + 9;
    }
    const guarding = f.aiGuardUntil > tick;
    let action = null;
    if (due && !guarding && attackReady) {
      if (inLane && absX < 235 && f.cooldown.awaken === 0 && f.energy >= 48) {
        action = "awaken"; // 畫 CV 充放電曲線攻擊
      } else if (inLane && absX > 95 && absX < 410 && f.cooldown.skill1 === 0 && f.energy >= 24) {
        action = "skill1"; // Coin Cell + 18650 Cell 電池攻擊
      } else if (inLane && absX < 390 && f.cooldown.skill2 === 0 && f.energy >= 28) {
        action = "skill2"; // 丟論文攻擊
      } else if (absX < 134 && absY < 42) {
        action = tick % 5 === 0 ? "heavy" : "attack";
      }
    }
    const standOff = !attackReady
      ? (targetCornered ? 195 : 165)
      : ((f.cooldown.skill1 === 0 || f.cooldown.skill2 === 0) ? 190 : 108);
    let moveX = 0;
    if (absX > standOff + 26) {
      moveX = Math.sign(x);
    } else if (!action && (absX < (targetCornered || !attackReady ? standOff - 24 : 78))) {
      moveX = retreatDir;
    }
    return {
      x: moveX,
      y: Math.abs(y) > 16 ? Math.sign(y) : 0,
      held: {guard: guarding, run: attackReady && absX > 310},
      pressed: action ? new Set([action]) : emptyPressed
    };
  }

  const rule = settings[level] ?? settings.easy;
  const close = absX < 126 && absY < 38;
  const near = absX < 194 && absY < 54;
  const due = (tick + f.slot * 11) % rule.reaction === 0;

  const defense = rule.guard && Boolean(f.aiGuardUntil > tick);
  if (due && near && rule.guard && target.move && target.age >= rule.reaction / 2 && target.age < target.move.activeEnd) {
    f.aiGuardUntil = tick + (style === "vanguard" ? 20 : 14);
    if (rule.counter && close && tick % 5 === 0 && !targetCornered) {
      return {x: retreatDir, y: -Math.sign(y || 1), held: {run: false}, pressed: new Set(["dash"])};
    }
  }

  let action = null;
  if (due && !defense && attackReady) {
    if (style === "acrobat" && near && f.z === 0 && tick % 7 === 0) {
      action = close ? "attack" : "jump";
    } else if (style === "memory" && absX > 115 && absX < 280 && absY < 44 && f.cooldown.skill1 === 0 && f.energy >= 28 && rule.skill) {
      action = "skill1";
    } else if (rule.skill && near && f.cooldown.skill2 === 0 && f.energy >= 35 && (target.z > 24 || tick % 4 === 0)) {
      action = "skill2";
    } else if (rule.skill && near && f.cooldown.skill1 === 0 && f.energy >= 29 && (!close || rule.counter)) {
      action = "skill1";
    } else if (close) {
      action = (style === "vanguard" && tick % 5 === 0) ? "heavy" : "attack";
    }
  }

  // While cooling down or when player is cornered/recovering, keep breathing distance and back off from walls!
  const desiredRange = !attackReady
    ? (targetCornered ? 182 : 148 + ((f.slot ?? 1) % 2) * 22)
    : (style === "memory" ? 138 : 96);

  let moveX = 0;
  if (absX > desiredRange + 16) {
    moveX = Math.sign(x);
  } else if (!action && (!attackReady || targetCornered || targetRecovering) && absX < desiredRange - 22) {
    moveX = retreatDir;
  }

  return {
    x: moveX,
    y: Math.abs(y) > 18 ? Math.sign(y) : 0,
    held: {guard: defense, run: attackReady && absX > 305},
    pressed: action ? new Set([action]) : emptyPressed
  };
}
