export function amplifyUltimate(move) {
  const damage = value => Math.round(value * 1.35);
  const projectile = spec => ({
    ...spec,damage:damage(spec.damage),depth:Math.round(spec.depth * 1.35),
    radius:Math.round(spec.radius * 1.25),life:Math.round(spec.life * 1.25)
  });
  const [near,far,depth,low,high] = move.box;
  return {...move, damage:damage(move.damage),
    box:[Math.round(near * 1.3),Math.round(far * 1.3),Math.round(depth * 1.35),low,high],
    ...(move.projectile ? {projectile:projectile(move.projectile)} : {}),
    ...(move.projectiles ? {projectiles:move.projectiles.map(projectile)} : {})
  };
}

const styles = {
  fu:"dragon",xiang:"dragon",wei:"dragon",sheng:"bastion",qi:"prism",
  xuan:"bloom",chi:"orbit",min:"echo",yun:"molecule"
};
const textures = new Map();

function dragon(ctx) {
  ctx.beginPath();
  ctx.moveTo(-277,47);
  ctx.bezierCurveTo(-185,154,-77,109,-54,21);
  ctx.bezierCurveTo(-29,-90,44,-126,122,-63);
  ctx.bezierCurveTo(161,-34,184,-37,195,-66);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(147,-54);ctx.lineTo(143,-100);ctx.lineTo(175,-77);
  ctx.lineTo(191,-114);ctx.lineTo(211,-143);ctx.lineTo(205,-100);ctx.lineTo(231,-86);
  ctx.lineTo(279,-76);ctx.lineTo(252,-55);ctx.lineTo(216,-60);
  ctx.lineTo(242,-41);ctx.lineTo(203,-36);ctx.lineTo(176,-46);ctx.closePath();
  ctx.fill();ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(238,-58);ctx.quadraticCurveTo(274,-36,310,-59);
  ctx.moveTo(235,-51);ctx.quadraticCurveTo(266,-22,296,-30);
  ctx.stroke();
  ctx.save();
  ctx.shadowBlur=0;ctx.fillStyle="#351025";
  ctx.beginPath();ctx.moveTo(213,-82);ctx.lineTo(232,-78);ctx.lineTo(218,-73);ctx.closePath();ctx.fill();
  ctx.strokeStyle="#fff4d6";ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(244,-72);ctx.lineTo(252,-73);ctx.stroke();
  ctx.restore();
}

function crest(ctx, motif) {
  for(let i=0;i<9;i++){
    const a = i * Math.PI * 2 / 9;
    ctx.save();
    ctx.translate(Math.cos(a)*146,Math.sin(a)*88);
    ctx.rotate(a+Math.PI/2);
    ctx.beginPath();
    if(motif==="bloom"){
      ctx.moveTo(0,33);ctx.bezierCurveTo(-58,4,-25,-97,0,-99);
      ctx.bezierCurveTo(42,-49,39,5,0,33);
    }else if(motif==="prism" || motif==="bastion"){
      ctx.moveTo(0,-91);ctx.lineTo(29,-15);ctx.lineTo(16,47);
      ctx.lineTo(-17,47);ctx.lineTo(-30,-15);ctx.closePath();
    }else if(motif==="echo"){
      ctx.roundRect(-41,-58,82,83,6);
      ctx.moveTo(-30,-35);ctx.lineTo(-14,-35);ctx.lineTo(0,-15);ctx.lineTo(14,-45);ctx.lineTo(29,-26);
    }else if(motif==="molecule"){
      ctx.arc(0,-54,18,0,Math.PI*2);
      ctx.moveTo(0,-36);ctx.lineTo(0,25);ctx.arc(0,41,16,-Math.PI/2,Math.PI*3/2);
    }else{
      ctx.ellipse(7,-26,64,22,i*.24,0,Math.PI*2);
    }
    ctx.fill();ctx.stroke();ctx.restore();
  }
}

function texture(ribbon,motif){
  if(typeof document==="undefined")return null;
  if(textures.has(ribbon.id))return textures.get(ribbon.id);
  const canvas=document.createElement("canvas");canvas.width=640;canvas.height=340;
  const ctx=canvas.getContext("2d");ctx.translate(320,170);
  const ink=ctx.createLinearGradient(-285,70,265,-65);
  ink.addColorStop(0,ribbon.color+"20");ink.addColorStop(.46,ribbon.color);
  ink.addColorStop(.84,ribbon.core);ink.addColorStop(1,"#fff8ec");
  ctx.strokeStyle=ink;ctx.fillStyle=ink;ctx.lineJoin="round";ctx.lineCap="round";
  ctx.shadowColor=ribbon.color;ctx.shadowBlur=30;ctx.lineWidth=motif==="dragon"?12:4;
  if(motif==="dragon")dragon(ctx);else crest(ctx,motif);
  textures.set(ribbon.id,canvas);return canvas;
}

export function prepareUltimate(id,color,core){
  if(styles[id])texture({id,color,core},styles[id]);
}

export function drawUltimate(ctx,ribbon,age){
  const motif=styles[ribbon.id];
  if(!motif)return;
  const art=texture(ribbon,motif);
  if(!art)return;
  const fade=Math.sin(Math.PI*Math.min(.99,age+.095));
  const width=ribbon.radius*(4.1+age*.85);
  ctx.save();
  ctx.translate(ribbon.x,ribbon.y-ribbon.z);
  ctx.scale(ribbon.face,1);
  ctx.globalAlpha=fade*.38;
  const height=width*.53, left=motif==="dragon"?-width*.38:-width*.5;
  ctx.drawImage(art,left,-height*.61,width,height);
  ctx.restore();
}
