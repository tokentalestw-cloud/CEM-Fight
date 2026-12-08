import {actions,reviewFighter,reactionPose} from "./actions.mjs";
import {profiles} from "../training/moves.mjs";
import {resolveMoveStage} from "../training/clips.mjs";

export const fuSkeleton={
  pelvis:[285,224],neck:[335,108],shoulder:[371,100],elbow:[449,93],grip:[542,91],tip:[571,91],
  backShoulder:[259,110],backElbow:[201,153],backGrip:[243,183],
  frontHip:[314,241],frontKnee:[429,241],frontAnkle:[443,379],
  backHip:[245,246],backKnee:[115,302],backAnkle:[44,375]
};
export const fuFeet=[fuSkeleton.frontAnkle,fuSkeleton.backAnkle];
export const fuActions=Object.fromEntries(Object.entries(actions).map(([state,clip])=>[state,{
  ...clip,ticks:clip.key?profiles.fu.moves[clip.key].end:clip.ticks,
  name:({Attack1:"直拳",Attack2:"勾拳",Attack3:"上擊",HeavyAttack:"蓄力重拳",
    Skill1:"蓄能崩拳",Skill2:"震地爆裂",Skill3:"極速連拳"})[state]??clip.name
}]));
export function fuFighter(state,age){
  const f=reviewFighter(state,age);
  return {...f,id:"fu",move:f.moveKey?profiles.fu.moves[f.moveKey]:undefined};
}
const guard=[-21,9,-21,34,-123,115,-4];
const strike={
  Attack1:[10,-2,5,2,-3,0,12],Attack2:[11,2,13,52,-32,28,15],
  Attack3:[4,-15,-10,-49,-61,45,8],HeavyAttack:[17,5,11,4,-7,0,17],
  AirAttack:[0,-3,14,24,26,-26,11],DashAttack:[12,4,15,-8,2,0,19],
  Skill1:[15,5,11,1,-8,2,20],Skill2:[1,16,19,61,67,-57,12],Skill3:[8,0,8,-9,9,-6,17],
};
export function fuTarget(f){
  const age=f.age??0;
  if(f.move&&strike[f.state]){
    const {stage}=resolveMoveStage(f);
    const {start,activeEnd,end}=f.move;
    const extension=stage==="active"?1:stage==="startup"?.32*(age/Math.max(1,start))**2:
      Math.max(0,1-(age-activeEnd)/Math.max(1,end-activeEnd))**1.5;
    const params=guard.map((value,i)=>value+(strike[f.state][i]-value)*extension);
    return {params,feet:fuFeet,roll:0,rig:fuSkeleton};
  }
  const reaction=reactionPose(f);
  const step=Math.sin((f.walkPhase??0)*3.3);
  const stride=Math.min(1,Math.hypot(f.vx??0,f.vy??0)/240);
  const gait=["Walk","RunLoop","RunStart","RunStop","Turn"].includes(f.state);
  const air=["JumpRise","JumpApex","JumpFall","Launch","AirHit"].includes(f.state);
  const feet=fuFeet.map(([x,y],i)=>[x+(i?-1:1)*step*stride*30,y-(air?24:gait?Math.max(0,(i?-1:1)*step)*stride*21:0)]);
  const params=guard.slice();
  if(gait){params[2]+=stride*8;params[3]+=step*stride*18;}
  if(air){params[1]-=10;params[3]-=16;}
  if(f.state.startsWith("Guard")){
    params[3]-=12;params[4]+=15;
    if(f.state!=="GuardLoop")params[1]+=Math.sin(Math.min(1,age/12)*Math.PI)*9;
  }
  if(f.state==="HitLight"||f.state==="HitHeavy"){
    const flinch=Math.max(0,1-age/14);
    params[0]-=17*flinch;params[2]-=21*flinch;
  }
  if(f.state==="JumpStart"||f.state==="Landing"){
    params[1]+=Math.sin(Math.min(1,age/9)*Math.PI)*14;
  }
  if(f.state==="Dodge"){
    const duck=Math.sin(Math.min(1,age/14)*Math.PI);
    params[1]+=15*duck;params[2]+=12*duck;
  }
  if(f.state==="Victory"){
    params[3]-=Math.min(1,age/18)*39;
    params[4]+=Math.min(1,age/18)*43;
  }
  return {params,feet,roll:reaction.roll,rig:fuSkeleton};
}
