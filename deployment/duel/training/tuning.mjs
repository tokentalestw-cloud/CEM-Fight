// Combat Engine 3.0 — Authoritative 60Hz Combat, Physics, Buffer & Impact Tuning

export const combat = {
  // Input buffer: 8 ticks @ 60Hz = 133.3ms (configurable within 100-150ms = 6..9 ticks)
  inputBufferTicks: 8,
  minInputBufferTicks: 6,
  maxInputBufferTicks: 9,

  // Combo scaling, juggle gravity & anti-infinite / anti-gang-beat protection
  comboWindow: 85,
  decay: 0.11,
  minimumDamage: 0.50,
  maximumChain: 7,
  playerAntiGangMaxHits: 3,
  maximumAirLaunches: 2,
  maximumAirHits: 5,
  juggleGravityGrowth: 0.16,

  // AI attack pacing & multi-enemy attack token throttling (60Hz ticks)
  aiRecoveryTicks: {easy: 96, normal: 72, hard: 52, boss: 54},
  aiMultiAttackStaggerTicks: 38,

  // Hitstop tiers (ticks @ 60Hz: Light 2-3f = 33-50ms, Heavy 4-6f = 67-100ms, Skill 6-8f = 100-133ms)
  hitStopScale: 1,
  knockbackScale: 1,
  shakeScale: 0.68,

  // LF2 3D ground & aerial physics defaults
  groundAccel: 2400,
  groundDecel: 2850,
  runStopDecel: 1950,
  airGravity: 1450,
  launchGravity: 1380,
  defaultJumpVelocity: 590,
  defaultAirControl: 0.58,
  landingTicks: 4,
  jumpSquatTicks: 2,
  runStartTicks: 3,
  runStopTicks: 4,
  turnTicks: 4,
  guardStartTicks: 3,
  ukemiWindowTicks: 14,
  knockdownTicks: 18,
  getUpTicks: 13,
  wakeInvulTicks: 26
};
