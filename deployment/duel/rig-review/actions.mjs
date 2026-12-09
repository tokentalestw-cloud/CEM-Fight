import {skybladeTiming} from "../training/skyblades.mjs";
import {accentAttack} from "./character-motion.mjs";
import {poses,plantedFeet,poseIndex} from "./rig.mjs";
import {profiles} from "../training/moves.mjs";
import {resolveMoveStage} from "../training/clips.mjs";

const keys = {
  Attack1:"Attack1", Attack2:"Attack2", Attack3:"Attack3", HeavyAttack:"HeavyAttack",
  AirAttack:"AirAttack", DashAttack:"DashAttack", Skill1:"skill1", Skill2:"skill2", Skill3:"awaken",
};
const activeAngles = {
  Attack1:[0,0,0,0,0,0,0], Attack2:[-17,10,-9,16,39,18,7],
  Attack3:[3,3,2,-18,23,-38,9], HeavyAttack:[-8,12,5,1,2,-12,12],
  AirAttack:[-18,4,4,19,3,22,10], DashAttack:[-8,10,9,0,0,-6,16],
  Skill1:[3,4,8,-13,0,-10,17], Skill2:[-11,9,-11,-19,6,-38,12], Skill3:[-15,12,-9,10,-24,-34,10],
};
const states={
  Idle:[60,"待機"],Walk:[45,"步行"],RunStart:[12,"起跑"],RunLoop:[40,"奔跑"],RunStop:[12,"煞停"],Turn:[8,"轉向"],
  JumpStart:[7,"起跳"],JumpRise:[14,"上升"],JumpApex:[8,"滯空"],JumpFall:[18,"下降"],Landing:[9,"落地"],
  GuardStart:[5,"防禦起手"],GuardLoop:[30,"防禦"],GuardHit:[15,"防禦受擊"],GuardBreak:[20,"破防"],
  HitLight:[15,"輕受擊"],HitHeavy:[22,"重受擊"],Launch:[20,"擊飛"],AirHit:[20,"空中受擊"],
  Knockdown:[25,"倒地"],GetUp:[25,"起身"],Defeat:[35,"敗北"],Dodge:[15,"閃避"],Victory:[30,"勝利"],
};
const names={Attack1:"正手快斬",Attack2:"普攻二段",Attack3:"普攻三段",HeavyAttack:"重擊",
  AirAttack:"空中攻擊",DashAttack:"衝刺攻擊",Skill1:"穿斬",Skill2:"浮空刃",Skill3:"天穹萬刃"};
export const actions=Object.fromEntries([
  ...Object.entries(keys).map(([state,key])=>[state,{key,name:names[state],ticks:profiles.xiang.moves[key].end}]),
  ...Object.entries(states).map(([state,[ticks,name]])=>[state,{ticks,name}]),
]);

export function validAttack(f){
  const key=keys[f.state];
  return Boolean(key&&f.moveKey===key&&f.move);
}

export function attackPose(f){
  const {move,age}=f;
  const index=f.state==="Attack1" ? poseIndex(age) : Math.min(9,Math.floor(age*10/move.end));
  if(f.state==="Attack1")return {params:poses[index],feet:plantedFeet,roll:0};
  if(f.state==="Skill3"){
    const ready=poses[0];
    const raised=[-13,10,-9,-47,-70,-43,8];
    const forward=[-8,8,-5,-19,-24,-16,12];
    const {summon,release,recover,end}=skybladeTiming;
    const [from,to,t]=age<summon?[ready,raised,age/summon]:
      age<release?[raised,raised,0]:
      age<release+12?[raised,forward,(age-release)/12]:
      age<recover?[forward,forward,0]:[forward,ready,Math.min(1,(age-recover)/(end-recover))];
    const smooth=t*t*(3-2*t);
    return {params:from.map((v,i)=>v+(to[i]-v)*smooth),feet:plantedFeet,roll:0};
  }
  const {stage}=resolveMoveStage(f);
  const active=activeAngles[f.state];
  const travel=stage==="active"?1:stage==="startup"?Math.min(.85,age/Math.max(1,move.start)) :
    Math.max(0,Math.min(1,1-(age-move.activeEnd)/Math.max(1,move.end-move.activeEnd)));
  const params=poses[index].map((v,i)=>v+(active[i]-v)*travel);
  const feet=f.state==="AirAttack"?[[420,340],[108,337]]:plantedFeet;
  return {params:accentAttack(f,params),feet,roll:0};
}

export function reactionPose(f){
  const t=Math.min(1,(f.age??0)/Math.max(1,actions[f.state].ticks-1));
  const neutral={params:[-30,15,-5,30,46,12,2],feet:[[405,361],[113,353]],roll:0};
  if(f.state==="Knockdown"||f.state==="Defeat"||f.state==="GetUp"){
    return {...neutral,roll:(f.state==="GetUp" ? 1-t : f.state==="Defeat" ? 1 : Math.min(1,t*5)) * -72};
  }
  if(f.state==="Dodge"){
    const crouch=Math.sin(Math.PI*t);
    return {...neutral,params:[-30-15*crouch,15+24*crouch,-5+11*crouch,30-16*crouch,46,12,2]};
  }
  if(f.state==="Victory"){
    const settle=t*t*(3-2*t);
    return {...neutral,params:[-30-8*settle,15-9*settle,-5,30+12*settle,46,12,2]};
  }
  if(f.state.startsWith("Guard")){
    return {...neutral,params:[-45,14,-13,12,68,-22,-8],roll:f.state==="GuardBreak" ? -12 : 0};
  }
  if(f.state.startsWith("Jump")||f.state==="Landing"){
    const air=!["JumpStart","Landing"].includes(f.state);
    return {...neutral,feet:air?[[421,315],[107,322]]:neutral.feet,
      params:[-34,air?5:19,-7,15,46,12,air?10:-6]};
  }
  return {...neutral,params:[-56+20*t,12,-17+9*t,38,32,16,-10+8*t],roll:f.state==="HitHeavy"||f.state==="Launch"?-15*(1-t):0};
}

export function reviewFighter(state,age){
  const {key}=actions[state];
  const speed={Walk:155,RunStart:145,RunLoop:320,RunStop:320*(1-age/12),Turn:25}[state]??0;
  return {id:"xiang",slot:0,state,moveKey:key,move:key&&profiles.xiang.moves[key],age,
    face:1,vx:speed,vy:0,walkPhase:age*speed/1440,legacyAnimation:true};
}
