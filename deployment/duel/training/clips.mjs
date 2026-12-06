// Combat Engine 3.0 — Canonical 32-State Clip Resolver & Attack Anchor
import {animationManifest} from "./atlas-manifest.mjs";

export const animationStates = [
  "Idle", "Walk", "RunStart", "RunLoop", "RunStop", "Turn",
  "JumpStart", "JumpRise", "JumpApex", "JumpFall", "Landing",
  "Attack1", "Attack2", "Attack3", "HeavyAttack", "AirAttack", "DashAttack",
  "GuardStart", "GuardLoop", "GuardHit", "Dodge",
  "HitLight", "HitHeavy", "Launch", "AirHit", "Knockdown", "GetUp",
  "Skill1", "Skill2", "Skill3", "Victory", "Defeat"
];

const stateAlias = {
  Run: "RunLoop",
  Dash: "Dodge",
  JumpLoop: "JumpRise",
  Fall: "JumpFall",
  Land: "Landing",
  Guard: "GuardLoop",
  GuardBreak: "HitHeavy",
  HitStun: "HitLight",
  Knockback: "HitHeavy",
  Airborne: "Launch",
  Ultimate: "Skill3",
  Death: "Defeat",
  Dead: "Defeat"
};

export function canonicalState(state) {
  return stateAlias[state] ?? (animationStates.includes(state) ? state : "Idle");
}

export function resolveMoveStage(f) {
  const {move, age = 0} = f;
  if (!move) return {stage: "none", pulse: -1};
  const pulse = move.windows
    ? move.windows.findIndex(([start, end]) => age >= start && age < end)
    : (age >= move.start && age < move.activeEnd ? 0 : -1);
  const stage = age < move.start ? "startup" : pulse >= 0 ? "active" : age >= move.activeEnd ? "recovery" : "gap";
  return {stage, pulse};
}

export function choosePose(f, limited = false) {
  const state = canonicalState(f.state);
  const {stage, pulse} = resolveMoveStage(f);

  if (limited) {
    return {
      pose: pulse >= 0 ? "action_main" : "idle_0",
      legacyPose: pulse >= 0 ? "attack" : "idle",
      state,
      stage,
      pulse,
      frameIndex: 0,
      frameCount: 1,
      mode: "frames"
    };
  }

  const charDesc = animationManifest[f.id] ?? animationManifest.xiang;
  const clip = charDesc?.states?.[state] ?? charDesc?.states?.Idle;
  const frames = clip?.frames ?? [{frame: "idle_0", duration: 10}];

  // Synchronize attack/skill frames directly to move startup/active/recovery timeline
  if (f.move && frames.length >= 3) {
    let idx = 0;
    if (stage === "startup") {
      idx = 0;
    } else if (pulse >= 0) {
      if (f.move.windows && frames.length >= 5) {
        idx = Math.min(frames.length - 2, 1 + (pulse % 3));
      } else {
        idx = 1;
      }
    } else if (stage === "gap") {
      idx = Math.min(frames.length - 2, 2);
    } else {
      const recElapsed = Math.max(0, (f.age ?? 0) - f.move.activeEnd);
      const recTotal = Math.max(1, f.move.end - f.move.activeEnd);
      idx = recElapsed < recTotal * 0.48 ? Math.min(frames.length - 1, 2) : frames.length - 1;
    }
    const chosen = frames[idx] ?? frames[0];
    return {
      pose: chosen.frame,
      state,
      stage,
      pulse,
      frameIndex: idx,
      frameCount: frames.length,
      mode: clip.mode ?? "frames",
      blendMs: clip.blendMs ?? 0,
      events: chosen.events ?? []
    };
  }

  const speed = clip?.playbackSpeed ?? 1;
  const totalTicks = Math.max(1, frames.reduce((s, fr) => s + Math.max(1, Math.round((fr.duration ?? 6) / speed)), 0));
  let cursor = clip?.loop ? ((f.age ?? 0) % totalTicks) : Math.min((f.age ?? 0), totalTicks - 1);
  for (let i = 0; i < frames.length; i++) {
    const dur = Math.max(1, Math.round((frames[i].duration ?? 6) / speed));
    if (cursor < dur) {
      return {
        pose: frames[i].frame,
        state,
        stage,
        pulse,
        frameIndex: i,
        frameCount: frames.length,
        mode: clip?.mode ?? "frames",
        blendMs: clip?.blendMs ?? 0,
        events: frames[i].events ?? []
      };
    }
    cursor -= dur;
  }
  return {
    pose: frames[0].frame,
    state,
    stage,
    pulse,
    frameIndex: 0,
    frameCount: frames.length,
    mode: clip?.mode ?? "frames",
    blendMs: clip?.blendMs ?? 0,
    events: frames[0].events ?? []
  };
}

// World offsets from the feet, mirrored with facing and raised with altitude z.
export function attackAnchor(f) {
  if (!f.move) return {x: f.x + f.face * 42, y: f.y, z: f.z + 72};
  const [lo, hi, , bottom, top] = f.move.box;
  const fraction = f.id === "xiang" ? 0.66 : f.id === "sheng" ? 0.50 : 0.54;
  return {
    x: f.x + f.face * (lo + (hi - lo) * fraction),
    y: f.y,
    z: f.z + (bottom + top) * 0.5
  };
}
