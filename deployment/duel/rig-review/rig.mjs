import {profiles} from "../training/moves.mjs";
import {resolveMoveStage} from "../training/clips.mjs";

export const move = profiles.xiang.moves.Attack1;
// pelvis offset, torso degrees, upper-arm, forearm, blade offset, coat follow-through
export const poses = [
  [-46,12,-12, 32, 42, 10, -6], [-56,15,-17, 14, 98, 38,-11],
  [-49,11,-20,-18,145, 43,-15], [-23, 4, -8,-25, 62,-29,-10],
  [  0, 0,  0,  0,  0,  0,  0], [  1, 1,  4, 13, -9, 15,  9],
  [  1, 3,  6, 30,-10, 12, 14], [-13, 7,  2, 33,  8,  3, 10],
  [-27,10, -4, 38, 18,  3,  5], [-43,12,-10, 32, 36,  8, -2],
];
const radians = deg => deg*Math.PI/180;
const delta = (a,b) => [b[0]-a[0],b[1]-a[1]];
const add = (a,b) => [a[0]+b[0],a[1]+b[1]];
const distance = (a,b) => Math.hypot(...delta(a,b));
const rotate = ([x,y],a) => [x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];
const angle = (a,b) => Math.atan2(b[1]-a[1],b[0]-a[0]);
export const skeleton = {
  pelvis:[309,232], neck:[352,89], shoulder:[392,101], elbow:[486,102], grip:[576,108], tip:[776,93],
  backShoulder:[246,116], backElbow:[186,146], backGrip:[138,171],
  frontHip:[357,245], frontKnee:[439,272], frontAnkle:[449,361],
  backHip:[271,253], backKnee:[114,318], backAnkle:[53,353],
};
const bind=skeleton;
export const plantedFeet = [bind.frontAnkle,bind.backAnkle];

export function poseIndex(age) {
  const tick=Math.max(0,Math.min(move.end-1,Math.floor(age)));
  const {stage}=resolveMoveStage({move,age:tick});
  if(stage==="startup")return Math.floor(tick*4/move.start);
  if(stage==="active")return 4+Math.floor((tick-move.start)*2/(move.activeEnd-move.start));
  return 6+Math.floor((tick-move.activeEnd)*4/(move.end-move.activeEnd));
}

function leg(hip,knee,ankle,target,foot=ankle){
  const a=distance(hip,knee), b=distance(knee,ankle);
  const d=distance(target,foot);
  const span=Math.max(Math.abs(a-b)+.001,Math.min(a+b-.001,d));
  const turn=Math.acos((a*a+span*span-b*b)/(2*a*span));
  const side=Math.sign(Math.sin(angle(hip,knee)-angle(hip,ankle)))||1;
  const bearing=angle(target,foot)+side*turn;
  const joint=add(target,[a*Math.cos(bearing),a*Math.sin(bearing)]);
  return {hip:target,knee:joint,ankle:foot,reachable:Math.abs(span-d)<.002};
}

// As the figure settles, fold the wide fighting stance toward the pelvis.
// Solve the knees again so the costume's shins and thighs keep their lengths.
export function settleGroundPose(pose) {
  const amount = Math.min(1, Math.abs(pose.roll) / 72);
  const {bind} = pose;
  const fold = (name, side) => {
    const limb = pose[name];
    const hip = bind[name+"Hip"], knee = bind[name+"Knee"], ankle = bind[name+"Ankle"];
    const target = [limb.hip[0] + side * 12, limb.hip[1] + (distance(hip,knee)+distance(knee,ankle))*.84];
    const foot = limb.ankle.map((value,i)=>value+(target[i]-value)*amount);
    return leg(hip,knee,ankle,limb.hip,foot);
  };
  return {...pose,roll:pose.roll*84/72,front:fold("front",1),back:fold("back",-1)};
}

export function samplePose(index,{params=poses[index],feet=plantedFeet,rig:bind=skeleton}={}) {
  const [dx,dy,turn,up,fore,blade,coat]=params;
  const root=add(bind.pelvis,[dx,dy]);
  const body = point=>add(root,rotate(delta(bind.pelvis,point),radians(turn)));
  const shoulder=body(bind.shoulder), elbow=add(shoulder,rotate(delta(bind.shoulder,bind.elbow),radians(turn+up)));
  const grip=add(elbow,rotate(delta(bind.elbow,bind.grip),radians(turn+fore)));
  const bladeAngle=radians(turn+fore*.35+blade);
  const tip=add(grip,rotate(delta(bind.grip,bind.tip),bladeAngle));
  const backShoulder=body(bind.backShoulder);
  const backElbow=add(backShoulder,rotate(delta(bind.backShoulder,bind.backElbow),radians(turn-up*.25)));
  const backGrip=add(backElbow,rotate(delta(bind.backElbow,bind.backGrip),radians(turn-fore*.15)));
  const front=leg(bind.frontHip,bind.frontKnee,bind.frontAnkle,add(bind.frontHip,[dx*.5,dy]),feet[0]);
  const back=leg(bind.backHip,bind.backKnee,bind.backAnkle,add(bind.backHip,[dx*.39,dy]),feet[1]);
  return {bind,root,neck:body(bind.neck),turn:radians(turn),coat:radians(turn+coat),shoulder,elbow,grip,tip,bladeAngle,
    contact:[grip[0]+(tip[0]-grip[0])*.8,grip[1]+(tip[1]-grip[1])*.8],
    backShoulder,backElbow,backGrip,front,back};
}

// Polygon cutouts from the approved R03 attack illustration. Overlapping seams
// and newly exposed surfaces are pending dedicated layered artwork.
const masks = {
  torso:[[200,97],[265,52],[319,48],[344,71],[408,79],[410,126],[384,146],[368,225],[322,271],[201,244],[185,200],[225,168]],
  head:[[314,0],[406,0],[415,81],[391,111],[376,139],[310,139],[308,101],[324,66]],
  coat:[[244,169],[296,170],[289,206],[194,268],[140,318],[87,327],[63,255],[139,222],[212,210]],
  frontUpper:[[296,206],[393,198],[455,218],[468,273],[420,300],[360,282],[301,280]],
  frontLower:[[414,258],[461,248],[477,317],[468,368],[426,372],[418,327],[400,293]],
  frontBoot:[[424,346],[469,346],[482,372],[526,391],[523,430],[411,430],[410,388]],
  backUpper:[[270,218],[307,266],[274,295],[193,329],[129,355],[93,320],[145,263]],
  backLower:[[102,302],[136,311],[115,354],[57,388],[20,366],[54,331]],
  backBoot:[[23,349],[67,351],[67,377],[55,407],[55,430],[0,430],[1,397]],
  armUpper:[[383,78],[497,75],[505,123],[458,132],[382,140]],
  armLower:[[468,77],[541,83],[559,88],[564,117],[525,119],[471,127]],
  hand:[[535,86],[584,85],[594,94],[604,96],[604,115],[594,119],[557,129],[535,116]],
  backArmUpper:[[183,119],[251,94],[270,126],[223,162],[184,166]],
  backArmLower:[[92,185],[113,174],[166,133],[197,143],[187,168],[146,190],[105,212],[86,207]],
  blade:[[600,85],[649,83],[781,83],[785,98],[729,114],[613,120],[604,115],[595,114],[594,95]],
};

// Local texture reconstruction beneath the original cutouts.
const patches = [
  ["frontHip", [377,229,17,13], [29,20], p=>p.front.hip, p=>p.turn, "#22232b"],
  ["backHip", [340,247,19,13], [27,18], p=>p.back.hip, p=>p.turn, "#23242c"],
  ["frontKnee", [444,251,11,21], [25,21], p=>p.front.knee, p=>angle(p.front.hip,p.front.knee), "#27252c"],
  ["backKnee", [96,319,12,12], [20,17], p=>p.back.knee, p=>angle(p.back.knee,p.back.ankle), "#22252d"],
  ["coatRoot", [213,218,16,13], [34,22], p=>p.root, p=>p.coat, "#202d44"],
  ["shoulder", [414,94,22,13], [25,18], p=>p.shoulder, p=>p.turn, "#222d43"],
  ["elbow", [462,86,14,24], [22,21], p=>p.elbow, p=>angle(p.shoulder,p.elbow), "#31445d"],
  ["rearWrist", [112,177,12,9], [16,11], p=>p.backGrip, p=>angle(p.backElbow,p.backGrip), "#272934"],
  ["coatLining", [206,203,14,14], [26,17], p=>add(p.root,rotate([-36,11],p.coat)), p=>p.coat, "#222c3a"],
  ["grip", [558,96,15,11], [20,9], p=>p.grip, p=>p.bladeAngle, "#2b2b34"],
];
const pivots = {
  torso:"pelvis",head:"neck",coat:"pelvis",frontUpper:"frontHip",frontLower:"frontKnee",frontBoot:"frontAnkle",
  backUpper:"backHip",backLower:"backKnee",backBoot:"backAnkle",armUpper:"shoulder",armLower:"elbow",
  hand:"grip",backArmUpper:"backShoulder",backArmLower:"backElbow",blade:"grip",
};

export function layerManifest() {
  return Object.entries(masks).map(([id,polygon])=>{
    const xs=polygon.map(point=>point[0]),ys=polygon.map(point=>point[1]);
    const x=Math.min(...xs),y=Math.min(...ys);
    const pivot=bind[pivots[id]];
    return {id,crop:[x,y,Math.max(...xs)-x,Math.max(...ys)-y],pivot,
      cropPivot:[pivot[0]-x,pivot[1]-y],mask:polygon};
  });
}

export function seamRegions(p) {
  return patches.map(([id,sourceRect,radii,point,rotation,color])=>
    ({id,sourceRect,radii,center:point(p),angle:rotation(p),color}));
}

export function attachmentTransforms(p){
  const bind=p.bind??skeleton;
  const rigid=(point,rotation=0)=>({point,rotation});
  const bone=(a,b,from,to)=>rigid(from,angle(from,to)-angle(a,b));
  const forearm=bone(bind.elbow,bind.grip,p.elbow,p.grip);
  const wristOffset=Math.atan2(Math.sin(p.bladeAngle-forearm.rotation),Math.cos(p.bladeAngle-forearm.rotation));
  const handAngle=bind===skeleton?
    forearm.rotation+Math.max(-Math.PI/6,Math.min(Math.PI/6,wristOffset)):p.bladeAngle;
  return {
    backUpper:bone(bind.backHip,bind.backKnee,p.back.hip,p.back.knee),
    backLower:bone(bind.backKnee,bind.backAnkle,p.back.knee,p.back.ankle),
    backBoot:rigid(p.back.ankle),
    frontUpper:bone(bind.frontHip,bind.frontKnee,p.front.hip,p.front.knee),
    frontLower:bone(bind.frontKnee,bind.frontAnkle,p.front.knee,p.front.ankle),
    frontBoot:rigid(p.front.ankle),
    backArmUpper:bone(bind.backShoulder,bind.backElbow,p.backShoulder,p.backElbow),
    backArmLower:bone(bind.backElbow,bind.backGrip,p.backElbow,p.backGrip),
    backHand:rigid(p.backGrip,angle(bind.backElbow,p.backGrip)-angle(bind.backElbow,bind.backGrip)),
    torso:rigid(p.root,p.turn),
    coat:rigid(p.root,p.coat),
    armUpper:bone(bind.shoulder,bind.elbow,p.shoulder,p.elbow),
    armLower:forearm,
    blade:rigid(p.grip,p.bladeAngle),
    hand:rigid(p.grip,handAngle),
    head:rigid(p.neck,p.headPitch??p.turn*.25),
  };
}

export const originalOrder=["backUpper","backLower","backBoot","frontUpper","frontLower","frontBoot",
  "backArmUpper","backArmLower","torso","coat","armUpper","armLower","blade","hand","head"];

export function drawSeamPatches(ctx,image,p) {
  for(const {center,angle,radii:[rx,ry],color,sourceRect} of seamRegions(p)){
    ctx.save();
    ctx.translate(...center);ctx.rotate(angle);
    ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,Math.PI*2);ctx.clip();
    ctx.fillStyle=color;ctx.fillRect(-rx,-ry,rx*2,ry*2);
    ctx.drawImage(image,...sourceRect,-rx,-ry,rx*2,ry*2);
    ctx.restore();
  }
}

export function drawRig(ctx,image,index,{repaired=true,pose=samplePose(index)}={}) {
  const p=pose;
  if(repaired)drawSeamPatches(ctx,image,p);
  function layer(name,origin,position,turn=0) {
    ctx.save();
    ctx.translate(...position);ctx.rotate(turn);ctx.translate(-origin[0],-origin[1]);
    ctx.beginPath();
    for(const [i,point] of masks[name].entries())i===0?ctx.moveTo(...point):ctx.lineTo(...point);
    ctx.closePath();ctx.clip();ctx.drawImage(image,0,0);
    ctx.restore();
  }
  const transforms=attachmentTransforms(p);
  for(const name of originalOrder){
    const {point,rotation}=transforms[name];
    layer(name,bind[pivots[name]],point,rotation);
  }
  return p;
}
