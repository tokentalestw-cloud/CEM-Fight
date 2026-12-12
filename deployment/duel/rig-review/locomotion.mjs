import {skillGesture} from "../training/skill-motion.mjs";
import {samplePose,plantedFeet,skeleton} from "./rig.mjs";

import {atlasManifest} from "../training/atlas-manifest.mjs";
import {actions,attackPose,reactionPose,validAttack} from "./actions.mjs";

const gaitStates=new Set(["Idle","Walk","RunStart","RunLoop","RunStop","Turn"]);
const cycle=40, stance=.62;
const pivotX=785*atlasManifest.xiang.frames.action_main.pivot[0];
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);

export const supportsReview=(f,slot=0)=>f?.id==="xiang"&&f.slot===slot&&Object.hasOwn(actions,f.state)&&(!actions[f.state].key||validAttack(f));

function foot(anchor,phase,scale,height,weight,direction){
  const t=((phase%1)+1)%1;
  const grounded=t<stance;
  const stride=cycle*stance/2/scale;
  const swing=clamp((t-stance)/(1-stance));
  const travel=grounded ? stride-t*cycle/scale : mix(-stride,stride,smooth(swing));
  return [anchor[0]+travel*weight*direction[0],anchor[1]+travel*weight*direction[1]-(grounded?0:Math.sin(Math.PI*swing)*height*weight)];
}

export function gaitPose(f,scale){
  const speed=Math.hypot(f.vx??0,f.vy??0);
  scale=Math.max(.19,scale);
  const phase=(f.walkPhase??0)*24/cycle;
  const weight=clamp(speed/115);
  const run=clamp((speed-115)/170);
  // Speed controls visible weight and lift. The walking phase comes from the engine's distance accumulator.
  const direction=speed?[Math.max(-1,Math.min(1,(f.vx??0)*(f.face??1)/speed)),(f.vy??0)/speed]:[0,0];
  const feet=[
    foot([402,plantedFeet[0][1]],phase,scale,15+run*22,weight,direction),
    foot([128,plantedFeet[1][1]],phase+.5,scale,15+run*22,weight,direction)
  ];
  const bob=Math.cos(phase*Math.PI*4)*3*weight;
  return {feet,roll:0,params:[-31+run*33,18+bob,4+run*9,35+weight*Math.sin(phase*Math.PI*2)*13,
    20+run*13,8,Math.sin(phase*Math.PI*2-.6)*weight*(4+run*6)]};
}

export function blendPose(from,to,t){
  const ratio=smooth(clamp(t));
  return {roll:mix(from.roll??0,to.roll??0,ratio),params:from.params.map((v,i)=>mix(v,to.params[i],ratio)),
    feet:from.feet.map((point,i)=>point.map((v,j)=>mix(v,to.feet[i][j],ratio)))};
}

export function motionTarget(f,scale){
  if(validAttack(f)){
    const target=attackPose(f);
    return {...target,params:skillGesture(f,target.params,target.feet,skeleton)};
  }
  if(gaitStates.has(f.state))return gaitPose(f,scale);
  return reactionPose(f);
}

export function createReviewMotion(refine){
  let prior, from, state, last, turnPlant;
  return (f,scale)=>{
    const sampled=motionTarget(f,scale);
    const target=refine?refine(f,sampled,null,scale):sampled;
    if(state!==f.state){
      from=prior;
      state=f.state;
      turnPlant=null;
      if(state==="Turn"&&prior&&last){
        const feet=last.face===f.face?prior.feet:prior.feet.slice().reverse().map(([x,y])=>[2*pivotX-x,y]);
        turnPlant={feet,x:last.x,y:last.y};
      }
    }
    const duration=validAttack(f)?2:4;
    const age=f.age??0;
    prior=from&&age<duration ? blendPose(from,target,(age+(validAttack(f)?1:0))/duration) : target;
    if(turnPlant){
      const safeScale=Math.max(.19,scale);
      // Hold the planted feet during the reversal, then ease into the new
      // stride before RunLoop takes over at the end of the authored turn.
      const release=smooth(clamp((age-3)/Math.max(1,actions.Turn.ticks-4)));
      prior={...prior,feet:turnPlant.feet.map(([x,y],index)=>[
        mix(x-((f.x??0)-turnPlant.x)*(f.face??1)/safeScale,target.feet[index][0],release),
        mix(y-((f.y??0)-turnPlant.y)/safeScale,target.feet[index][1],release)
      ])};
    }
    last={x:f.x??0,y:f.y??0,face:f.face??1};
    return {...samplePose(0,prior),roll:prior.roll};
  };
}
