import {sceneColor} from "./scene-art.mjs";
// Visual-only light sampling: at most eight recent effects, no gameplay mutation.
export function sampleActorLight(waves,x,y,z=0) {
  let best=null, strength=0;
  for(let i=waves.length-1;i>=Math.max(0,waves.length-8);i--){
    const w=waves[i];
    if(!w || !/^#[a-f0-9]{6}$/i.test(w.color) || ![w.x,w.y,w.r1,w.age,w.life].every(Number.isFinite) || w.life<=0 || w.r1<=0 || w.age<0 || w.age>=w.life)continue;
    const radius=Math.max(36,Math.min(150,w.r1*1.6));
    const distance=Math.hypot(x-w.x,(y-w.y)*1.8,(z-(w.z??0))*.8);
    const amount=Math.max(0,1-distance/radius)*Math.max(0,1-w.age/w.life);
    if(amount>strength){strength=amount;best=w.color;}
  }
  return best ? {rgb:[1,3,5].map(i=>parseInt(best.slice(i,i+2),16)/255),strength:Math.min(.18,strength*.18)} : null;
}

const glow=(ctx,x,y,rx,ry,color)=>{
  ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
  const fill=ctx.createRadialGradient(0,0,0,0,0,1);
  fill.addColorStop(0,color);fill.addColorStop(1,"transparent");
  ctx.fillStyle=fill;ctx.fillRect(-1,-1,2,2);ctx.restore();
};

export class StageLight {
  constructor(){
    this.crate=document.createElement("canvas");this.crate.width=56;this.crate.height=53;
    const ctx=this.crate.getContext("2d");
    const paint=(color,points)=>{
      ctx.fillStyle=color;ctx.beginPath();
      points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();
    };
    paint("#0b1520",[[5,15],[15,4],[44,4],[51,13],[51,45],[42,51],[8,49]]);
    paint("#284557",[[5,15],[16,6],[45,6],[48,13],[39,17],[10,17]]);
    paint("#385463",[[10,20],[39,20],[42,44],[14,46]]);
    paint("#182b3b",[[43,18],[49,14],[49,44],[43,47]]);
    paint("#7ac6d5",[[17,24],[35,24],[34,27],[18,27]]);
    paint("#a98950",[[10,35],[14,35],[17,44],[13,44]]);
    this.skillStamps = new Map();
    this.shadow=document.createElement("canvas");
    this.shadow.width=128;this.shadow.height=40;
    glow(this.shadow.getContext("2d"),64,20,63,19,"#02060cda");
  }
  prop(ctx,prop,materials=null){
    if(materials) this.paintedContact(ctx,prop.x,prop.y,0,.65,materials,false);
    else this.contact(ctx,prop.x,prop.y,0);
    ctx.save();if(prop.hp<28)ctx.filter="saturate(.7) brightness(.8)";
    ctx.drawImage(this.crate,prop.x-26,prop.y-47,52,49);ctx.restore();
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
  prepareMaterials(materials) {
    if (this.materials === materials) return;
    this.materials = materials;
    for (const [key, color] of [["castShadow",materials.shade+"b8"],["bounce",materials.light+"a6"]]) {
      const stamp = this[key] ??= document.createElement("canvas");
      stamp.width = 96;
      stamp.height = 32;
      glow(stamp.getContext("2d"),48,16,47,15,color);
    }
  }
  paintedContact(ctx,x,y,height,scale,materials,local) {
    this.prepareMaterials(materials);
    const rise = Math.min(1, Math.max(0,Number.isFinite(height)?height:0)/145);
    const foot = Math.max(.46, Number.isFinite(scale)?scale:1);
    const span = (88+42*rise)*foot;
    ctx.save();
    ctx.globalAlpha = .77-.46*rise;
    const shadowShift = -materials.key*(span*.14 + 15*rise);
    ctx.drawImage(this.castShadow,x-span*.5+shadowShift,y-10*foot+7*rise,span,28*foot);
    ctx.globalAlpha = .61*(1-rise);
    ctx.drawImage(this.shadow,x-30*foot,y-7*foot,60*foot,14*foot);
    ctx.globalAlpha = (local ? .32 : .22)*(1-rise);
    ctx.drawImage(this.bounce,x-25*foot+materials.key*12*foot,y+3,50*foot,12*foot);
    ctx.restore();
  }
  // Separate contact AO and reflected light. Cached stamps; never cover attack telegraphs.
  skillGrounding(ctx,game,effects,materials){
    if(!materials)return;
    this.prepareMaterials(materials);
    const actors=game.players.filter(f=>f.hp>0&&f.moveKey&&["skill1","skill2","awaken"].includes(f.moveKey));
    const objects=[...game.props.filter(p=>p.hp>0&&p.decoy),...game.projectiles.filter(p=>!(p.delay>0))].slice(0,16);
    ctx.save();
    for(const p of objects){
      if(![p.x,p.y].every(Number.isFinite))continue;
      const altitude=Math.max(0,p.z??0),fade=Math.max(0,1-altitude/240);
      const radius=p.decoy?68:Math.max(20,Math.min(90,(p.radius??16)*2.8));
      ctx.globalAlpha=.45*fade;
      ctx.drawImage(this.shadow,p.x-radius*.5,p.y-radius*.09,radius,radius*.22);
      if(effects.quality>1){
        ctx.globalAlpha=.18*fade;
        ctx.drawImage(this.bounce,p.x-radius*.6,p.y-radius*.12,radius*1.2,radius*.27);
      }
    }
    for(const f of actors.slice(0,6)){
      const t=f.age/Math.max(1,f.move?.activeEnd??1);
      if(t>1)continue;
      const base=sceneColor(f.move?.color??materials.light,materials,.65);
      const width=f.moveKey==="awaken"?126:76;
      ctx.globalAlpha=(f.moveKey==="awaken"?.32:.19)*(1-Math.min(1,(f.z??0)/180));
      ctx.drawImage(this.skillStamp(base),f.x-width/2,f.y-width*.12,width,width*.24);
    }
    ctx.restore();
  }
  skillLight(ctx, effects) {
    if(effects.quality<=1 || effects.reducedMotion || !effects.stageMaterials) return;
    this.prepareMaterials(effects.stageMaterials);
    const waves=effects.pools.shockwaves.active;
    if(!waves.length)return;
    ctx.save();
    ctx.globalCompositeOperation="screen";
    let count=0;
    for(let i=waves.length-1;i>=Math.max(0,waves.length-8) && count<2;i--){
      const wave=waves[i];
      if(!wave || ![wave.x,wave.y,wave.r1,wave.age,wave.life].every(Number.isFinite) || wave.life<=0 || wave.r1<=0 || wave.age<0 || wave.age>=wave.life)continue;
      const reach = wave.ground ? 1 : Math.max(0, 1-(wave.z ?? 0)/72)*.55;
      if (!reach) continue;
      const fade = Math.max(0,1-wave.age/wave.life);
      const stamp = this.skillStamp(wave.color);
      const w = Math.min(168,wave.r1*1.6);
      ctx.globalAlpha = fade*.25*reach;
      ctx.drawImage(stamp,wave.x-w*.5,wave.y-w*.13,w,w*.26);
      count++;
    }
    ctx.restore();
  }
  skillStamp(color) {
    if (!/^#[a-f0-9]{6}$/i.test(color)) return this.bounce;
    let stamp = this.skillStamps.get(color);
    if (!stamp) {
      // Bounded to 96 KiB. Retain recent colors across stage changes.
      if (this.skillStamps.size === 16) {
        const oldest = this.skillStamps.keys().next().value;
        stamp = this.skillStamps.get(oldest);
        this.skillStamps.delete(oldest);
        stamp.getContext("2d").clearRect(0,0,64,24);
      } else {
        stamp = document.createElement("canvas");
        stamp.width = 64;
        stamp.height = 24;
      }
      glow(stamp.getContext("2d"),32,12,31,11,color+"a8");
      this.skillStamps.set(color,stamp);
    }
    return stamp;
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
