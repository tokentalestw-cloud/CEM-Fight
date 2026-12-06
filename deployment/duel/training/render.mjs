import {profiles} from './moves.mjs';
import {hitbox,hurtbox,pushbox} from './engine.mjs';

function sprite(url) {
  const image=new Image();image.src="/duel/art/"+url;return image;
}

export class AnimationController {
  constructor(id) {
    this.idle=sprite(id+"_idle.png");this.attack=sprite(id+"_action.png");
    this.walk=Array.from({length:4},(_,i)=>sprite("train-"+id+"-walk"+i+".webp"));
    this.hurt=sprite("train-"+id+"-hurt.webp");this.upper=sprite("train-"+id+"-upper.webp");
    this.cross=sprite("train-"+id+"-cross.webp");
    this.guard=sprite("train-"+id+"-guard.webp");this.down=sprite("train-"+id+"-down.webp");
    this.heights=new Map([[this.hurt,142],[this.upper,157],[this.cross,146],
      [this.guard,id==="xiang"?179:156],[this.down,47],[this.attack,id==="xiang"?116:122]]);
    this.anchors=new Map([[this.idle,id==="xiang"?143/358:144/279],
      [this.attack,id==="xiang"?253/785:262/587],[this.cross,id==="xiang"?.36:.5]]);
  }
  frame(f) {
    let image=this.idle;
    if(f.state==="Run"||f.state==="Walk"||["Dash","Dodge"].includes(f.state)) image=this.walk[Math.floor(f.walkPhase)%4];
    if(["HitStun","Knockback","Airborne","GuardBreak"].includes(f.state)) image=this.hurt;
    if(["Guard","GuardHit","Land","JumpStart"].includes(f.state)) image=this.guard;
    if(["Knockdown","Dead"].includes(f.state)) image=this.down;
    if(f.state==="GetUp") image=f.age<8?this.down:this.guard;
    if(f.state==="Victory") image=this.upper;
    if(f.move&&f.age>=Math.max(0,f.move.start-2)) {
      image=["Attack3","skill2","AirAttack","awaken"].includes(f.moveKey)?this.upper:f.moveKey==="Attack2"||f.moveKey==="HeavyAttack"?this.cross:this.attack;
    }
    return image.complete&&image.naturalWidth ? image : f.move?this.attack:this.idle;
  }
}

export class EffectManager {
  constructor(){this.items=[];this.shake=0;}
  add(events){
    for(const event of events) {
      if(this.items.length>=24) this.items.shift();
      this.items.push({...event,life:event.amount?.55:.24,max:event.amount?.55:.24});
      if(event.kind==="hit") this.shake=Math.max(this.shake,event.power*.85);
    }
  }
  draw(ctx,delta){
    for(const e of this.items) {
      e.life-=delta;if(e.life<=0) continue;
      const progress=1-e.life/e.max;
      const y=e.y-(e.z??0);
      ctx.globalAlpha=1-progress;ctx.strokeStyle=e.color;ctx.fillStyle=e.color;
      ctx.lineWidth=e.kind==="dust"?2:4;
      if(e.amount) {
        for(let i=0;i<9;i++){
          const angle=i*2.4;
          const length=(22+progress*78)*(1+(i%3)*.2);
          ctx.beginPath();
          ctx.moveTo(e.x+Math.cos(angle)*length*.5,y+Math.sin(angle)*length*.5);
          ctx.lineTo(e.x+Math.cos(angle)*length,y+Math.sin(angle)*length);
          ctx.stroke();
        }
        ctx.font="bold 25px system-ui";ctx.fillText(e.amount,e.x+22,y-39-progress*32);
      } else {
        ctx.beginPath();
        ctx.ellipse(e.kind==="swing"?e.x+60*e.face:e.x,y-(e.kind==="swing"?87:0),
          16+progress*44,e.kind==="dust"?6+progress*8:28+progress*22,0,-1.3,4.5);
        ctx.stroke();
      }
    }
    ctx.globalAlpha=1;
    this.items=this.items.filter(e=>e.life>0);
    this.shake=Math.max(0,this.shake-delta*42);
  }
}

export class AudioManager {
  unlock(){
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return;
    this.context??=new Audio();
    this.context.resume().catch(()=>{});
  }
  play(events){
    if(this.context?.state!=="running")return;
    for(const e of events) {
      const tone=this.context.createOscillator(),gain=this.context.createGain(),now=this.context.currentTime;
      tone.type=e.kind==="hit"?"triangle":"sine";
      tone.frequency.setValueAtTime(e.kind==="block"?310:e.kind==="swing"?212:90+e.power*12,now);
      tone.frequency.exponentialRampToValueAtTime(e.kind==="block"?160:48,now+.12);
      gain.gain.setValueAtTime(e.kind==="swing"?.05:.14,now);
      gain.gain.exponentialRampToValueAtTime(.001,now+.15);
      tone.connect(gain).connect(this.context.destination);tone.start(now);tone.stop(now+.16);
    }
  }
}

const bar=(ctx,x,y,value,color,width)=>{
  ctx.fillStyle="#141d2c";ctx.fillRect(x,y,width,10);
  ctx.fillStyle=color;ctx.fillRect(x,y,width*value/100,10);
};
function debugBox(ctx,box,color){
  if(!box)return;
  ctx.strokeStyle=color;ctx.lineWidth=1.5;
  for(const y of [box[2],box[3]])ctx.strokeRect(box[0],y-box[5],box[1]-box[0],box[5]-box[4]);
}

export class CameraController {
  constructor(canvas){
    this.ctx=canvas.getContext("2d");this.back=sprite("rift-lab.webp");
    this.animations={fu:new AnimationController("fu"),xiang:new AnimationController("xiang")};
  }
  draw(game,previous,alpha,delta,debug,effects){
    const ctx=this.ctx;
    const [a,b]=game.players;
    ctx.fillStyle="#132637";ctx.fillRect(0,0,960,500);
    ctx.save();
    ctx.translate(Math.cos(game.tick*1.6)*effects.shake,Math.sin(game.tick)*effects.shake*.42);
    if(this.back.complete&&this.back.naturalWidth)ctx.drawImage(this.back,-8,-6,976,512);
    ctx.fillStyle="#09152152";ctx.fillRect(0,0,960,500);
    for(const f of [...game.players].sort((x,y)=>x.y-y.y)){
      const old=previous[f===a?0:1]??f;
      const x=old.x+(f.x-old.x)*alpha,y=old.y+(f.y-old.y)*alpha,z=old.z+(f.z-old.z)*alpha;
      const anim=this.animations[f.id];
      const image=anim.frame(f);
      ctx.fillStyle="#020509a8";ctx.beginPath();ctx.ellipse(x,y,34,8,0,0,Math.PI*2);ctx.fill();
      if(image.complete&&image.naturalWidth){
        const original=anim.idle.naturalHeight||840;
        const height=anim.heights.get(image)??(anim.walk.includes(image)?150:image.naturalHeight/original*166);
        const width=image.naturalWidth/image.naturalHeight*height;
        const origin=-width*(anim.anchors.get(image)??.5);
        ctx.save();ctx.translate(x,y-z);ctx.scale(f.face,1);
        if(f.state==="Dash"||f.move?.drive>450){
          ctx.globalAlpha=.2;ctx.drawImage(image,origin-18,-height,width,height);ctx.globalAlpha=1;
        }
        if(f.freeze&&disabledVisual(f.state))ctx.filter="brightness(1.45)";
        ctx.drawImage(image,origin,-height,width,height);
        ctx.restore();
      }
      if(["Guard","GuardHit"].includes(f.state)){ctx.strokeStyle="#72d6f1";ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(x+f.face*13,y-z-63,36,61,0,-1.2,1.2);ctx.stroke();}
      if(debug){
        debugBox(ctx,hurtbox(f),"#6de8ff");debugBox(ctx,pushbox(f),"#a4ff95");debugBox(ctx,hitbox(f),"#ff9967");
        ctx.font="13px monospace";ctx.fillStyle="#fff";
        ctx.fillText(`${f.state} ${Math.round(f.x)} / ${Math.round(f.y)} / Z ${Math.round(f.z)}`,x-62,y-z-175);
      }
    }
    effects.draw(ctx,delta); ctx.restore();
    for(const [index,f] of game.players.entries()){
      const x=index?665:35;
      ctx.fillStyle="#eaf3ff";ctx.font="bold 20px system-ui";
      ctx.fillText(index===1&&game.opponent==="dummy"?"靜止木樁":profiles[f.id].name,x,27);
      bar(ctx,x,38,f.hp,profiles[f.id].color,260);bar(ctx,x,53,f.energy,"#68c4ff",220);
      bar(ctx,x,68,f.guard,"#a6f68a",152);
      if(debug){ctx.font="14px monospace";ctx.fillText(`${Math.round(1/Math.max(delta,.001))} FPS · ${game.tick} ticks`,x,95);}
    }
    if(a.combo>1){ctx.fillStyle="#fdcb90";ctx.font="bold 28px system-ui";ctx.fillText(`${a.combo} 連擊`,36,140);}
    if(a.state==="Victory"||a.state==="Dead"){
      ctx.font="bold 35px system-ui";ctx.fillStyle="#f6d2a8";ctx.textAlign="center";
      ctx.fillText(a.state==="Victory"?"勝利":"敗北",480,155);ctx.textAlign="start";
    }
  }
}
const disabledVisual=state=>["HitStun","Knockback","Knockdown","GuardBreak"].includes(state);
