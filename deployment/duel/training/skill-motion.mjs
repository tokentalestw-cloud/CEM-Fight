import {depthPreview} from "./depth.mjs";
// These curves are presentation only. They sample the authoritative move clock.
export const skillPolish = new URLSearchParams(globalThis.location?.search).get("pilotPolish") !== "0";
export const skillMotion = new URLSearchParams(globalThis.location?.search).get("pilotMotion") !== "0";
export const unit = t=>Math.max(0,Math.min(1,t));
export const ease = t=>{const x=unit(t);return x*x*(3-2*x);};

export function castMotion(f) {
  const {move,age}=f;
  if (!move) return null;
  if (age<move.start) return {phase:"prep",t:ease((age+1)/Math.max(1,move.start))};
  if (age<move.activeEnd) return {phase:"release",t:ease((age-move.start)/Math.max(1,move.activeEnd-move.start))};
  return {phase:"recover",t:ease((age-move.activeEnd)/Math.max(1,move.end-move.activeEnd))};
}

// Existing rig degrees of freedom: lean, pelvis, shoulder, elbow, wrist, back
// arm and counter-rotation. Ankles remain anchored by the existing rig.
const shengArt=new URLSearchParams(globalThis.location?.search).get("r02Art")!=="0";
const gestures={
  sheng:{skill1:[[-12,8,-13,10,16,4,-3],[13,4,14,-14,-16,-6,6]],
         skill2:[[-5,11,-8,8,16,6,0],[4,9,6,-11,-9,-4,4]],
         awaken:[[-10,8,-7,16,14,5,-6],[12,12,13,-20,-17,-7,9]]},
  fu:{skill1:[[ -9,4,-9,17,7,8,0],[9,-3,8,-14,-7,-9,3]],
      skill2:[[-11,7,-7,12,4,3,-2],[12,2,8,-9,-4,-8,7]],
      awaken:[[-15,10,-10,15,0,12,-4],[13,-6,12,-15,6,-11,10]]},
  xiang:{skill1:[[-9,3,-13,10,-18,4,-5],[9,-3,15,-9,15,-8,11]],
         skill2:[[-5,6,-6,10,-5,5,2],[1,-7,12,-13,14,-5,-5]],
         awaken:[[-8,4,-8,8,18,-9,-7],[4,-3,11,-12,-12,8,4]]},
  xuan:{skill1:[[-4,9,-4,8,9,6,0],[2,-4,8,-9,-3,-5,3]],
        skill2:[[4,10,5,13,-3,2,1],[7,1,-8,-12,9,-6,-6]],
        awaken:[[-8,8,-12,10,3,13,1],[4,-8,9,-11,12,-8,7]]},
  qi:{skill1:[[-6,3,-9,13,-14,5,-2],[6,-3,9,-10,7,-5,7]],
      skill2:[[-4,6,8,14,5,13,2],[-4,-3,-8,-11,-10,-5,14]],
      awaken:[[-9,8,-11,18,-8,11,-4],[9,-6,8,-14,12,-9,18]]}
};

const harmony41=new URLSearchParams(globalThis.location?.search).get("visualHarmony")==="41" || depthPreview;
const gestures41={
  chi:{skill1:[[-4,4,-14,13,-11,9,5],[7,-3,14,-14,17,-8,10]],
       skill2:[[7,3,9,-11,10,-8,-5],[-8,5,-17,17,-12,15,-6]],
       awaken:[[-11,10,-17,18,19,14,2],[9,-2,16,-18,-20,-12,11]]},
  min:{skill1:[[-3,4,-9,12,16,9,5],[2,-3,8,-9,-12,-6,10]],
       skill2:[[4,2,9,13,-14,5,6],[-6,-5,-12,-10,15,-7,-10]],
       awaken:[[-6,6,-9,11,15,15,-8],[5,-5,14,-13,-10,-8,11]]},
  wei:{skill1:[[-14,9,-13,13,-11,-10,-5],[14,-5,14,-15,14,8,10]],
       skill2:[[-9,4,-17,18,11,9,-6],[10,-2,14,-14,-8,-12,7]],
       awaken:[[-12,10,-9,12,16,16,-9],[12,-8,17,-16,-17,-14,6]]},
  yun:{skill1:[[-5,5,-9,13,18,6,-3],[6,-4,10,-11,-15,-8,8]],
       skill2:[[2,6,7,10,-8,-8,-4],[4,-4,-9,-12,10,9,7]],
       awaken:[[-7,8,-10,15,17,17,4],[8,-6,12,-13,-14,-16,11]]}
};
export function skillGesture(f,params,feet,rig) {
  const pair=skillMotion && (f.id!=="sheng" || shengArt) &&
    (gestures[f.id] ?? (harmony41 ? gestures41[f.id] : null))?.[f.moveKey];
  if (!pair || !f.move) return params;
  const {phase,t}=castMotion(f);
  const [wind,release]=pair;
  const posed=params.map((value,i)=>{
    if(i<2 && (!skillPolish || !feet || !rig))return value;
    if(phase==="prep")return value+wind[i]*t;
    if(phase==="release"){
      const snap=ease(t*3);
      return value+(wind[i]*(1-snap)+release[i]*snap)*(1-.3*t);
    }
    return value+release[i]*.7*(1-t);
  });
  if (!skillPolish || !feet || !rig) return posed;
  // Limit the new pelvis travel to an IK solution with both original feet planted.
  const reachable=(hip,knee,ankle,foot,weight,dx,dy)=>{
    const a=Math.hypot(knee[0]-hip[0],knee[1]-hip[1]);
    const b=Math.hypot(ankle[0]-knee[0],ankle[1]-knee[1]);
    const d=Math.hypot(foot[0]-hip[0]-dx*weight,foot[1]-hip[1]-dy);
    return d>=Math.abs(a-b) && d<=a+b;
  };
  for (const gain of [1,.5,.25,0]){
    const dx=params[0]+(posed[0]-params[0])*gain;
    const dy=params[1]+(posed[1]-params[1])*gain;
    if(reachable(rig.frontHip,rig.frontKnee,rig.frontAnkle,feet[0],.5,dx,dy) &&
       reachable(rig.backHip,rig.backKnee,rig.backAnkle,feet[1],.39,dx,dy)){
      posed[0]=dx;posed[1]=dy;
      return posed;
    }
  }
  posed[0]=params[0];posed[1]=params[1];
  return posed;
}

export function dragonBend(u,age,quiet) {
  const wave=Math.sin(age*.38-u*8);
  return (quiet?.26:1)*wave*(3+19*(1-u)**2);
}
