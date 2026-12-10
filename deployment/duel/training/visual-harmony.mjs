// The pilot is a presentation-only choice. Lighting directions are screen-relative.
export const harmonyStages = Object.freeze({
  ch2_stage01: Object.freeze({
    backdrop: "chapter2/backgrounds/stage01/harmony.webp",
    light: "#dfc397",
    shade: "#252d29",
    dust: "#bdb097",
    dustCore: "#e7d9bd",
    panel: "#192520ee",
    trim: "#c8b681",
    enemies: Object.freeze({
      ch2_bamboo_imp: "chapter2/enemies/harmony-bamboo-imp.webp",
      ch2_stone_guardian: "chapter2/enemies/harmony-stone-guardian.webp",
      ch2_wind_sprite: "chapter2/enemies/harmony-wind-sprite.webp"
    })
  })
});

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
