const base = "chapter2/enemies/harmony-bamboo-imp.webp";
const prefix = "chapter2/enemies/harmony-bamboo-";
const bambooPoses = Object.freeze({
  attack: {image:prefix+"attack.webp", height:1, pivot:.47},
  hit: {image:prefix+"hit.webp", height:.96, pivot:.50},
  down: {image:prefix+"down.webp", height:.43, pivot:.48},
  rise: {image:prefix+"rise.webp", height:.73, pivot:.52}
});

export function authoredEnemyPose(path, state, age, move) {
  if (path !== base) return null;
  if (state==="Knockdown" || state==="Defeat") return bambooPoses.down;
  if (state==="GetUp") return bambooPoses.rise;
  if (state==="HitLight" || state==="HitHeavy" || state==="GuardBreak") return bambooPoses.hit;
  if (move && age>=move.start && age<move.activeEnd) return bambooPoses.attack;
  return null;
}

export function enemyPoseImages(path) {
  return path===base ? Object.values(bambooPoses).map(pose=>pose.image) : [];
}
