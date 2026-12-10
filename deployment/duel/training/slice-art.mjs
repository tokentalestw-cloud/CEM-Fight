import {finalShot} from "./r07-r09-production-art.mjs";
import {r06Bind,r06Blade} from "./r06-production-art.mjs";
import {r04Bind} from "./r04-production-art.mjs";
import {r05Bind,r05Decoy} from "./r05-production-art.mjs";
import {ease,skillMotion,skillPolish} from "./skill-motion.mjs";
import {drawPilotProjectile,pilotSprite} from "./skill-pilot-art.mjs";

// Original vector prototypes for the new authoritative objects.
const polygon=(ctx,color,points)=>{
  ctx.fillStyle=color;
  ctx.beginPath();
  for(const [i,[x,y]] of points.entries())i?ctx.lineTo(x,y):ctx.moveTo(x,y);
  ctx.closePath();ctx.fill();
};

export function drawSliceProjectile(ctx,p,quiet=false) {
  if(r06Blade(ctx,p,quiet)||finalShot(ctx,p,quiet))return true;
  if (drawPilotProjectile(ctx,p,quiet)) return true;
  if (["magnetic_blade","memory_echo","lightning_spear","storm_bolt","molecular_orb"].includes(p.kind)) {
    drawRosterProjectile(ctx,p);
    return true;
  }
  if (["skyblade","skyblade_final","floating_blade"].includes(p.kind)) {
    drawSwordProjectile(ctx,p);
    return true;
  }
  if (!["flame_fist","fire_dragon","thorn_field"].includes(p.kind)) return false;
  ctx.save();
  ctx.translate(p.x,p.y-p.z);
  const scale=(p.radius??32)/32;
  ctx.scale((Math.sign(p.vx)||1)*scale,scale);
  if(p.kind==="flame_fist"){
    polygon(ctx,"#c64b24",[[-49,3],[-17,-12],[-33,-24],[9,-21],[25,-14],[30,16],[-15,22]]);
    ctx.fillStyle="#f39641";ctx.fillRect(-9,-18,31,34);
    for(let index=0;index<4;index++){
      ctx.fillStyle=index%2?"#ffc266":"#ffdd8d";
      ctx.fillRect(12+index%2*3,-19+index*9,16,8);
    }
    polygon(ctx,"#ed792e",[[-1,4],[15,1],[25,9],[18,20],[5,17]]);
  }else if(p.kind==="fire_dragon"){
    ctx.strokeStyle="#be4d20";ctx.lineWidth=13;ctx.lineCap="round";ctx.beginPath();
    ctx.moveTo(15,2);ctx.bezierCurveTo(-7,-23,-29,28,-58,2);ctx.stroke();
    ctx.strokeStyle="#ffad4e";ctx.lineWidth=5;ctx.stroke();
    polygon(ctx,"#ffe28b",[[6,-6],[11,-18],[16,-11],[24,-25],[25,-12],[30,-17],[29,-6],[41,-3],[45,4],[29,6],[38,12],[23,14],[15,6],[6,8]]);
    ctx.fillStyle="#6f321a";ctx.fillRect(27,-5,4,3);
  }else{
    ctx.translate(0,(p.z??27)/scale);
    for(let i=-3;i<=3;i++){
      const y=i%2?5:0;
      polygon(ctx,"#294c28",[[i*8-8,y],[i*8-1,y-14],[i*8+3,y-20],[i*8+2,y-3],[i*8+10,y+2]]);
      ctx.fillStyle="#7b9952";ctx.fillRect(i*8-4,y,9,3);
    }
  }
  ctx.restore();
  return true;
}

export function drawPlantDecoy(ctx,p,tick) {
  ctx.save();
  ctx.translate(p.x,p.y);
  const remaining=(p.until??tick+270)-tick;
  const growth=Math.min(1,Math.max(.2,1-(remaining-256)/14));
  const production=r05Decoy(ctx,remaining);
  if(!production){
    pilotSprite(ctx,"fissure",0,0,63,22,.5,.68);
    ctx.save();
    if(skillMotion){
      const emergence=ease(growth);
      ctx.beginPath();
      ctx.rect(-45,-105,90,107);
      ctx.clip();
      ctx.translate(0,81*(1-emergence));
      ctx.globalAlpha*=ease(((p.until??tick+14)-tick)/14);
    }
    const painted=pilotSprite(ctx,"decoy",0,1,58,skillMotion?91:91*growth,.5,1);
    ctx.restore();
    if(!painted){
      ctx.strokeStyle="#526a36";ctx.lineWidth=8;
      ctx.beginPath();ctx.moveTo(-12,0);ctx.lineTo(-4,-31);ctx.lineTo(8,-31);ctx.lineTo(15,0);
      ctx.moveTo(-19,-36);ctx.lineTo(2,-51);ctx.lineTo(22,-41);ctx.stroke();
      polygon(ctx,"#819d50",[[-13,-57],[13,-56],[17,-33],[2,-23],[-12,-35]]);
      polygon(ctx,"#b0c46f",[[-11,-65],[-5,-85],[4,-78],[17,-89],[11,-65],[0,-56]]);
    }
  }
  ctx.fillStyle="#152615";ctx.fillRect(-7,-10,17,4);
  ctx.fillStyle="#a8df77";ctx.fillRect(-7,-10,17*p.hp/p.maxHp,4);
  ctx.restore();
}

export function drawSkillBind(ctx,kind,joints,face=1,remaining=0,quiet=false,hitAge=0,behind=false,bindArt=null,bindAge=hitAge) {
  if (kind==="crystal" && r04Bind(ctx,bindArt,joints,face,remaining,quiet,bindAge,behind))return;
  if(kind==="metal"){
    if(bindArt==="magnet-hand" && r06Bind(ctx,face,bindAge,remaining,quiet,behind))return;
    if(behind)return;
  }
  if (kind==="roots" && r05Bind(ctx,joints,face,remaining,quiet,behind))return;
  if (kind==="roots" || kind==="crystal") {
    ctx.save();
    const rise=kind==="roots"?Math.min(1,Math.max(.22,(47-remaining)/12)):skillMotion?.24+.76*ease((hitAge+1)/8):1;
    ctx.globalAlpha=(quiet?.58:.83)*Math.min(1,remaining/5);
    const split=skillPolish && skillMotion;
    if (split) {
      ctx.beginPath();
      ctx.rect(-70,behind?-128:-49,140,behind?79:62);
      ctx.clip();
    }
    if(skillMotion && kind==="roots"){
      const unwrap=ease(1-remaining/8);
      const wind=quiet?0:Math.sin(remaining*.23)*7*(1-unwrap);
      ctx.translate(wind,4*unwrap);
      ctx.rotate(quiet?0:wind*.012);
    }
    if(skillMotion && kind==="crystal"){
      const breakOpen=ease(1-remaining/9);
      if(breakOpen>0)pilotSprite(ctx,"shards",0,-43,72+51*breakOpen,60+37*breakOpen);
    }
    const torso=kind==="roots" && split && joints?.length ? (joints[2][0]+joints[3][0])*.5 : 0;
    const painted=pilotSprite(ctx,kind==="roots"?"vine":"crystal",torso,2,kind==="roots"?96:100,96*rise,.5,1);
    ctx.restore();
    if (behind || (painted && kind==="roots")) return;
  }
  if(kind==="roots"){
    ctx.strokeStyle="#9cb75d";ctx.lineWidth=5;
    for(const dir of [-1,1]){
      ctx.beginPath();ctx.moveTo(33*dir,1);ctx.quadraticCurveTo(-13*dir,-39,13*dir,-68);ctx.stroke();
    }
  }else if(kind==="metal"){
    ctx.strokeStyle="#efbe74";ctx.lineWidth=6;
    ctx.strokeRect(-22,-44,44,28);
    for(const x of [-19,-9,1,11])ctx.fillRect(x,-56,8,16);
  }else{
    const fallback=[[-20,-78],[20,-78],[-27,-62],[27,-62],[-12,-25],[12,-25],[-17,-7],[17,-7]];
    for(const [x,y] of joints??fallback.map(([x,y])=>[x*face,y])){
      const lock=skillMotion ? 10+7*ease((hitAge+1)/6) : 17;
      if (pilotSprite(ctx,"cube",x,y,lock,lock)) continue;
      polygon(ctx,"#7c6ec4",[[x-6,y-4],[x,y-8],[x+7,y-4],[x+7,y+4],[x,y+8],[x-6,y+4]]);
      polygon(ctx,"#dbceff",[[x-6,y-4],[x,y-8],[x+7,y-4],[x,y]]);
    }
  }
}

function drawSwordProjectile(ctx,p) {
  const delayed=p.delay>0, strong=p.kind==="skyblade_final";
  ctx.save();
  ctx.translate(p.x,p.y-p.z);
  const face=Math.sign(p.vx)||1;
  ctx.scale(face,1);
  ctx.rotate(p.vz?Math.atan2(-p.vz,Math.abs(p.vx)):-.08);
  ctx.globalAlpha=delayed?.80:1;
  if(strong)ctx.scale(1.4,1.4);
  if(!delayed){
    const trail=strong?64:46;
    polygon(ctx,"#569fff35",[[-trail,-6],[-5,-4],[12,0],[-9,5],[-trail,7]]);
    polygon(ctx,"#8ddfff80",[[-trail+11,0],[-8,-2],[8,1],[-8,3]]);
  }
  ctx.fillStyle="#2e506b";ctx.fillRect(-15,-2,10,4);
  polygon(ctx,"#d5bd71",[[-7,-7],[-3,-6],[-3,6],[-7,7]]);
  polygon(ctx,"#569cf4",[[-3,-4],[15,-4],[25,0],[15,4],[-3,4]]);
  polygon(ctx,"#dbf6ff",[[-3,-4],[15,-4],[25,0],[-3,0]]);
  ctx.restore();
}

function drawRosterProjectile(ctx,p) {
  ctx.save();
  ctx.translate(p.x,p.y-p.z);
  ctx.scale(Math.sign(p.vx)||1,1);
  if(p.kind==="magnetic_blade"){
    polygon(ctx,"#c69b5a",[[-32,-8],[3,-15],[35,0],[3,11],[-19,8]]);
    polygon(ctx,"#fff0bd",[[0,-13],[35,0],[1,1],[-11,-5]]);
  }else if(p.kind==="memory_echo"){
    ctx.fillStyle="#296b7b94";ctx.fillRect(-22,-29,43,58);
    ctx.strokeStyle="#88e3e8";ctx.lineWidth=2;ctx.strokeRect(-22,-29,43,58);
    polygon(ctx,"#acf1ed",[[-13,12],[-8,-7],[-2,-10],[-5,-19],[4,-21],[10,-14],[8,-9],[14,8],[8,19],[-1,9],[-7,18]]);
  }else if(p.kind==="molecular_orb"){
    ctx.strokeStyle="#eeb4cb";ctx.lineWidth=4;
    ctx.beginPath();ctx.moveTo(-16,-9);ctx.lineTo(14,-13);ctx.lineTo(13,14);ctx.closePath();ctx.stroke();
    for(const [x,y,r] of [[-16,-9,9],[14,-13,7],[13,14,10]]){
      ctx.fillStyle="#f8c3dc";ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    }
  }else{
    if(p.kind==="storm_bolt")ctx.rotate(Math.PI/2);
    polygon(ctx,"#fff2a6",[[-40,-3],[-9,-11],[-14,-2],[11,-9],[38,0],[10,8],[11,2],[-13,8]]);
  }
  ctx.restore();
}

export function drawRosterImpact(ctx,r,t) {
  if(!["shield_charge","fortress_slam","metal_hand","molecular_vortex","molecular_field","lightning_dash"].includes(r.style))return false;
  ctx.save();
  ctx.translate(r.x,r.y-r.z);
  ctx.scale(r.face,1);
  ctx.globalAlpha=(1-t)*.85;
  if(r.style==="shield_charge"||r.style==="fortress_slam"){
    const size=r.style==="fortress_slam"?1.5:.85;
    ctx.scale(size,size);
    polygon(ctx,"#a2aa65",[[-23,-26],[23,-26],[30,-16],[23,19],[0,34],[-24,19],[-30,-16]]);
    polygon(ctx,"#eee9a4",[[0,-24],[8,-23],[8,21],[0,29],[-7,19],[-7,-23]]);
  }else if(r.style==="metal_hand"){
    ctx.fillStyle="#d6aa66";ctx.fillRect(-24,-10,46,28);
    for(let i=0;i<4;i++)ctx.fillRect(-25+i*13,-33+Math.abs(i-1)*4,10,27);
    polygon(ctx,"#edd5a1",[[-25,5],[-39,-11],[-33,-20],[-17,-1],[-15,13]]);
  }else if(r.style==="lightning_dash"){
    polygon(ctx,"#fff0a0",[[-55,0],[-12,-14],[-19,-2],[16,-13],[61,-3],[23,10],[28,2],[-14,14]]);
  }else{
    ctx.strokeStyle="#df8eb0";ctx.lineWidth=3;
    const span=r.style==="molecular_vortex"?33:21;
    ctx.beginPath();ctx.moveTo(-span,-15);ctx.lineTo(0,23);ctx.lineTo(span,-15);ctx.closePath();ctx.stroke();
    for(const [x,y] of [[-span,-15],[0,23],[span,-15]]){
      ctx.fillStyle="#ffe0ea";ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.fill();
    }
  }
  ctx.restore();
  return true;
}
