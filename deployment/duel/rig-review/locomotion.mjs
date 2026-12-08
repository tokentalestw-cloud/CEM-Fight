import {poseIndex,poses,samplePose,plantedFeet} from "./rig.mjs";

const gaitStates=new Set(["Idle","Walk","RunStart","RunLoop","RunStop"]);
const cycle=40, stance=.62;
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);

export const isAttack=f=>f.state==="Attack1"&&f.moveKey==="Attack1"&&Boolean(f.move);
export const supportsReview=f=>f?.id==="xiang"&&f.slot===0&&(isAttack(f)||gaitStates.has(f.state));

function foot(anchor,phase,scale,height,weight){
  const t=((phase%1)+1)%1;
  const grounded=t<stance;
  const stride=cycle*stance/2/scale;
  const swing=clamp((t-stance)/(1-stance));
  const travel=grounded ? stride-t*cycle/scale : mix(-stride,stride,smooth(swing));
  return [anchor[0]+travel*weight,anchor[1]-(grounded?0:Math.sin(Math.PI*swing)*height*weight)];
}

export function gaitPose(f,scale){
  const speed=Math.hypot(f.vx??0,f.vy??0);
  scale=Math.max(.19,scale);
  const phase=(f.walkPhase??0)*24/cycle;
  const weight=clamp(speed/115);
  const run=clamp((speed-115)/170);
  // Speed controls visible weight and lift. The walking phase comes from the engine's distance accumulator.
  const feet=[
    foot([402,plantedFeet[0][1]],phase,scale,15+run*22,weight),
    foot([128,plantedFeet[1][1]],phase+.5,scale,15+run*22,weight)
  ];
  const bob=Math.cos(phase*Math.PI*4)*3*weight;
  return {feet,params:[-31+run*33,18+bob,4+run*9,35+weight*Math.sin(phase*Math.PI*2)*13,
    20+run*13,8,Math.sin(phase*Math.PI*2-.6)*weight*(4+run*6)]};
}

export function blendPose(from,to,t){
  const ratio=smooth(clamp(t));
  return {params:from.params.map((v,i)=>mix(v,to.params[i],ratio)),
    feet:from.feet.map((point,i)=>point.map((v,j)=>mix(v,to.feet[i][j],ratio)))};
}

export function createReviewMotion(){
  let previous, from, idleFrom, remaining=0;
  return (f,scale)=>{
    if(isAttack(f)){
      const index=poseIndex(f.age);
      const target={params:poses[index],feet:plantedFeet};
      if(previous!=="attack")from=idleFrom??gaitPose(f,scale);
      previous="attack";
      remaining=4;
      idleFrom=f.age<2?blendPose(from,target,(f.age+1)/2):target;
    }else{
      const target=gaitPose(f,scale);
      if(previous==="attack"){
        from=idleFrom;
        previous="gait";
      }
      if(remaining>0)remaining=Math.max(0,4-(f.age??0));
      idleFrom=remaining?blendPose(from,target,(4-remaining)/4):target;
    }
    return samplePose(0,idleFrom);
  };
}
