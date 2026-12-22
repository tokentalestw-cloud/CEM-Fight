// Render-only impulses in camera space. Aiming at the focus again after the
// offset would cancel the kick precisely where a melee impact is seen.
export function strength(event,slot){
  const own=event.sourceSlot===slot||event.targetSlot===slot;
  const size=event.kind==='block'?(event.perfectGuard?.092:.046):
    event.kind==='debris'?.04:event.move==='awaken'?.225:
    event.tier==='skill'?.158:event.tier==='heavy'||event.power>=5?.128:.072;
  return size*(own?1:.32);
}

export function kick(view,e,face){
  const size=strength(e,view.localSlot??0);
  if(size<view.shake*.72)return;
  view.shake=Math.max(size,view.shake*.8);
  view.kickSide=face;
  view.kickAge=0;
}
export function applyImpulse(view,dt){
  if(!view.shake||view.reduced||view.vista){view.shake=0;return;}
  const t=view.kickAge;
  const camera=view.camera;
  const sign=view.kickSide*view.side;
  const a=view.shake;
  camera.translateX(sign*a*Math.cos(83*t));
  camera.translateY(a*.62*Math.cos(116*t+.42));
  camera.translateZ(-a*.74*Math.cos(43*t));
  camera.rotateZ(sign*.036*a*Math.cos(72*t));
  view.kickAge+=dt;
  view.shake=t>.24?0:a*Math.exp(-dt*14);
}

// Don't blend across state changes, freezes or newly active attack frames.
export function poseAge(f,old,alpha){
  if(!old||old.state!==f.state||f.freeze||!(old.age<f.age)||f.age-old.age>4)return f.age;
  if(f.move&&old.age<f.move.start&&f.age>=f.move.start)return f.age;
  return old.age+(f.age-old.age)*alpha;
}
