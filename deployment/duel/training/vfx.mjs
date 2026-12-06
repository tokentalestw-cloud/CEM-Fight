import {combat} from "./tuning.mjs";
const styles={
  fu:["#ffd07a","#fb651a","flare"],sheng:["#e8d9a3","#939f4d","shield"],
  xiang:["#d6faff","#4abef8","blade"],qi:["#f1b9ff","#9f59f4","shard"],
  xuan:["#ddffac","#54db83","leaf"],chi:["#fff0b3","#e5a852","metal"],
  min:["#cafaff","#36d4dc","echo"],wei:["#fffccc","#f5cd35","bolt"],
  yun:["#ffe0fa","#f174ad","molecule"]
};
const make=(paint,size=128)=>{
  const c=document.createElement("canvas");c.width=c.height=size;
  const ctx=c.getContext("2d");ctx.translate(size/2,size/2);
  paint(ctx);return c;
};
function light(ctx,r,inner,outer){
  const g=ctx.createRadialGradient(0,0,0,0,0,r);
  g.addColorStop(0,inner);g.addColorStop(.24,outer+"c8");g.addColorStop(.65,outer+"45");g.addColorStop(1,outer+"00");
  ctx.fillStyle=g;ctx.fillRect(-r,-r,r*2,r*2);
}
function ribbon(ctx,hot,cold,form){
  ctx.lineCap="round";ctx.lineJoin="round";
  const fill=ctx.createLinearGradient(-58,30,52,-35);
  fill.addColorStop(0,cold+"00");fill.addColorStop(.45,cold+"bf");fill.addColorStop(.82,hot);fill.addColorStop(1,cold+"20");
  ctx.fillStyle=fill;ctx.strokeStyle=hot;
  if(form==="bolt"){
    const route=[[-57,28],[-22,-8],[-28,15],[7,-20],[2,3],[53,-35]];
    ctx.beginPath();route.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.shadowColor=cold;ctx.shadowBlur=13;ctx.lineWidth=7;ctx.stroke();
    ctx.shadowBlur=0;ctx.strokeStyle="#fffad3";ctx.lineWidth=2;ctx.stroke();
  }else if(form==="shard"||form==="metal"){
    for(let i=0;i<5;i++){
      const x=-48+i*22,y=26-i*11;
      ctx.beginPath();ctx.moveTo(x-7,y+7);ctx.lineTo(x+8,y-19);ctx.lineTo(x+15,y-5);ctx.lineTo(x+3,y+13);ctx.closePath();ctx.fill();
    }
  }else if(form==="echo"||form==="molecule"){
    for(let i=0;i<5;i++){
      const x=-47+i*23,y=25-i*11;
      const g=ctx.createRadialGradient(x,y,0,x,y,15);
      g.addColorStop(0,hot);g.addColorStop(.3,cold+"e0");g.addColorStop(1,cold+"00");
      ctx.fillStyle=g;ctx.fillRect(x-15,y-15,30,30);
    }
  }else{
    const rise=form==="blade"?-52:form==="leaf"?-38:-33;
    ctx.beginPath();ctx.moveTo(-60,39);
    ctx.bezierCurveTo(-19,38,31,rise*.4,59,rise);
    ctx.bezierCurveTo(23,32,-21,57,-60,39);ctx.closePath();ctx.fill();
    if(form==="leaf")for(let i=0;i<5;i++){
      ctx.beginPath();ctx.ellipse(-32+i*17,23-i*11,10,4,-.8,0,Math.PI*2);ctx.fill();
    }
  }
}
const sheets=new Map();
function sheet(id){
  if(!sheets.has(id)){
    const [hot,cold,form]=styles[id]??styles.xiang;
    sheets.set(id,{ribbon:make(ctx=>ribbon(ctx,hot,cold,form)),flash:make(ctx=>light(ctx,62,hot,cold)),
      fleck:make(ctx=>ribbon(ctx,hot,cold,form==="blade"?"metal":form)),cold});
  }
  return sheets.get(id);
}
const normal=id=>Object.hasOwn(styles,id)?id:"xiang";
export const feedbackWeight=power=>power>=9?3:power>=6?2:1;

export class EffectManager {
  constructor(){
    this.items=Array.from({length:48},()=>({life:0}));
    this.cursor=0;this.shake=0;this.focal=null;this.quality=2;
  }
  add(events){
    for(const event of events){
      if(!Number.isFinite(event.x)||!Number.isFinite(event.y))continue;
      const id=normal(event.id??event.source),weight=feedbackWeight(event.power??0);
      const life=event.amount?.52:event.kind==="slash"?.25:.22;
      Object.assign(this.items[this.cursor],{amount:0,z:0,face:1,name:null,move:null},event,{id,weight,life,max:life});
      this.cursor=(this.cursor+1)%this.items.length;
      if(event.kind==="hit"||event.kind==="block"){
        this.shake=Math.max(this.shake,weight*2.3*combat.shakeScale*(event.kind==="block"?.5:1));
        if(event.move==="awaken"&&event.sourceSlot===0&&weight===3)this.focal={x:event.x,life:.21};
      }
    }
  }
  drawFloor(ctx){
    if(this.quality<=1)return;
    ctx.save();ctx.globalCompositeOperation="screen";
    for(const e of this.items){
      if(e.life<=0||!e.amount||e.weight<2)continue;
      ctx.globalAlpha=Math.min(.34,e.life*.92);
      ctx.drawImage(sheet(e.id).flash,e.x-118,e.y-30,236,60);
    }
    ctx.restore();
  }
  projectile(ctx,p){
    const art=sheet(p.owner.id);
    ctx.save();ctx.globalCompositeOperation="lighter";ctx.translate(p.x,p.y-p.z);
    ctx.scale(Math.sign(p.vx)||1,1);ctx.globalAlpha=.84;
    ctx.drawImage(art.ribbon,-p.radius,-p.radius,p.radius*2,p.radius*2);
    ctx.restore();
  }
  draw(ctx,delta){
    this.quality??=2;
    if(this.focal)this.focal.life=Math.max(0,this.focal.life-delta);
    for(const e of this.items){
      e.life-=delta;if(e.life<=0)continue;
      const age=1-e.life/e.max,fade=1-age,y=e.y-e.z;
      const art=sheet(e.id),strength=e.weight,face=e.face??1;
      ctx.save();
      if(e.kind==="swing"){
        ctx.globalCompositeOperation="screen";ctx.globalAlpha=fade*.35;
        ctx.drawImage(art.flash,e.x-31,y-31,62,62);
      }else if(e.kind==="slash"){
        ctx.translate(e.x,y);ctx.scale(face,1);
        const width=100+strength*24+age*27;
        ctx.globalCompositeOperation="lighter";ctx.globalAlpha=fade*.83;
        ctx.drawImage(art.ribbon,-width*.46,-width*.52,width,width);
      }else if(e.amount){
        const size=38+strength*23+age*49;
        ctx.globalCompositeOperation="screen";ctx.globalAlpha=fade*(e.kind==="block"?.56:.89);
        ctx.drawImage(art.flash,e.x-size/2,y-size/2,size,size);
        if(this.quality>1){
          for(let i=0;i<(strength+1);i++){
            const dx=(i%2?1:-1)*(16+i*9)*(age+.35),dy=-i*8-35*age+i*32*age*age;
            ctx.drawImage(art.fleck,e.x+dx-11,y+dy-11,24,24);
          }
        }
        ctx.globalCompositeOperation="source-over";ctx.globalAlpha=fade;
        ctx.fillStyle=e.kind==="block"?"#a9e9fc":"#fff4dc";
        ctx.strokeStyle="#0b101c";ctx.lineWidth=3;
        ctx.font=`800 ${18+4*strength}px system-ui`;
        const label=String(e.amount),dy=y-29-age*30;
        ctx.strokeText(label,e.x+13,dy);ctx.fillText(label,e.x+13,dy);
        if(e.name){ctx.font="bold 13px system-ui";ctx.fillText(e.name,e.x-18,dy-23);}
      }else{
        ctx.globalAlpha=fade*.39;
        const w=50+age*80;
        ctx.drawImage(art.flash,e.x-w/2,y-13,w,26);
      }
      ctx.restore();
    }
    this.shake=Math.max(0,this.shake-delta*42);
  }
}
