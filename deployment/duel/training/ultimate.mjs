export function amplifyUltimate(move) {
  const damage = value => Math.round(value * 1.35);
  const projectile = spec => ({
    ...spec,damage:damage(spec.damage),depth:Math.round(spec.depth * 1.35),
    radius:Math.round(spec.radius * 1.25),life:Math.round(spec.life * 1.25)
  });
  const [near,far,depth,low,high] = move.box;
  return {...move, damage:damage(move.damage),
    box:[Math.round(near * 1.3),Math.round(far * 1.3),Math.round(depth * 1.35),low,high],
    ...(move.projectile ? {projectile:projectile(move.projectile)} : {}),
    ...(move.projectiles ? {projectiles:move.projectiles.map(projectile)} : {})
  };
}
