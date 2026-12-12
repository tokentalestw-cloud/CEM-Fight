import {drawSceneArt} from "./scene-art.mjs";
import {ease} from "./skill-motion.mjs";

const frames={
  book:[0,0,320,297],rewind:[340,0,320,318],memory:[680,0,320,287],
  dash:[0,340,320,277],spear:[340,340,320,113],storm:[680,340,239,320],
  orb:[0,680,320,286],field:[340,680,320,283],vortex:[680,680,320,215]
};
const skills={
  min:{skill1:"book",skill2:"rewind",awaken:"memory"},
  wei:{skill1:"dash",skill2:"spear",awaken:"storm"},
  yun:{skill1:"orb",skill2:"field",awaken:"vortex"}
};
const disabled=new URLSearchParams(globalThis.location?.search).get("finalArt")==="0";
let atlas;

export function usesFinalArt(id){
  if(disabled || typeof Image==="undefined" || !skills[id])return false;
  if(!atlas){
    atlas=new Image();
    atlas.src="/duel/art/vfx/r07-r09-production.webp";
    atlas.decode?.().catch(()=>{});
  }
  return atlas.complete && atlas.naturalWidth===1024;
}

function sprite(ctx,key,x,y,w,h,px=.5,py=.5){
  drawSceneArt(ctx,atlas,"effect",...frames[key],x-w*px,y-h*py,w,h);
}

const shots={
  memory_echo:{id:"min",art:"memory",w:66,h:59},
  lightning_spear:{id:"wei",art:"spear",w:131,h:34},
  storm_bolt:{id:"wei",art:"storm",w:63,h:163},
  molecular_orb:{id:"yun",art:"orb",w:70,h:67}
};
export function finalShot(ctx,p,quiet){
  const shot=shots[p.kind];
  if(!shot || !usesFinalArt(shot.id))return false;
  ctx.save();
  const age=p.age??0;
  ctx.translate(p.x,p.y-p.z);
  ctx.scale(Math.sign(p.vx)||1,1);
  if(!quiet && shot.art==="memory")ctx.rotate(-.14*Math.sin(age*.45));
  if(!quiet && shot.art==="orb")ctx.rotate(age*.09);
  if(shot.art==="storm")ctx.globalAlpha*=p.delay>0?.48:.92;
  const growth=shot.art==="orb"?.8+.2*ease(age/6):1;
  sprite(ctx,shot.art,0,0,shot.w*growth,shot.h*growth,shot.art==="spear"?.78:.5,shot.art==="storm"?.92:.5);
  ctx.restore();
  return true;
}

export function finalCast(ctx,f,x,y,z,anchor,quiet){
  const art=skills[f.id]?.[f.moveKey];
  if(!art || !f.move || f.hp<=0 || !usesFinalArt(f.id))return;
  const active=f.age>=f.move.start && f.age<f.move.activeEnd;
  if(active && !(f.id==="wei" && f.moveKey==="skill1"))return;
  const prep=f.age<f.move.start;
  const progress=ease(prep?f.age/Math.max(1,f.move.start):(f.age-f.move.activeEnd)/Math.max(1,f.move.end-f.move.activeEnd));
  ctx.save();
  const grip=anchor?.grip;
  ctx.translate(x+(grip?.[0]??f.face*29),y-z+(grip?.[1]??-59));
  ctx.scale(f.face,1);
  ctx.globalAlpha*=active?.9:prep?.40+.49*progress:.38*(1-progress);
  if(active)sprite(ctx,"dash",0,10,quiet?105:153,66,.72);
  else{
    const width=prep?43+25*progress:56;
    sprite(ctx,art,0,0,width,art==="spear"?width*.25:width*.84);
  }
  ctx.restore();
}

export function finalMark(ctx,f,x,y,tick,quiet){
  if(!(f.defenseWeakUntil>tick) || !usesFinalArt("yun"))return;
  ctx.save();
  ctx.globalAlpha*=Math.min(quiet?.58:.76,(f.defenseWeakUntil-tick)/15);
  sprite(ctx,"field",x,y,99,34,.5,.76);
  ctx.restore();
}

export function finalEvent(art,ev,id){
  if(ev.kind==="support" && art==="rewind")return "rewind";
  if(ev.kind==="slash"){
    if(id==="yun"&&art==="vortex")return ev.pulse===0?"compress":"burst";
    if(id==="yun"&&art==="field")return "field";
    return null;
  }
  if(ev.kind!=="hit" && ev.kind!=="block")return null;
  if(ev.fxFrom && id==="wei")return "chain";
  return "impact";
}

export function finalEventArt(id,key){
  const art=skills[id]?.[key];
  return art && usesFinalArt(id)?art:null;
}

export function drawFinalEvent(ctx,r,t,quiet){
  if(r.mode==="chain"){
    const dx=r.x-r.fromX,dy=r.y-r.z-(r.fromY-55);
    ctx.rotate(Math.atan2(dy,dx));
    sprite(ctx,"spear",0,0,Math.max(22,Math.hypot(dx,dy)),quiet?16:27,1);
  }else if(r.mode==="rewind"){
    const dx=(r.fromX??r.x)-r.x,dy=(r.fromY??r.y)-r.y;
    if(!quiet){
      ctx.save();
      ctx.globalAlpha*=.44;
      sprite(ctx,"memory",dx*(1-t),dy*(1-t),72,73);
      ctx.restore();
    }
    sprite(ctx,"rewind",0,0,86-28*t,81-25*t);
  }else if(r.mode==="compress" || r.mode==="burst"){
    const radius=r.mode==="compress"?168-103*t:69+116*t;
    sprite(ctx,"vortex",0,0,radius,radius*.46,.5,.78);
  }else{
    const width=r.mode==="field"?154:76+29*t;
    sprite(ctx,r.art,0,0,width,r.mode==="field"?67:r.art==="spear"?27:width*.67);
  }
}
