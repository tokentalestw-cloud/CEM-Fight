// +X is the home team's attack lane. Opponents spawn on the other
// side. Never infer the camera side from velocity or changing facing.
export const forwardSide = slot => slot % 2 ? -1 : 1;
// Scale visual rigs at the feet. Neither the camera nor combat coordinates
// depend on the model size. Attached art was authored on the 0.90 rig.
export const combatScale = .81;
export const attachmentScale = combatScale / .90;

export function forwardInput(cmd,slot) {
  const sign = forwardSide(slot);
  const horizontal = cmd.x;
  cmd.x = cmd.y ? -sign*cmd.y : 0;
  cmd.y = horizontal ? sign*horizontal : 0;
  return cmd;
}

// Keep the team axis fixed. At rest, open a shoulder view only if another
// silhouette is directly in line with the local player. No target switching.
export function shoulderView(players,hero,side){
  // A basic attack drives the fighter forward a few pixels. Do not orbit
  // back and forth on each hit of a stationary combo.
  const advancing=!/^(Attack[123]|HeavyAttack)$/.test(hero.state)
    &&Math.abs(hero.vx||0)+Math.abs(hero.vy||0)>12;
  if(hero.hp<=0||hero.z>0||advancing||/^(Walk|Run|Dash|Dodge|Jump|Turn)/.test(hero.state))return 0;
  let weight=0,rear=0;
  for(const other of players){
    if(other===hero||other.hp<=0||(hero.team!=null&&other.team===hero.team))continue;
    const dx=(other.x-hero.x)*side,dy=(other.y-hero.y)*side;
    if(Math.abs(dx)>112)continue;
    const offset=Math.abs(dx*.333+dy*.943);
    // If surrounded, preserve the original lane and the occluded-player
    // outline. Fade the shoulder bias back in as the rear opponent clears.
    if(dx<=0){
      rear=Math.max(rear,Math.min(1,(112+dx)/30,(44-offset)/26));
      continue;
    }
    const cover=Math.min(1,(112-dx)/55,(34-offset)/18);
    weight=Math.max(weight,cover);
  }
  weight*=1-rear;
  return weight*weight*(3-2*weight);
}
