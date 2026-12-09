// These curves are presentation only. They sample the authoritative move clock.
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
const gestures={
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

export function skillGesture(f,params) {
  const pair=skillMotion && gestures[f.id]?.[f.moveKey];
  if (!pair || !f.move) return params;
  const {phase,t}=castMotion(f);
  const [wind,release]=pair;
  return params.map((value,i)=>{
    if(i<2)return value;
    if(phase==="prep")return value+wind[i]*t;
    if(phase==="release"){
      const snap=ease(t*3);
      return value+(wind[i]*(1-snap)+release[i]*snap)*(1-.3*t);
    }
    return value+release[i]*.7*(1-t);
  });
}

export function dragonBend(u,age,quiet) {
  const wave=Math.sin(age*.38-u*8);
  return (quiet?.26:1)*wave*(3+19*(1-u)**2);
}
