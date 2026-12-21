// +X is the home team's attack lane. Opponents spawn on the other
// side. Never infer the camera side from velocity or changing facing.
export const forwardSide = slot => slot % 2 ? -1 : 1;
export const combatScale = .90;

export function forwardInput(cmd,slot) {
  const sign = forwardSide(slot);
  const horizontal = cmd.x;
  cmd.x = cmd.y ? -sign*cmd.y : 0;
  cmd.y = horizontal ? sign*horizontal : 0;
  return cmd;
}
