// Distance cycle, planted fraction, swing lift, torso lean, bob, arm swing,
// and coat inertia. Distances are world units; pose offsets are source pixels.
export const motionStyle = {
  fu:    {stride:34, plant:.70, lift:22, lean:11, bob:4, arms:12, coat:5, load:[-13,16,-12,18,14,0,-6]},
  sheng: {stride:31, plant:.75, lift:17, lean:7,  bob:3, arms:5,  coat:4, load:[-8,18,-7,-12,10,0,-3]},
  xiang: {stride:40, plant:.62, lift:37, lean:14, bob:3, arms:13, coat:10,load:[-10,4,-19,-26,-8,32,-11]},
  qi:    {stride:38, plant:.67, lift:24, lean:5,  bob:4, arms:8,  coat:10,load:[-5,2,-8,-18,22,9,-9]},
  xuan:  {stride:35, plant:.60, lift:32, lean:4,  bob:5, arms:14, coat:10,load:[-4,8,-9,-15,-9,12,-13]},
  chi:   {stride:33, plant:.71, lift:20, lean:8,  bob:3, arms:7,  coat:5, load:[-9,6,-12,21,16,-18,-6]},
  min:   {stride:36, plant:.69, lift:21, lean:4,  bob:3, arms:4,  coat:7, load:[-3,4,-4,-25,11,7,-3]},
  wei:   {stride:47, plant:.54, lift:41, lean:19, bob:6, arms:16, coat:9, load:[-15,13,-20,-18,-21,22,-11]},
  yun:   {stride:36, plant:.64, lift:27, lean:5,  bob:4, arms:7,  coat:8, load:[-6,9,-13,22,14,-14,-8]}
};
const moving = new Set(["Walk","RunStart","RunLoop","RunStop","Turn"]);
const clamp=t=>Math.max(0,Math.min(1,t));
const smooth=t=>t*t*(3-2*t);

export function setStride(f, scale, feet, params, rig, id=f.id) {
  const style=motionStyle[id];
  const speed=Math.hypot(f.vx??0,f.vy??0);
  if (!style || !moving.has(f.state) || !speed) return {feet,params};
  const phase=(f.walkPhase??0)*24/style.stride;
  const weight=clamp(speed/115);
  const run=clamp((speed-115)/170);
  const x=(f.vx??0)*(f.face??1)/speed,y=(f.vy??0)/speed;
  const half=style.stride*style.plant/(2*Math.max(.19,scale));
  const ankles=feet.map(([px,py],i)=>{
    const p=((phase+i*.5)%1+1)%1;
    const swing=clamp((p-style.plant)/(1-style.plant));
    const distance=p<style.plant?half*(1-2*p/style.plant):half*(2*smooth(swing)-1);
    const lift=Math.sin(swing*Math.PI)*style.lift*(.52+.48*run);
    const side=i?"back":"front";
    const [hipX,hipY]=rig[side+"Hip"];
    const [kneeX,kneeY]=rig[side+"Knee"];
    const upper=Math.hypot(kneeX-hipX,kneeY-hipY);
    const lower=Math.hypot(px-kneeX,py-kneeY);
    const hx=hipX+params[0]*(i?.39:.5),hy=hipY+params[1]+Math.cos(phase*Math.PI*4)*style.bob*weight;
    const fx=px+distance*x*weight-hx,fy=py+(distance*y-lift)*weight-hy;
    const reach=Math.hypot(fx,fy);
    const limit=Math.max(Math.abs(upper-lower)+.02,Math.min(upper+lower-.02,reach));
    return reach>0?[hx+fx*limit/reach,hy+fy*limit/reach]:[hx,hy+limit];
  });
  const accent=params.slice();
  const pulse=phase*Math.PI*2;
  accent[1]+=Math.cos(2*pulse)*style.bob*weight;
  accent[2]+=style.lean*run;
  accent[3]+=Math.sin(pulse)*style.arms*weight;
  accent[6]+=Math.sin(pulse-.65)*style.coat*weight;
  return {feet:ankles,params:accent};
}

// The fully extended contact pose remains the one authored in the move table.
// Offsets peak between neutral and contact and decay again before returning to stance.
export function accentAttack(f, params) {
  const style=motionStyle[f.id];
  if (!style || !f.move) return params;
  const {start,activeEnd,end}=f.move;
  const age=f.age??0;
  let amount=0;
  if(age<start) amount=Math.sin(Math.PI*clamp(age/Math.max(1,start)));
  else if(age>=activeEnd) amount=-.40*Math.sin(Math.PI*clamp((age-activeEnd)/Math.max(1,end-activeEnd)));
  return amount===0?params:params.map((value,i)=>value+(i<2&&f.id==="xiang"?0:style.load[i]*amount));
}
