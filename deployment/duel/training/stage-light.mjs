const glow=(ctx,x,y,rx,ry,color)=>{
  ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
  const fill=ctx.createRadialGradient(0,0,0,0,0,1);
  fill.addColorStop(0,color);fill.addColorStop(1,"transparent");
  ctx.fillStyle=fill;ctx.fillRect(-1,-1,2,2);ctx.restore();
};

export class StageLight {
  constructor(){
    this.shadow=document.createElement("canvas");
    this.shadow.width=128;this.shadow.height=40;
    glow(this.shadow.getContext("2d"),64,20,63,19,"#02060cda");
  }
  ambient(ctx,tick,quality){
    ctx.save();
    ctx.fillStyle="#07131e35";ctx.fillRect(0,0,960,500);
    if(quality>1){
      const pulse=.55+.18*Math.sin(tick/44);
      ctx.globalAlpha=pulse;ctx.globalCompositeOperation="screen";
      glow(ctx,480,142,138,107,"#55a9f251");
      glow(ctx,481,356,245,48,"#2f9cdd41");
      ctx.translate(480,142);ctx.rotate(tick/200);
      ctx.scale(1,.55);
      for(let i=0;i<4;i++){
        ctx.rotate(Math.PI/2);
        glow(ctx,95,0,29,8,"#86dfff78");
      }
    }
    ctx.restore();
  }
  contact(ctx,x,y,height,local=false){
    const rise=Math.min(1,height/140);
    const width=69+rise*30;
    ctx.save();ctx.globalAlpha=.73-rise*.43;
    ctx.drawImage(this.shadow,x-width/2,y-13,width,26);
    if(local){
      ctx.globalAlpha=.82-rise*.34;
      const fill=ctx.createLinearGradient(x-31,y,x+31,y);
      fill.addColorStop(0,"#64d4ff00");fill.addColorStop(.5,"#80ddff");fill.addColorStop(1,"#64d4ff00");
      ctx.fillStyle=fill;ctx.fillRect(x-31,y+5,62,2);
    }
    ctx.restore();
  }
}
