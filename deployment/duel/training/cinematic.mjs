export const cinematics = {
  fu:{title:"炎龍破陣",layout:"sweep",color:"#e7562b",angle:-.09},
  sheng:{title:"重盾破城",layout:"crest",color:"#d5a85c",angle:0},
  xiang:{title:"無限刃域",layout:"spin",color:"#458bea",angle:-.19},
  qi:{title:"結晶聖域",layout:"rise",color:"#8750e7",angle:0},
  xuan:{title:"萬葉綻放",layout:"bloom",color:"#56be5d",angle:.04},
  chi:{title:"磁極共振",layout:"orbit",color:"#f29145",angle:-.12},
  min:{title:"記憶重現",layout:"scan",color:"#45bfef",angle:.065},
  wei:{title:"雷翼天翔",layout:"sweep",color:"#efbd50",angle:.1},
  yun:{title:"分子超臨界",layout:"orbit",color:"#df518c",angle:.13}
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

function mist(ctx,w,h,color,opacity) {
  const r=Math.max(w,h)*.7;
  const pulse=ctx.createRadialGradient(w*.5,h*.42,0,w*.5,h*.42,r);
  pulse.addColorStop(0,color+"ea");pulse.addColorStop(.38,color+"62");pulse.addColorStop(1,color+"00");
  ctx.globalAlpha=opacity*.22;ctx.fillStyle=pulse;ctx.fillRect(0,0,w,h);
  ctx.globalAlpha=opacity*.15;
  for(let i=0;i<2;i++){
    const band=ctx.createLinearGradient(0,h*i*.7,0,h*(.3+i*.7));
    band.addColorStop(0,color+"00");band.addColorStop(.5,color+"a0");band.addColorStop(1,color+"00");
    ctx.fillStyle=band;ctx.fillRect(0,h*i*.7,w,h*.3);
  }
}

export function drawCinematicBackdrop(ctx,w,h,scene,quality){
  if(!scene)return;
  const motif=cinematics[scene.id], img=images.get(scene.id);
  const t=clamp(scene.age/scene.life);
  const fade=ease(clamp(t/.13))*ease(clamp((1-t)/.42));
  if (fade<=0) return;
  ctx.save();ctx.resetTransform();
  ctx.globalAlpha=fade*.64;ctx.fillStyle="#091020";ctx.fillRect(0,0,w,h);
  ctx.globalCompositeOperation="screen";
  mist(ctx,w,h,motif.color,fade);
  if(img?.complete&&img.naturalWidth){
    const {layout}=motif;
    const drift=layout==="sweep"?(t-.43)*w*.31*scene.face:
      layout==="scan"?(t-.45)*w*.12*scene.face:0;
    const rise=layout==="rise"?h*(.16-t*.23):0;
    ctx.translate(w*.5+drift,h*.46+rise);
    ctx.rotate(motif.angle+(layout==="spin"?t*.68:layout==="orbit"?t*.28:0));
    // The artwork fills the arena vertically; a wider diffused copy reaches the edges.
    const scale=layout==="bloom"?.79+t*.19:1+t*.12;
    const mainW=Math.min(w*.87,h*1.7)*scale, mainH=h*1.07*scale;
    if(quality>1){
      ctx.globalAlpha=fade*.31;
      ctx.drawImage(img,-w*.59,-h*.49,w*1.18,h*.98);
    }
    ctx.globalAlpha=fade*.92;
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
