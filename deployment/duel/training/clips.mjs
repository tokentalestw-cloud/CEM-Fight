// Sources are existing poses. An available pose can cover several states,
// while coverage stays explicit for the art handoff.
export const animationStates=[
  "Idle","Walk","Run","JumpStart","JumpLoop","Fall","Land","Attack1","Attack2","Attack3",
  "HeavyAttack","Dash","Dodge","Guard","GuardHit","HitLight","HitHeavy","Launch","AirHit",
  "Knockdown","GetUp","Skill1","Skill2","Skill3","Ultimate","Victory","Death"
];
const stateAlias={JumpRise:"JumpLoop",JumpFall:"Fall",HitStun:"HitLight",Knockback:"HitHeavy",
  Airborne:"Launch",Dead:"Death",GuardBreak:"HitHeavy",AirAttack:"AirHit"};
const cadence = {
  Walk:[7,6,7,6],Run:[4,4,4,4],Dash:[3,3,4,4],Dodge:[3,4,4,4],
  GetUp:[8,9]
};
const poses = {
  Idle:["idle"],JumpStart:["guard"],JumpLoop:["idle"],Fall:["guard"],Land:["guard"],
  Guard:["guard"],GuardHit:["guard","hurt"],HitLight:["hurt"],HitHeavy:["hurt"],Launch:["hurt"],
  AirHit:["upper"],Knockdown:["down"],GetUp:["down","guard"],Victory:["upper"],Death:["down"]
};
const attackPose={
  Attack1:"attack",Attack2:"cross",Attack3:"upper",HeavyAttack:"cross",AirAttack:"upper",
  skill1:"attack",skill2:"upper",awaken:"upper"
};
const stepPoses=["walk0","walk1","walk2","walk3"];

export function choosePose(f,limited=false){
  const state=stateAlias[f.state]??f.state;
  if(f.move){
    const {move,moveKey,age}=f;
    const pulse=move.windows?move.windows.findIndex(([start,end])=>age>=start&&age<end):
      age>=move.start&&age<move.activeEnd?0:-1;
    const stage=age<move.start?"startup":pulse>=0?"active":age>=move.activeEnd?"recovery":"gap";
    const skill=["skill1","skill2","awaken"].indexOf(moveKey);
    const pose=limited?(pulse>=0?"attack":"idle"):
      f.id==="xiang"&&skill>=0?`skill${skill+1}-${pulse>=0?"strike":"wind"}`:
      pulse>=0 ? attackPose[moveKey]??"attack" : stage==="startup" ? "idle" : "guard";
    return {pose,state,stage,pulse};
  }
  const frames=limited?["idle"]:poses[state]??stepPoses;
  const times=cadence[state]??[6,6];
  const duration=frames.reduce((sum,_,i)=>sum+(times[i]??6),0);
  let age=state==="GetUp"||state==="GuardHit"?Math.min(f.age,duration-1):f.age%duration;
  for(let i=0;i<frames.length;i++){
    age-=times[i]??6;
    if(age<0)return {pose:frames[i],state,stage:"none",pulse:-1};
  }
  return {pose:frames[0],state,stage:"none",pulse:-1};
}

// World offsets from the feet, mirrored with facing and raised with jump height.
export function attackAnchor(f){
  const [lo,hi,,bottom,top]=f.move.box;
  const fraction=f.id==="xiang"?.66:f.id==="sheng"?.5:.53;
  return {x:f.x+f.face*(lo+(hi-lo)*fraction),y:f.y,z:f.z+(bottom+top)*.5};
}
