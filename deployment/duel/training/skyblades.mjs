// Presentation and collision both use the same 60 Hz sword trajectories.
export const skybladeTiming = Object.freeze({
  summon:24, release:48, final:120, recover:145, end:162
});

export const skyblades = Array.from({length:24},(_,index)=>{
  const wave=Math.min(3,Math.floor(index/7)), j=index-wave*7;
  const last=wave===3;
  return {
    pulse:0,kind:last?"skyblade_final":"skyblade",delay:24+wave*24,
    group:wave,offset:-18+(j%3)*22,height:(last?232:186)+(j%3)*17,
    lane:(j%5-2)*18,depth:last?38:27,radius:last?23:15,
    speed:last?640:530+(j%3)*22,fall:last?560:455+(j%3)*18,
    damage:last?23:14,life:85
  };
});

// Segment against an AABB expanded by the projectile extents.
export function bladeContact(p, origin, box) {
  const end=[p.x,p.y,p.z];
  const pad=[p.radius,p.depth/2,p.radius];
  let low=0,high=1;
  for(let axis=0;axis<3;axis++){
    const start=origin[axis],delta=end[axis]-start;
    const upper=box[axis*2+1]+pad[axis],lower=box[axis*2]-pad[axis];
    if(!delta){
      if(start<lower||start>upper)return null;
      continue;
    }
    const a=(lower-start)/delta,b=(upper-start)/delta;
    low=Math.max(low,Math.min(a,b));high=Math.min(high,Math.max(a,b));
    if(low>high)return null;
  }
  return end.map((position,axis)=>origin[axis]+(position-origin[axis])*low);
}
