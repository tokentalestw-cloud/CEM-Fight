// Independent opt-in switches for the rendering experiment.
const mode=typeof location==="undefined"?"":new URLSearchParams(location.search).get("rigLab");
export const labMask=mode==="mask"||mode==="all";
export const labAffine=mode==="affine"||mode==="all";
export const labIdle=mode==="idle"||mode==="all";
export const labGeometry=mode==="geometry"||mode==="all";
export const labCache=mode==="cache";
export const labGPU=mode==="gpu";
