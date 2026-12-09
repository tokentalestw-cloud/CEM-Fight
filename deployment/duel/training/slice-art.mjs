// Original vector prototypes for the new authoritative objects.
const polygon=(ctx,color,points)=>{
  ctx.fillStyle=color;
  ctx.beginPath();
  for(const [i,[x,y]] of points.entries())i?ctx.lineTo(x,y):ctx.moveTo(x,y);
  ctx.closePath();ctx.fill();
};

export function drawSliceProjectile(ctx,p) {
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

export function drawPlantDecoy(ctx,p) {
  ctx.save();
  ctx.translate(p.x,p.y);
  ctx.strokeStyle="#526a36";ctx.lineWidth=8;
  ctx.beginPath();ctx.moveTo(-12,0);ctx.lineTo(-4,-31);ctx.lineTo(8,-31);ctx.lineTo(15,0);
  ctx.moveTo(-19,-36);ctx.lineTo(2,-51);ctx.lineTo(22,-41);ctx.stroke();
  polygon(ctx,"#819d50",[[-13,-57],[13,-56],[17,-33],[2,-23],[-12,-35]]);
  polygon(ctx,"#b0c46f",[[-11,-65],[-5,-85],[4,-78],[17,-89],[11,-65],[0,-56]]);
  ctx.fillStyle="#152615";ctx.fillRect(-7,-10,17,4);
  ctx.fillStyle="#a8df77";ctx.fillRect(-7,-10,17*p.hp/p.maxHp,4);
  ctx.restore();
}

export function drawSkillBind(ctx,kind) {
  if(kind==="roots"){
    ctx.strokeStyle="#9cb75d";ctx.lineWidth=5;
    for(const dir of [-1,1]){
      ctx.beginPath();ctx.moveTo(33*dir,1);ctx.quadraticCurveTo(-13*dir,-39,13*dir,-68);ctx.stroke();
    }
  }else{
    for(const [x,y] of [[-20,-78],[20,-78],[-27,-62],[27,-62],[-12,-25],[12,-25],[-17,-7],[17,-7]]){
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
