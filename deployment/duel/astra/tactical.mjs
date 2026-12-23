// Project the engagement onto fixed team-relative ground axes. Neither a
// facing flip nor a target swap is allowed to rotate the player's controls.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const yaw=.445, pitch=.795, c=Math.cos(yaw),s=Math.sin(yaw);
const baseFov=36;

export function frameEngagement(view,players,hero,side,dt,ratio){
  let front=0,back=0,left=0,right=0;
  for(const f of players){
    if(f===hero||f.hp<=0||(hero.team!=null&&hero.team===f.team))continue;
    const dx=side*(f.x-hero.x)/48,dz=side*(f.y-hero.y)/48;
    const ahead=c*dx-s*dz,across=s*dx+c*dz;
    front=Math.max(front,ahead);back=Math.max(back,-ahead);
    left=Math.max(left,-across);right=Math.max(right,across);
  }
  // Leave room above the actors for health bars. Look further up the lane
  // until flanked, then centre the action. Never chase a distant straggler.
  const lead=clamp(1.32+.24*Math.min(front,9)-.62*Math.min(back,8),-1.95,3.4);
  const pan=clamp((Math.min(right,8)-Math.min(left,8))*.34,-2.15,2.15);
  const height=.88+clamp(hero.z/200,0,.54);
  const span=Math.max(front+back,(left+right)/Math.max(1,ratio)*1.4);
  const extra=clamp((span-5)*.47,0,4.2)+clamp((1.5-ratio)*3,0,2);
  const range=17.6+extra;
  const cut=!view.framed||view.side!==side;
  const smooth=cut?1:1-Math.exp(-dt*9);
  const zoom=cut?1:1-Math.exp(-dt*(range>view.range?5.4:2.8));
  view.side=side;
  view.yaw=yaw;view.pitch=pitch;
  view.range=cut?range:view.range+(range-view.range)*zoom;
  const target=view.cam.set((hero.x-480)/48+side*(c*lead+s*pan),height,
    (hero.y-370)/48+side*(c*pan-s*lead));
  view.focus.lerp(target,smooth);
  // Fixed lens and capped follow distance prevent a jump, a special or an
  // off-screen KO from repeatedly zooming the whole scene.
  const distance=view.range*Math.cos(pitch);
  view.cam.set(-side*c*distance,view.range*Math.sin(pitch),side*s*distance);
  const camera=view.camera;
  if(camera.fov!==baseFov){
    camera.fov=baseFov;
    camera.updateProjectionMatrix();
  }
}
