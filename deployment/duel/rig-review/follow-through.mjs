import {motionStyle} from "./character-motion.mjs";
import {gaitPose,motionTarget} from "./locomotion.mjs";

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=v=>{const t=clamp(v,0,1);return t*t*(3-2*t)};
const rad=Math.PI/180;
const gait=new Set(["RunStart","RunLoop","Walk","RunStop","Turn"]);
const look=new Set([...gait,"Idle","GuardStart","GuardLoop"]);
const contactStates=new Set(["HitLight","HitHeavy","AirHit"]);
const strength={xiang:1,fu:.9,sheng:.55,qi:.85,xuan:.85,chi:.7,min:.65,wei:1.1,yun:.8};

// Local pitch in screen space. Ignore allies, defeated actors and targets behind the face.
export function gazePitch(f,actors){
  if(!actors || !look.has(f.state))return 0;
  let best=Infinity,pitch=0;
  for(const other of actors){
    if(other===f || other.hp<=0 || other.team===f.team)continue;
    const dx=(other.x-f.x)*f.face;
    if(dx<0)continue;
    const dy=other.y-f.y;
    const d=dx*dx+dy*dy*2;
    if(d>=best)continue;
    best=d;
    pitch=clamp(Math.atan2(dy*.45+(f.z??0)-(other.z??0),Math.max(90,dx)),-.13,.13);
  }
  return Math.round(pitch*100)/100;
}

// Only change authored pose parameters outside attack contact. A late hand
// follows the torso; the original target is exact on the first active tick.
// Align the neck over the pelvis in neutral and recovery. Keep authored impact poses.
const posture={xiang:-15,sheng:-15,qi:-21,wei:-11,chi:6,yun:1,xuan:-1};
export function settleTarget(f,target,pilot,scale){
  const age=f.age??0,m=f.move;
  const style=motionStyle[f.id];
  if(!style)return target;
  if(m){
    if(age>=m.start && age<m.activeEnd)return target;
    if(age<m.start && m.start>=3 && (pilot || f.state==="Attack1")){
      const left=m.start-age;
      const span=pilot?Math.min(6,Math.ceil(m.start*.65)):2;
      if(left>=span)return target;
      const contact={...f,age:m.start};
      const hit=(pilot?pilot.target(contact,scale):motionTarget(contact,scale)).params;
      return {...target,params:target.params.map((v,i)=>{
        const x=1-left/span;
        const t=i<3?ease(x):ease(x**1.35);
        return v+(hit[i]-v)*t;
      })};
    }
    if(age>=m.activeEnd && f.state!=="AirAttack"){
      const duration=Math.min(7,m.end-m.activeEnd);
      const t=ease(1-(m.end-age)/Math.max(1,duration));
      if(!t)return target;
      const neutral={...f,state:"Idle",move:null,moveKey:null,vx:0,vy:0,age:0};
      const rest=pilot?pilot.target(neutral,scale):gaitPose(neutral,scale);
      return {...target,params:target.params.map((v,i)=>v+(rest.params[i]+(i===2?(posture[f.id]??0):0)-v)*t),
        feet:target.feet.map((foot,i)=>foot.map((v,j)=>v+(rest.feet[i][j]-v)*t))};
    }
    return target;
  }
  if(!gait.has(f.state)&&f.state!=="Idle")return target;
  const params=target.params.slice();
  params[2]+=(posture[f.id]??0)*(f.state.startsWith("Run")?.7:1);
  const weight=strength[f.id];
  if(f.state==="Idle"){
    const breath=Math.sin(age*2*Math.PI/(138+style.stride));
    params[2]+=breath*.85*weight;
    params[3]-=breath*1.5*weight;
    params[4]+=breath*1.8*weight;
  }else{
    const phase=(f.walkPhase??0)*24/style.stride*2*Math.PI;
    const speed=clamp(Math.hypot(f.vx??0,f.vy??0)/275,0,1);
    // Shift across the support leg and compress on contact. Keep ankle targets intact.
    params[0]+=Math.sin(phase+.45)*style.bob*speed;
    params[1]+=style.bob*speed*(.8+.65*Math.cos(phase*2-.85));
    params[2]+=1.5*speed*Math.sin(phase*2-.7)*weight;
  }
  return {...target,params};
}

export function followPose(pose,f,pitch){
  const style=motionStyle[f.id];
  if(!style || pose.roll)return pose;
  const age=f.age??0;
  const speed=gait.has(f.state)?clamp(Math.hypot(f.vx??0,f.vy??0)/280,0,1):0;
  const phase=(f.walkPhase??0)*24/style.stride*2*Math.PI;
  const impact=contactStates.has(f.state)?Math.sin(Math.min(1,age/12)*Math.PI):0;
  const brake=f.state==="RunStop"?Math.sin(Math.min(1,age/10)*Math.PI):0;
  const release=f.move?clamp((age-f.move.start)/Math.max(1,f.move.end-f.move.start),0,1):0;
  const sweep=Math.sin(release*Math.PI*2)*(1-release);
  const amount=strength[f.id];
  pose.headPitch=pose.turn*.25+pitch+rad*amount*(speed*Math.sin(2*phase-1.4)*1.7-6*impact+3*brake);
  pose.coat+=rad*amount*(speed*(3+2*Math.sin(phase-1.2))-5*brake+5*sweep);
  pose.hairLag=rad*amount*(speed*(4+2*Math.sin(phase-1.75))-4*brake+4*sweep-3*impact);
  return pose;
}

// Bound target changes by elapsed simulation ticks, including during hit stop.
export function createLook(){
  let lastState,lastAge,value=0;
  return (f,actors)=>{
    const age=f.age??0;
    const steps=lastState===f.state && age>=lastAge ? age-lastAge : 1;
    lastAge=age;
    lastState=f.state;
    const step=.028*Math.min(steps,5);
    value+=clamp(gazePitch(f,actors)-value,-step,step);
    return value;
  };
}
