export function overlapsControls(x,y,halfWidth,height,bounds,margin=0) {
  return x+halfWidth > bounds.left-margin && x-halfWidth < bounds.right+margin &&
    y > bounds.top-margin && y-height < bounds.bottom+margin;
}

export function observeControlVisibility(canvas) {
  const cluster = canvas.parentElement.querySelector("#touch .actions");
  if (!cluster) return ()=>{};
  let bounds=null,dimmed=false;
  const measure=()=>{
    const surface=canvas.getBoundingClientRect(), area=cluster.getBoundingClientRect();
    bounds=surface.width>0 && area.width>0 ? {
      left:(area.left-surface.left)/surface.width,right:(area.right-surface.left)/surface.width,
      top:(area.top-surface.top)/surface.height,bottom:(area.bottom-surface.top)/surface.height
    } : null;
  };
  const observer=new ResizeObserver(measure);
  observer.observe(canvas);observer.observe(cluster);
  addEventListener("resize",measure,{passive:true});
  addEventListener("cem-control-layout",measure);
  return (x,y,halfWidth,height)=>{
    const next=!!bounds&&overlapsControls(x,y,halfWidth,height,bounds,dimmed?.035:.012);
    if (next===dimmed)return;
    dimmed=next;cluster.classList.toggle("fighter-behind-controls",next);
  };
}
