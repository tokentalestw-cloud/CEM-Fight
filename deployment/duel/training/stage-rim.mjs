// A small screen-directional alpha mask. Rebuilt from the current drawn outfit,
// so an accessory or a turned fighter never reuses another silhouette.
export class StageRim {
  constructor() {
    this.mask=document.createElement("canvas");
    this.mask.width=96;
    this.mask.height=128;
    this.paint=this.mask.getContext("2d");
  }

  draw(target,{image,srcRect,quad,opacity},light) {
    const source=srcRect ?? {x:0,y:0,w:image.naturalWidth,h:image.naturalHeight};
    if (!source.w || !source.h) return;
    const ctx=this.paint;
    const width=this.mask.width, height=this.mask.height;
    const dx=-light.key * Math.sign(quad[2]-quad[0]) * 1.7;
    ctx.clearRect(0,0,width,height);
    ctx.drawImage(image,source.x,source.y,source.w,source.h,0,0,width,height);
    ctx.globalCompositeOperation="destination-out";
    ctx.drawImage(image,source.x,source.y,source.w,source.h,dx,1.2,width,height);
    ctx.globalCompositeOperation="source-in";
    ctx.fillStyle=light.light;
    ctx.fillRect(0,0,width,height);
    ctx.globalCompositeOperation="source-over";
    target.save();
    target.globalAlpha=(opacity ?? 1)*.27;
    target.setTransform((quad[2]-quad[0])/width,(quad[3]-quad[1])/width,
      (quad[4]-quad[0])/height,(quad[5]-quad[1])/height,quad[0],quad[1]);
    target.drawImage(this.mask,0,0);
    target.restore();
  }
}
