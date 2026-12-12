export const cinematics = {
  fu:{title:"炎龍破陣",layout:"sweep",color:"#e7562b",angle:-.09},
  sheng:{title:"巨盾堡壘",layout:"crest",color:"#d5a85c",angle:0},
  qi:{title:"結晶聖域",layout:"rise",color:"#8750e7",angle:0},
  xuan:{title:"萬葉綻放",layout:"bloom",color:"#56be5d",angle:.04},
  chi:{title:"巨掌擒摔",layout:"orbit",color:"#f29145",angle:-.12},
  min:{title:"殘響重演",layout:"scan",color:"#45bfef",angle:.065},
  wei:{title:"引雷風暴",layout:"sweep",color:"#efbd50",angle:.1},
  yun:{title:"分子渦爆",layout:"orbit",color:"#df518c",angle:.13}
};
const images=new Map();
const ease=n=>n*n*(3-2*n);
const clamp=n=>Math.max(0,Math.min(1,n));

export function preloadCinematic(id) {
  if(!cinematics[id] || images.has(id) || typeof Image==="undefined")return;
  const image=new Image();
  image.decoding="async";
  image.src=`/duel/art/ultimate/${id}.webp`;
  images.set(id,image);
}

export function cinematicTravel(scene,w,h,matrix) {
  const t=clamp(scene.age/scene.life), dir=scene.face<0?-1:1;
  const origin=Math.max(w*.07,Math.min(w*.93,scene.x*matrix.a+matrix.e));
  const ground=Math.max(h*.34,Math.min(h*.8,(scene.y-scene.z)*matrix.d+matrix.f));
  return {x:origin+dir*w*(.08+.47*(1-Math.pow(1-t,1.6))),y:ground,t,dir};
}

function wake(ctx,w,h,x,y,dir,color,opacity){
  const length=w*.46;
  const fade=ctx.createLinearGradient(x-dir*length,y,x,y);
  fade.addColorStop(0,color+"00");fade.addColorStop(.47,color+"a0");fade.addColorStop(1,color+"15");
  ctx.save();
  ctx.translate(x-dir*length*.32,y);ctx.scale(1,.42);
  ctx.translate(-x+dir*length*.32,-y);
  ctx.globalAlpha=opacity*.46;ctx.fillStyle=fade;
  ctx.beginPath();ctx.ellipse(x-dir*length*.32,y,length*.64,h*.28,0,0,Math.PI*2);ctx.fill();
  ctx.restore();
}

export function drawCinematicBackdrop(ctx,w,h,scene,quality,matrix,stageMaterials){
  if(!scene)return;
  const motif=cinematics[scene.id], img=images.get(scene.id);
  const {x,y,t,dir}=cinematicTravel(scene,w,h,matrix);
  const fade=ease(clamp(t/.11))*ease(clamp((1-t)/.41))*(scene.strength??1);
  if (fade<=0) return;
  ctx.save();ctx.resetTransform();
  if (!stageMaterials) {
    ctx.globalAlpha=fade*.70;ctx.fillStyle="#080e20";ctx.fillRect(0,0,w,h);
  }
  ctx.globalCompositeOperation="screen";
  wake(ctx,w,h,x,y,dir,motif.color,fade*(stageMaterials ? .63 : 1));
  if(img?.complete&&img.naturalWidth){
    const {layout}=motif;
    const rise=layout==="rise"?h*(.1-t*.21):layout==="bloom"?-h*t*.055:0;
    const middleY=Math.max(h*.31,y-h*.13)+rise;
    const scale=layout==="bloom"?.79+t*.19:1+t*.12;
    const mainW=Math.min(w*.91,h*1.78)*scale, mainH=h*1.08*scale;
    if(quality>1 && !stageMaterials){
      ctx.globalAlpha=fade*.41;
      ctx.drawImage(img,x-dir*w*.17-w*.56,middleY-h*.51,w*1.12,h*1.02);
    }
    ctx.translate(x,middleY);
    ctx.scale(scene.id==="fu"?-dir:dir,1);
    ctx.rotate(motif.angle+(layout==="spin"?t*.68:layout==="orbit"?t*.28:0));
    ctx.globalAlpha=fade*(stageMaterials ? .81 : .96);
    ctx.drawImage(img,-mainW*.5,-mainH*.5,mainW,mainH);
  }
  ctx.restore();
}

export function drawCinematicTitle(ctx,w,h,scene){
  if(!scene)return;
  const t=clamp(scene.age/scene.life);
  const fade=ease(clamp((t-.08)/.16))*ease(clamp((.91-t)/.3));
  if(fade<=0)return;
  const motif=cinematics[scene.id], size=Math.round(h*.053);
  ctx.save();
  ctx.globalAlpha=fade*.92;ctx.fillStyle="#fff8ed";
  ctx.shadowColor="#101d34";ctx.shadowBlur=9;
  ctx.font=`800 ${size}px system-ui,sans-serif`;
  ctx.textAlign="center";
  ctx.fillText(motif.title,w*.5,h*.22);
  ctx.restore();
}
