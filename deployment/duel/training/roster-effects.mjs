import {ObjectPool} from "./pool.mjs";

// Three independently staged effects per researcher, keyed by authoritative move IDs.
const skills={
  sheng:[["ram",.36,84],["bulwark",.46,97],["fortress",.67,136]],
  chi:[["shards",.36,89],["attract",.47,113],["gauntlet",.65,131]],
  min:[["echo",.40,92],["rewind",.48,110],["archive",.64,133]],
  wei:[["dash",.31,100],["spear",.41,109],["storm",.57,141]],
  yun:[["orb",.41,90],["field",.48,109],["vortex",.67,137]]
};
const colors={
  sheng:["#253f30","#75975b","#f7d98d"],chi:["#59341a","#c28e42","#ffdf95"],
  min:["#123b52","#3a9eaa","#b8f3ef"],wei:["#514018","#e6b643","#fff2b3"],
  yun:["#52243d","#bf6090","#ffcee8"]
};
const index={skill1:0,skill2:1,awaken:2};
const phases={"skill-prep":"prepare",slash:"release",support:"release",hit:"contact",block:"guard","skill-dissolve":"recover"};

function path(ctx,points,fill){
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
  if(fill){ctx.closePath();ctx.fill();}else ctx.stroke();
}
function blade(ctx,angle,distance,length,edge,metal){
  ctx.save();ctx.rotate(angle);ctx.translate(distance,0);
  ctx.fillStyle=metal;path(ctx,[[-length*.42,-5],[length*.3,-6],[length*.64,0],[length*.3,6],[-length*.42,5]],true);
  ctx.fillStyle=edge;path(ctx,[[-length*.42,-5],[length*.3,-6],[length*.64,0],[-length*.42,0]],true);
  ctx.fillRect(-length*.43,-7,3,14);ctx.restore();
}
function shield(ctx,scale,main,edge){
  ctx.save();ctx.scale(scale,scale);
  ctx.fillStyle="#1c2f2a";path(ctx,[[-31,-31],[23,-31],[34,-18],[28,25],[0,43],[-28,25]],true);
  ctx.fillStyle=main;path(ctx,[[-24,-25],[21,-25],[27,-14],[22,20],[0,35],[-22,20]],true);
  ctx.fillStyle=edge;path(ctx,[[-20,-24],[-2,-25],[-8,26],[-17,20]],true);
  ctx.strokeStyle=edge;ctx.lineWidth=1.3;
  path(ctx,[[0,-14],[11,-5],[8,12],[0,20],[-8,12],[-11,-5],[0,-14]]);
  ctx.restore();
}
function frame(ctx,x,y,w,h,edge,main,offset){
  ctx.save();ctx.translate(x,y);
  ctx.fillStyle="#102c40";ctx.strokeStyle=edge;ctx.lineWidth=1.2;
  const panel=[[-w/2,-h/2],[w/2-6,-h/2],[w/2,-h/2+6],[w/2,h/2],[-w/2+6,h/2],[-w/2,h/2-6],[-w/2,-h/2]];
  path(ctx,panel,true);path(ctx,panel);
  ctx.translate(offset,0);
  ctx.fillStyle=main;path(ctx,[[-11,14],[-6,-3],[-4,-9],[-7,-16],[1,-19],[7,-14],[6,-8],[13,6],[9,15],[0,7],[-3,18]],true);
  ctx.fillStyle=edge;ctx.fillRect(-9,-3,15,1);ctx.fillRect(-13,8,21,1);
  ctx.restore();
}
function bolt(ctx,x,y,length,rise,edge,main){
  const points=[[x-length*.5,y+rise],[x-length*.21,y+rise*.6],[x-length*.15,y+9],[x+length*.13,y+rise*.24],[x+length*.08,y-4],[x+length*.5,y-rise*.37]];
  ctx.strokeStyle=main;ctx.lineWidth=6;path(ctx,points);
  ctx.strokeStyle=edge;ctx.lineWidth=1.6;path(ctx,points);
}
function molecule(ctx,x,y,r,edge,main){
  ctx.save();ctx.translate(x,y);
  const points=[[-r*.76,-r*.39],[r*.65,-r*.55],[r*.37,r*.67]];
  ctx.strokeStyle=main;ctx.lineWidth=3;path(ctx,[...points,points[0]]);
  for(const [px,py] of points){
    ctx.fillStyle=main;ctx.beginPath();ctx.arc(px,py,r*.22,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=edge;ctx.beginPath();ctx.arc(px-r*.05,py-r*.08,r*.105,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}
function ground(ctx,y,r,color,edge){
  ctx.strokeStyle=color;ctx.lineWidth=5;ctx.beginPath();ctx.ellipse(0,y,r,r*.22,0,.12,Math.PI-.12);ctx.stroke();
  ctx.strokeStyle=edge;ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(0,y,r,r*.22,0,.12,Math.PI-.12);ctx.stroke();
}

function signature(ctx,type,t,r,count,main,edge){
  if(type==="ram"||type==="bulwark"||type==="fortress"){
    if(type==="fortress"){
      ground(ctx,35,r,main,edge);
      for(let i=-1;i<=1;i++){ctx.save();ctx.translate(i*r*.36,-19+Math.abs(i)*9);shield(ctx,(i?.72:1.08),main,edge);ctx.restore();}
    }else{
      const separation=type==="ram"?r*.32:36;
      for(let i=count>3?2:1;i>=0;i--){
        ctx.save();ctx.globalAlpha*=1-i*.22;ctx.translate(type==="ram"?-i*separation:(i%2?separation:-separation)*i*.65,i*4);
        shield(ctx,(type==="ram"?.82:1)-i*.09,main,edge);ctx.restore();
      }
    }
  }else if(type==="shards"||type==="attract"){
    if(type==="attract")ground(ctx,21,r*.85,main,edge);
    for(let i=0;i<count;i++){
      const angle=type==="attract"?Math.PI*2*i/count+t*.9:(i-count/2)*.20;
      blade(ctx,angle,type==="attract"?r*(1-t*.65):r*(.22+i/count*.66),27+i%3*7,edge,main);
    }
  }else if(type==="gauntlet"){
    ground(ctx,25,r*.76,main,edge);
    ctx.translate(8,-r*.22*(1-t));ctx.fillStyle=main;
    path(ctx,[[-31,-12],[-20,-18],[28,-15],[34,19],[15,31],[-22,25]],true);
    for(let i=0;i<4;i++){
      ctx.fillStyle=edge;
      path(ctx,[[-26+i*15,-11],[-29+i*15,-36+Math.abs(i-1)*5],[-18+i*15,-40+Math.abs(i-1)*5],[-14+i*15,-10]],true);
    }
    ctx.fillStyle=main;path(ctx,[[-31,-10],[-45,-30],[-53,-24],[-45,1],[-27,13]],true);
  }else if(type==="echo"||type==="rewind"||type==="archive"){
    const panels=type==="echo"?Math.min(3,count):count;
    for(let i=0;i<panels;i++){
      const x=type==="rewind"?-(i+.5)*r*.9/panels:(i-panels/2+.5)*r*1.3/panels;
      const y=type==="archive"?Math.cos(i*1.8+t)*15:Math.sin(i*1.7+t)*7;
      frame(ctx,x,y,type==="archive"?31:38,type==="archive"?47:53,edge,main,Math.sin(t*3+i)*3);
    }
  }else if(type==="dash"||type==="spear"||type==="storm"){
    if(type==="storm"){
      ground(ctx,30,r*.85,main,edge);
      for(let i=0;i<count;i++)bolt(ctx,(i-count/2+.5)*r/count*1.6,-15,24,-62-i%2*20,edge,main);
    }else{
      for(let i=0;i<Math.min(3,count);i++)bolt(ctx,i*9-12,(i-1)*14,r*(type==="dash"?1.65:1.24),i%2?12:20,edge,main);
      if(type==="spear")blade(ctx,0,r*.55,r*.43,edge,main);
    }
  }else{
    if(type!=="orb")ground(ctx,25,r*.88,main,edge);
    const cells=type==="orb"?Math.min(3,count):count;
    for(let i=0;i<cells;i++){
      const angle=i*Math.PI*2/cells+(type==="vortex"?-t*3:t*.7);
      const distance=type==="vortex"?r*(1-t*.65):r*.56;
      molecule(ctx,Math.cos(angle)*distance,Math.sin(angle)*distance*.55,14+i%3*3,edge,main);
    }
  }
}

export class RosterEffects {
  constructor(){
    this.effects=new ObjectPool(()=>({}),item=>{item.age=0;},12,24);
  }

  add(event,quality){
    const id=event.id??event.source, skill=skills[id]?.[index[event.move]], phase=phases[event.kind];
    if(!skill||!phase)return false;
    if(event.kind==="support")return true;
    const pool=this.effects;
    while(quality<=1 && pool.count>=10)pool.releaseAt(0);
    const [type,life,radius]=skill;
    const groundSkill=["fortress","storm","field","vortex"].includes(type);
    Object.assign(pool.acquire(),{
      type,phase,radius,colors:colors[id],face:event.face??1,x:event.x,y:event.y,
      z:phase==="contact"||phase==="guard"?(event.z??0):groundSkill?28:(event.z??0),
      groundSkill,ultimate:event.move==="awaken",life:phase==="prepare"?Math.min(.35,life):phase==="recover"?.28:life
    });
    return true;
  }

  step(dt){
    this.effects.stepAll(dt,(effect,elapsed)=>(effect.age+=elapsed)<effect.life);
  }

  draw(ctx,quality,reduced){
    const effects=this.effects.active;
    const limit=quality<=1?Math.min(10,effects.length):effects.length;
    for(let i=0;i<limit;i++){
      const fx=effects[i];
      const age=fx.age/fx.life, motion=reduced?.55:age;
      const [shadow,main,edge]=fx.colors;
      const contact=fx.phase==="contact"||fx.phase==="guard";
      const gather=fx.phase==="prepare";
      const off=fx.groundSkill||contact||reduced?0:motion*fx.radius*.21;
      const size=contact?.62:gather?.58+(1-motion)*.1:fx.phase==="recover"?.72:fx.ultimate?1.28:1.08;
      const fade=gather?Math.sin(age*Math.PI)*.66:Math.min(1,(age+.13)*6)*(1-age);
      ctx.save();ctx.translate(fx.x+off*fx.face,fx.y-fx.z);ctx.scale(size*fx.face,size);
      ctx.globalAlpha=fade*(reduced?.62:.93);
      if(quality>1){
        const halo=ctx.createRadialGradient(0,0,0,0,0,fx.radius);
        halo.addColorStop(0,main+"55");halo.addColorStop(1,shadow+"00");
        ctx.fillStyle=halo;ctx.fillRect(-fx.radius,-fx.radius,fx.radius*2,fx.radius*2);
      }
      if(contact && !reduced){
        ctx.strokeStyle=edge;ctx.lineWidth=1.4;
        const range=10+motion*25;
        for(let i=0;i<(quality>1?6:3);i++){
          const angle=(i-2.5)*.52, dx=Math.cos(angle),dy=Math.sin(angle);
          path(ctx,[[dx*range,dy*range],[dx*(range+14),dy*(range+14)]]);
        }
      }
      if(fx.phase==="guard"){
        ctx.strokeStyle=edge;ctx.lineWidth=2;
        path(ctx,[[-20,13],[-5,4],[-14,-4],[14,-17]]);
        path(ctx,[[-7,19],[6,7],[22,1]]);
      }
      else signature(ctx,fx.type,motion,fx.radius,reduced?2:quality<=1?3:5,main,edge);
      ctx.restore();
    }
  }
}
