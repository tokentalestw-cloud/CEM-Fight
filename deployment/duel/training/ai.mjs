const settings = {
  easy: {reaction: 20, skill: false, guard: false, counter: false},
  normal: {reaction: 13, skill: true, guard: true, counter: false},
  hard: {reaction: 8, skill: true, guard: true, counter: true}
};

const emptyPressed = Object.freeze(new Set());

export function aiCommand(f, target, tick, level) {
  const rule = settings[level] ?? settings.easy;
  const x = target.x - f.x;
  const y = target.y - f.y;
  const absX = Math.abs(x);
  const absY = Math.abs(y);
  const close = absX < 130 && absY < 39;
  const near = absX < 198 && absY < 56;
  const due = (tick + f.slot * 7) % rule.reaction === 0;
  const style = f.aiStyle ?? "";

  const defense = rule.guard && Boolean(f.aiGuardUntil > tick);
  if (due && near && rule.guard && target.move && target.age >= rule.reaction / 2 && target.age < target.move.activeEnd) {
    f.aiGuardUntil = tick + (style === "vanguard" ? 24 : 16);
    if (rule.counter && close && tick % 3 === 0) {
      return {x: Math.sign(x), y: -Math.sign(y || 1), held: {run: false}, pressed: new Set(["dash"])};
    }
  }

  let action = null;
  if (due && !defense) {
    if (style === "acrobat" && near && f.z === 0 && tick % 5 === 0) {
      action = close ? "attack" : "jump";
    } else if (style === "memory" && absX > 110 && absX < 280 && absY < 44 && f.cooldown.skill1 === 0 && f.energy >= 28 && rule.skill) {
      action = "skill1";
    } else if (rule.skill && near && f.cooldown.skill2 === 0 && f.energy >= 35 && (target.z > 20 || tick % 3 === 0)) {
      action = "skill2";
    } else if (rule.skill && near && f.cooldown.skill1 === 0 && f.energy >= 29 && (!close || rule.counter)) {
      action = "skill1";
    } else if (close) {
      action = (style === "vanguard" && tick % 4 === 0) ? "heavy" : "attack";
    }
  }

  const desiredRange = style === "memory" ? 132 : 88;
  return {
    x: absX > desiredRange ? Math.sign(x) : 0,
    y: absY > 18 ? Math.sign(y) : 0,
    held: {guard: defense, run: absX > (style === "blade" || style === "acrobat" ? 175 : 225)},
    pressed: action ? new Set([action]) : emptyPressed
  };
}
