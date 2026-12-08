import {campusBinds} from "./campus-binds.mjs";
import {campusClips} from "./campus-clips.mjs";
import {actions,reactionPose,reviewFighter} from "./actions.mjs";
import {fuActions,fuFighter,fuTarget} from "./fu-rig.mjs";
import {profiles} from "../training/moves.mjs";

const shield={
  pelvis:[304,224],neck:[371,105],shoulder:[333,103],elbow:[351,152],grip:[432,115],tip:[470,119],
  backShoulder:[313,113],backElbow:[282,162],backGrip:[304,200],
  frontHip:[335,235],frontKnee:[432,237],frontAnkle:[404,345],
  backHip:[272,235],backKnee:[164,290],backAnkle:[40,368]
};
const crystal={
  pelvis:[277,208],neck:[383,86],shoulder:[427,103],elbow:[515,108],grip:[589,95],tip:[641,82],
  backShoulder:[260,112],backElbow:[242,178],backGrip:[276,175],
  frontHip:[302,224],frontKnee:[440,239],frontAnkle:[501,371],
  backHip:[237,224],backKnee:[125,287],backAnkle:[35,390]
};
const makePilot=(id,rig,stance,strikes,names)=>{
  const clips=Object.fromEntries(Object.entries(actions).map(([state,clip])=>[state,{
    ...clip,name:names[state]??clip.name,ticks:clip.key?profiles[id].moves[clip.key].end:clip.ticks
  }]));
  if(id==="sheng")clips.GuardCounter={name:"盾反",key:"guardCounter",ticks:profiles.sheng.moves.guardCounter.end};
  const fighter=(state,age)=>{
    if(state==="GuardCounter")return {...reviewFighter("HeavyAttack",age),id,moveKey:"guardCounter",move:profiles.sheng.moves.guardCounter};
    const f=reviewFighter(state,age);
    return {...f,id,move:f.moveKey?profiles[id].moves[f.moveKey]:undefined};
  };
  const target=f=>{
    const age=f.age??0;
    const feet=[rig.frontAnkle,rig.backAnkle].map(([x,y],i)=>{
      const stride=Math.min(1,Math.hypot(f.vx??0,f.vy??0)/240);
      const cycle=Math.sin((f.walkPhase??0)*3.3+(i?Math.PI:0));
      return [x+cycle*stride*20,y-Math.max(0,cycle)*stride*15];
    });
    const reaction=reactionPose(f);
    const attack=strikes[f.moveKey];
    const windup=f.move&&age<f.move.start;
    const contact=f.move&&age>=f.move.start&&age<f.move.activeEnd;
    const amount=windup?-.32*Math.min(1,age/Math.max(1,f.move.start)):
      contact?1:f.move?Math.max(0,(f.move.end-age)/Math.max(1,f.move.end-f.move.activeEnd)):0;
    const params=stance.map((value,i)=>attack?value+(attack[i]-value)*amount:value);
    if(f.state.startsWith("Guard")){params[1]+=8;params[3]+=13;}
    if(["JumpRise","JumpApex","JumpFall"].includes(f.state))params[1]-=9;
    if(f.state==="Dodge"){params[1]+=16;params[2]+=12;}
    if(f.state==="HitHeavy"){params[0]-=12;params[2]-=9;}
    return {rig,feet,params,roll:reaction.roll};
  };
  return {actions:clips,fighter,target,pivot:rig.pelvis[0]};
};
export const pilotRigs={
  fu:{actions:fuActions,fighter:fuFighter,target:fuTarget,pivot:285},
  sheng:makePilot("sheng",shield,[-12,11,-4,13,21,-8,0],{
    Attack1:[9,5,5,-6,0,10,2],Attack2:[13,9,15,-16,22,4,5],Attack3:[16,13,8,12,-14,12,8],
    HeavyAttack:[19,16,15,15,5,-8,8],AirAttack:[5,2,11,30,36,-19,5],DashAttack:[17,5,8,-8,8,0,7],
    skill1:[10,18,17,35,41,-21,9],skill2:[3,12,-8,-9,8,2,-5],awaken:[12,6,8,-14,-9,6,20],
    guardCounter:[11,4,10,-4,-8,2,9]
  },{Attack1:"盾推",Attack2:"盾揮",Attack3:"沉肩盾撞",HeavyAttack:"重盾突擊",Skill1:"震地盾擊",Skill2:"絕對壁壘",Skill3:"重裝衝鋒"}),
  qi:makePilot("qi",crystal,[-18,4,-4,21,32,-15,5],{
    Attack1:[-2,2,3,-9,2,0,8],Attack2:[-2,0,-8,-29,7,-4,13],Attack3:[1,5,8,16,34,-8,18],
    HeavyAttack:[-10,6,-15,-38,-32,10,21],AirAttack:[-4,-9,4,14,24,0,11],DashAttack:[7,2,15,-5,2,0,16],
    skill1:[-9,7,14,24,45,-13,19],skill2:[-16,5,-15,-35,-15,3,24],awaken:[-13,-6,-17,-47,-33,9,28]
  },{Attack1:"晶刃引導",Attack2:"橫向晶陣",Attack3:"落晶",HeavyAttack:"蓄勢裂晶",Skill1:"晶格陣",Skill2:"結晶囚牢",Skill3:"晶體裂解"})
};

const poseKeys=["Attack1","Attack2","Attack3","HeavyAttack","AirAttack","DashAttack","skill1","skill2","awaken"];
const stateKeys=[...poseKeys.slice(0,6),"Skill1","Skill2","Skill3"];
for(const [id,clip] of Object.entries(campusClips)){
  const poses=Object.fromEntries(poseKeys.map((key,index)=>[key,clip.poses[index]]));
  const names=Object.fromEntries(stateKeys.map((key,index)=>[key,clip.names[index]]));
  pilotRigs[id]={...makePilot(id,campusBinds[id],clip.stance,poses,names),title:clip.title};
}
