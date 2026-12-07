export function createImpactHaptics() {
  let last=-Infinity;
  return (events,slot,enabled=true)=>{
    if (!enabled || typeof navigator.vibrate !== "function" || document.hidden) return;
    let impact=0;
    for (const event of events) {
      if (event.kind !== "hit" && event.kind !== "block") continue;
      if (event.sourceSlot !== slot && event.targetSlot !== slot) continue;
      const strength=event.move==="awaken" ? 3 : event.power>=5 ? 2 : 1;
      impact=Math.max(impact,event.kind==="block" ? 1 : strength);
    }
    const now=performance.now();
    if (!impact || now-last<95) return;
    last=now;
    navigator.vibrate(impact===3 ? [29,16,21] : impact===2 ? 24 : 12);
  };
}

// Contact pushes away from the point of impact, except authored pull attacks.
export function impactImpulse(source,target,force,mass,weight,scale=1) {
  const side = (target.x-source.x)*source.face;
  const sign = force<0 ? source.face : Math.sign(side)*source.face || source.face;
  const dx = Math.abs(force)*scale*weight/Math.max(.6,mass)*(force<0?-1:1);
  const dz = Math.max(-.27,Math.min(.27,(target.y-source.y)/145));
  return {vx:sign*dx, vy:force>0 ? dz*dx : 0};
}
