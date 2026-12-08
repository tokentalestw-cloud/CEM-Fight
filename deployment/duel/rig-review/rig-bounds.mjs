// Track conservative source coverage without reading pixels back from the GPU.
export function trackRigBounds(ctx,width,height){
  let left=width,top=height,right=0,bottom=0;
  const include=(x,y,w,h)=>{
    const matrix=ctx.getTransform();
    for(let i=0;i<4;i++){
      const u=x+(i&1?w:0),v=y+(i&2?h:0);
      const tx=matrix.a*u+matrix.c*v+matrix.e;
      const ty=matrix.b*u+matrix.d*v+matrix.f;
      left=Math.min(left,tx);right=Math.max(right,tx);
      top=Math.min(top,ty);bottom=Math.max(bottom,ty);
    }
  };
  const image=ctx.drawImage.bind(ctx),fill=ctx.fillRect.bind(ctx);
  ctx.drawImage=(source,...args)=>{
    if(args.length===8)include(args[4],args[5],args[6],args[7]);
    else if(args.length===4)include(...args);
    else include(args[0],args[1],source.width,source.height);
    image(source,...args);
  };
  ctx.fillRect=(...args)=>{include(...args);fill(...args);};
  return {
    reset(){left=width;top=height;right=0;bottom=0;},
    rect(){
      if(right<=left||bottom<=top)return null;
      // Keep the transparent border needed by both linear filtering and antialias coverage.
      const x=Math.max(0,Math.floor(left)-2),y=Math.max(0,Math.floor(top)-2);
      const w=Math.min(width,Math.ceil(right)+2)-x,h=Math.min(height,Math.ceil(bottom)+2)-y;
      return w>0&&h>0?{x,y,w,h}:null;
    }
  };
}

export function rigQuad(rect,width,height,left,top,unit,face){
  const {x,y,w,h}=rect??{x:0,y:0,w:width,h:height};
  const x0=left+x*unit*face,x1=x0+w*unit*face;
  const y0=top+y*unit,y1=y0+h*unit;
  return [x0,y0,x1,y0,x0,y1,x1,y1];
}
