export function overlapsControls(x,y,halfWidth,height,bounds,margin=0) {
  return x+halfWidth > bounds.left-margin && x-halfWidth < bounds.right+margin &&
    y > bounds.top-margin && y-height < bounds.bottom+margin;
}

export function observeControlVisibility(canvas,perButton=false) {
  const cluster = canvas.parentElement.querySelector("#touch .actions");
  if (!cluster) return ()=>{};
  const keys=perButton?[...cluster.querySelectorAll("button")].map(button=>({button,hit:false,dim:false})):[];
  let bounds=null,dimmed=false;
  const measure=()=>{
    const surface=canvas.getBoundingClientRect(), area=cluster.getBoundingClientRect();
    for(const key of keys){
      const box=key.button.getBoundingClientRect();
      key.bounds=surface.width && surface.height && box.width ? {
        left:(box.left-surface.left)/surface.width,right:(box.right-surface.left)/surface.width,
        top:(box.top-surface.top)/surface.height,bottom:(box.bottom-surface.top)/surface.height
      }:null;
    }
    bounds=surface.width>0 && area.width>0 ? {
      left:(area.left-surface.left)/surface.width,right:(area.right-surface.left)/surface.width,
      top:(area.top-surface.top)/surface.height,bottom:(area.bottom-surface.top)/surface.height
    } : null;
  };
  measure();
  const observer=new ResizeObserver(measure);
  observer.observe(canvas);observer.observe(cluster);
  addEventListener("resize",measure,{passive:true});
  addEventListener("cem-control-layout",measure);
  if(perButton)return (x,y,halfWidth,height)=>{
    // Accumulate every visible actor, then update each button once per draw.
    for(const key of keys){
      if(x!==undefined){
        if(key.bounds && overlapsControls(x,y,halfWidth,height,key.bounds,key.dim?.018:.004))key.hit=true;
      }else{
        if(key.dim!==key.hit)key.button.classList.toggle("over-actor",key.hit);
        key.dim=key.hit;
        key.hit=false;
      }
    }
  };
  return (x,y,halfWidth,height)=>{
    const next=!!bounds&&overlapsControls(x,y,halfWidth,height,bounds,dimmed?.035:.012);
    if (next===dimmed)return;
    dimmed=next;cluster.classList.toggle("fighter-behind-controls",next);
  };
}
