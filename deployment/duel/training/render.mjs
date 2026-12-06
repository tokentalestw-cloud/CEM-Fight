import {SpriteBatch} from "./gpu-sprites.mjs";
import {profiles} from './moves.mjs';
import {visuals} from './animation-data.mjs';
import {combat} from './tuning.mjs';
import {hitbox,hurtbox,pushbox,projectileHitbox} from './engine.mjs';

function sprite(url) {
  const image=new Image();image.src="/duel/art/"+url;return image;
}

export class AnimationController {
  constructor(id) {
    this.idle=sprite(id+"_idle.png");this.attack=sprite(id+"_action.png");
    this.authored=visuals[id];
    if(this.authored.placeholder){
      this.walk=[];this.heights=new Map([[this.attack,138]]);this.anchors=new Map();this.skills=[];
      return;
    }
    this.walk=Array.from({length:4},(_,i)=>sprite("train-"+id+"-walk"+i+".webp"));
    this.hurt=sprite("train-"+id+"-hurt.webp");this.upper=sprite("train-"+id+"-upper.webp");
    this.cross=sprite("train-"+id+"-cross.webp");
    this.guard=sprite("train-"+id+"-guard.webp");this.down=sprite("train-"+id+"-down.webp");
    this.heights=new Map([[this.hurt,142],[this.upper,157],[this.cross,146],
      [this.guard,id==="xiang"?179:156],[this.down,47],[this.attack,id==="xiang"?116:122]]);
    this.skills = id==="xiang" ? [1,2,3].map((n,i)=>{
      const wind=sprite("train-xiang-skill"+n+"-wind.webp"), strike=sprite("train-xiang-skill"+n+"-strike.webp");
      this.heights.set(wind,[111,143,157][i]);
      this.heights.set(strike,[126,168,139][i]);
      return {wind,strike};
    }) : [];
    this.anchors=new Map([[this.idle,id==="xiang"?143/358:144/279],
      [this.attack,id==="xiang"?253/785:262/587],[this.cross,id==="xiang"?.36:.5]]);
  }
  frame(f) {
    if(this.authored.placeholder) return f.move&&f.age>=f.move.start&&f.age<f.move.activeEnd?this.attack:this.idle;
    const special=this.skills[["skill1","skill2","awaken"].indexOf(f.moveKey)];
    if(special&&f.move) {
      const image=f.age<f.move.start||f.age>f.move.activeEnd+3?special.wind:special.strike;
      if(image.complete&&image.naturalWidth) return image;
    }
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
  constructor(){this.items=Array.from({length:30},()=>({life:0}));this.cursor=0;this.shake=0;}
  add(events){
    for(const event of events) {
      if(!Number.isFinite(event.x)||!Number.isFinite(event.y))continue;
      const span=event.amount?.55:.24;
      Object.assign(this.items[this.cursor],{amount:0,z:0,tag:null,name:null},event,{life:span,max:span});
      this.cursor=(this.cursor+1)%this.items.length;
      if(event.kind==="hit") this.shake=Math.max(this.shake,event.power*combat.shakeScale);
    }
  }
  draw(ctx,delta){
    for(const e of this.items) {
      e.life-=delta;if(e.life<=0) continue;
      const progress=1-e.life/e.max;
      const y=e.y-(e.z??0);
      ctx.globalAlpha=1-progress;ctx.strokeStyle=e.color;ctx.fillStyle=e.color;
      ctx.lineWidth=e.kind==="dust"?2:4;
      if(e.kind==="debris"){
        for(let i=0;i<7;i++){
          ctx.save();ctx.translate(e.x+(i-3)*progress*28,y-38*Math.sin(progress*Math.PI)+i*3);
          ctx.rotate(progress*(i-3));ctx.fillRect(-4,-3,8,6);ctx.restore();
        }
      } else if(e.amount) {
        if(progress<.32){
          ctx.globalAlpha=(.32-progress)*1.5;ctx.fillStyle=e.kind==="block"?"#93e2ff":"#fff3d8";
          ctx.beginPath();ctx.ellipse(e.x,y,10+progress*44,9+progress*24,0,0,Math.PI*2);ctx.fill();
          ctx.globalAlpha=1-progress;ctx.fillStyle=e.color;
        }
        for(let i=0;i<9;i++){
          const angle=i*2.4;
          const length=(22+progress*78)*(1+(i%3)*.2);
          ctx.beginPath();
          ctx.moveTo(e.x+Math.cos(angle)*length*.5,y+Math.sin(angle)*length*.5);
          const px=e.x+Math.cos(angle)*length,py=y+Math.sin(angle)*length;
          if(e.tag==="crystal"||e.tag==="metal"||e.tag==="magnet"){
            ctx.lineTo(px+3,py);ctx.lineTo(px,py-8);ctx.closePath();ctx.fill();
          }else if(e.tag==="molecule"||e.tag==="memory"){
            ctx.strokeRect(px-3,py-3,6+progress*5,6+progress*5);
          }else {
            if(e.tag==="electric")ctx.lineTo(px-10,py+5);
            ctx.lineTo(px,py);ctx.stroke();
          }
        }
        ctx.font="bold 25px system-ui";ctx.fillText(e.amount,e.x+22,y-39-progress*32);
        if(e.name){ctx.font="bold 15px system-ui";ctx.fillText(e.name,e.x-29,y-62-progress*32);}
        if(e.power>=7){ctx.beginPath();ctx.ellipse(e.x,e.y,17+progress*94,6+progress*20,0,0,Math.PI*2);ctx.stroke();}
      } else {
        if(e.kind==="swing"){
          const grad=ctx.createLinearGradient(e.x,e.y-135,e.x+e.face*95,e.y-48);
          grad.addColorStop(0,"#ffffff00");grad.addColorStop(.55,e.color);grad.addColorStop(1,"#ffffffb0");
          ctx.strokeStyle=grad;ctx.lineWidth=e.power>=7?8:4;
        }
        ctx.beginPath();
        ctx.ellipse(e.kind==="swing"?e.x+60*e.face:e.x,y-(e.kind==="swing"?87:0),
          16+progress*44,e.kind==="dust"?6+progress*8:28+progress*22,0,-1.3,4.5);
        ctx.stroke();
      }
    }
    ctx.globalAlpha=1;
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
  music(active){
    const context=this.context;
    if(!active||context?.state!=="running"){
      this.musicAt=undefined;
      return;
    }
    const now=context.currentTime;
    if(this.musicAt!==undefined&&now<this.musicAt)return;
    const note=[49,49,58.27,55,49,73.42,65.41,55][(this.beat??0)%8];
    this.musicAt=now+.29;
    this.beat=(this.beat??0)+1;
    const voice=context.createOscillator(),gain=context.createGain();
    voice.type=this.beat%4===1?"triangle":"sine";
    voice.frequency.value=note*(this.beat%4===1?1:2);
    gain.gain.setValueAtTime(.001,now);
    gain.gain.exponentialRampToValueAtTime(.035,now+.025);
    gain.gain.exponentialRampToValueAtTime(.001,now+.25);
    voice.connect(gain).connect(context.destination);
    voice.start(now);voice.stop(now+.26);
  }
  play(events){
    if(this.muted||this.context?.state!=="running")return;
    for(const e of events) {
      if(!Number.isFinite(e.x))continue;
      const tone=this.context.createOscillator(),gain=this.context.createGain(),now=this.context.currentTime;
      tone.type=e.kind==="hit"?"triangle":"sine";
      tone.frequency.setValueAtTime(e.kind==="block"?310:e.kind==="swing"?212:90+(e.power??0)*12,now);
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
    this.canvas=canvas;
    this.ctx=canvas.getContext("2d");this.back=sprite("rift-lab.webp");
    this.portraits=Object.fromEntries(Object.keys(profiles).map(id=>[id,sprite(id+"_portrait.png")]));
    this.maps={rift:this.back,corridor:sprite("research-corridor.webp"),reactor:sprite("research-reactor.webp")};
    this.quality=2;this.viewport={width:960,height:500};
    this.damageBars=new Map();
    this.x=480;this.y=297;this.zoom=1;this.characterHeight=.35;
    new ResizeObserver(([entry])=>{this.viewport=entry.contentRect;this.resize();}).observe(canvas);
    this.animations={};
    this.gpuCanvas=document.createElement("canvas");
    this.overlay=document.createElement("canvas");
    this.gpuCanvas.className="world-layer";
    this.overlay.className="world-layer";
    for(const layer of [this.gpuCanvas,this.overlay])layer.setAttribute("aria-hidden","true");
    canvas.after(this.gpuCanvas,this.overlay);
    this.gpu=new SpriteBatch(this.gpuCanvas);
    this.foreground=this.overlay.getContext("2d");
  }
  resize(){
    const {width,height}=this.viewport;
    const density=Math.min(devicePixelRatio||1,this.quality,Math.sqrt(1_500_000/Math.max(1,width*height)));
    this.canvas.width=Math.max(1,Math.round(width*density));
    this.canvas.height=Math.max(1,Math.round(height*density));
    for(const layer of [this.gpuCanvas,this.overlay]){
      layer.width=this.canvas.width;layer.height=this.canvas.height;
    }
  }
  animation(id){return this.animations[id]??=new AnimationController(id);}
  prepare(players){
    const ids=players.map(p=>p.id).sort().join(",");
    if(ids!==this.lineup){this.gpu.clearAtlas();this.lineup=ids;}
    return players.map(f=>this.animation(f.id).idle);
  }
  setQuality(value){if(this.quality!==value){this.quality=value;this.resize();}}
  draw(game,previous,alpha,delta,debug,effects){
    let ctx=this.ctx;
    const [a]=game.players;
    const actors=game.players.filter(f=>f.hp>0);
    const frame=actors.length?actors:game.players;
    const spread=Math.max(...frame.map(f=>f.x))-Math.min(...frame.map(f=>f.x));
    const followX=frame.reduce((sum,f)=>sum+f.x,0)/frame.length;
    const followY=frame.reduce((sum,f)=>sum+f.y,0)/frame.length;
    const {width:w,height:h}=this.canvas;
    ctx.fillStyle="#132637";ctx.fillRect(0,0,w,h);
    ctx.save();
    const base=Math.min(w/960,h/500);
    const damping=1-Math.exp(-9*delta);
    const targetZoom=1+Math.max(0,1-spread/470)*.11;
    this.zoom+=(targetZoom-this.zoom)*damping;
    const scale=base*this.zoom;
    const center=(v,min,max)=>min>max?(min+max)/2:Math.max(min,Math.min(max,v));
    this.x=center(this.x+(followX-this.x)*damping,w/2/scale,960-w/2/scale);
    this.y=center(this.y+(followY-60-this.y)*damping,h/2/scale,500-h/2/scale);
    const characterScale=this.characterHeight*h/base/166;
    ctx.translate(w/2,h/2);ctx.scale(scale,scale);
    ctx.translate(-this.x+Math.cos(game.tick*1.6)*effects.shake,-this.y+Math.sin(game.tick)*effects.shake*.42);
    const back=this.maps[game.map??"rift"];
    if(back?.complete&&back.naturalWidth){
      const cover=Math.max(w/back.naturalWidth,h/back.naturalHeight);
      ctx.save();ctx.resetTransform();
      ctx.drawImage(back,(w-back.naturalWidth*cover)/2,(h-back.naturalHeight*cover)/2,back.naturalWidth*cover,back.naturalHeight*cover);
      ctx.restore();
    }
    ctx.fillStyle=`rgba(80,178,240,${.06+.04*Math.sin(game.tick/42)})`;
    ctx.beginPath();ctx.ellipse(480,134,96,73,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#09152152";ctx.fillRect(0,0,960,500);
    const matrix=ctx.getTransform(),commands=[],details=[];
    for(const f of [...game.players,...game.props].sort((x,y)=>x.y-y.y)){
      if(f.slot===undefined){
        if(f.hp>0){
          ctx.fillStyle="#070e16bb";ctx.fillRect(f.x-24,f.y-4,48,8);
          ctx.fillStyle="#1e3445";ctx.fillRect(f.x-18,f.y-43,36,43);
          ctx.strokeStyle=f.hp===28?"#598ca3":"#ed9265";ctx.lineWidth=2;
          ctx.strokeRect(f.x-18,f.y-43,36,43);
          ctx.fillStyle="#83d8ef";ctx.fillRect(f.x-11,f.y-33,22,3);
        }
        continue;
      }
      const old=previous[f.slot]??f;
      const x=old.x+(f.x-old.x)*alpha,y=old.y+(f.y-old.y)*alpha,z=old.z+(f.z-old.z)*alpha;
      const anim=this.animation(f.id);
      const image=anim.frame(f);
      ctx.fillStyle="#020509a8";ctx.beginPath();ctx.ellipse(x,y,34,8,0,0,Math.PI*2);ctx.fill();
      if(image.complete&&image.naturalWidth){
        const original=anim.idle.naturalHeight||840;
        const height=(anim.heights.get(image)??(anim.walk.includes(image)?150:image.naturalHeight/original*166))*characterScale;
        const width=image.naturalWidth/image.naturalHeight*height;
        const anchor=anim.authored.placeholder?
          (image===anim.attack?anim.authored.attackFoot:anim.authored.idleFoot)/image.naturalWidth:
          (anim.anchors.get(image)??.5);
        const origin=-width*anchor;
        const flash=f.freeze&&disabledVisual(f.state)?.32:0;
        const opacity=f.hp===0&&anim.authored.placeholder?.42:1;
        const enqueue=(ghost,shift)=>{
          const left=x+f.face*(origin+shift);
          commands.push({image,x:left*scale+matrix.e,right:(left+f.face*width)*scale+matrix.e,
            y:(y-z-height)*scale+matrix.f,bottom:(y-z)*scale+matrix.f,opacity:ghost? .19:opacity,flash:ghost?0:flash});
        };
        if(f.state==="Dash"||f.move?.drive>450)enqueue(true,-18);
        enqueue(false,0);
      }
      details.push({f,x,y,z});
    }
    ctx.restore();
    const accelerated=this.gpu.draw(commands);
    this.gpuCanvas.hidden=!accelerated;
    if(this.canvas.dataset.renderer!==(accelerated?"webgl":"canvas2d"))this.canvas.dataset.renderer=accelerated?"webgl":"canvas2d";
    const batches=String(accelerated?this.gpu.batches:0);
    if(this.canvas.dataset.batches!==batches)this.canvas.dataset.batches=batches;
    ctx=this.foreground;
    ctx.clearRect(0,0,w,h);
    if(!accelerated){
      for(const c of commands){
        ctx.save();ctx.globalAlpha=c.opacity;
        if(c.flash)ctx.filter="brightness(1.4)";
        ctx.translate(c.x,c.y);ctx.scale(c.right<c.x?-1:1,1);
        ctx.drawImage(c.image,0,0,Math.abs(c.right-c.x),c.bottom-c.y);ctx.restore();
      }
    }
    ctx.save();ctx.setTransform(matrix);
    for(const {f,x,y,z} of details){
      if(["Guard","GuardHit"].includes(f.state)){ctx.strokeStyle="#72d6f1";ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(x+f.face*13,y-z-63,36,61,0,-1.2,1.2);ctx.stroke();}
      if(debug){
        if(debug.hurt) debugBox(ctx,hurtbox(f),"#6de8ff");
        if(debug.push) debugBox(ctx,pushbox(f),"#a4ff95");
        if(debug.hit) debugBox(ctx,hitbox(f),"#ff9967");
        ctx.font="13px monospace";ctx.fillStyle="#fff";
        ctx.fillText(`${f.state} ${Math.round(f.x)} / ${Math.round(f.y)} / Z ${Math.round(f.z)}`,x-62,y-z-175);
      }
    }
    for(const p of game.projectiles){
      ctx.save();ctx.strokeStyle=profiles[p.owner.id].color;ctx.shadowBlur=15;ctx.shadowColor=ctx.strokeStyle;
      ctx.lineWidth=6;ctx.beginPath();ctx.ellipse(p.x,p.y-p.z,p.radius*.8,14,0,-1.25,1.25);ctx.stroke();ctx.restore();
      if(debug?.projectile) debugBox(ctx,projectileHitbox(p),"#e597ff");
    }
    effects.draw(ctx,delta); ctx.restore();
    ctx.save();ctx.scale(w/960,w/960);
    for(const [index,f] of game.players.entries()){
      const x=game.players.length>2?index*236+10:index?665:35;
      const wide=game.players.length>2?171:225;
      const portrait=this.portraits[f.id];
      if(portrait.complete&&portrait.naturalWidth)ctx.drawImage(portrait,x,12,35,47);
      const pos=x+38;
      ctx.fillStyle="#eaf3ff";ctx.font="bold 17px system-ui";
      const side=game.mode==="teams"?` · ${f.team?"B":"A"}`:"";
      ctx.fillText((index===1&&game.mode==="training"&&game.opponent==="dummy"?"靜止木樁":profiles[f.id].name)+side,pos,26);
      const hp=100*f.hp/f.maxHp;
      const previousHp=this.damageBars.get(f)??hp;
      const trail=Math.max(hp,previousHp-delta*42);
      this.damageBars.set(f,trail);
      bar(ctx,pos,34,trail,"#f7bf72",wide);
      if(hp>0){ctx.fillStyle=profiles[f.id].color;ctx.fillRect(pos,34,wide*hp/100,10);}
      bar(ctx,pos,49,100*f.energy/f.maxEnergy,"#68c4ff",wide*.86);
      bar(ctx,pos,63,f.guard,"#a6f68a",wide*.71);
      if(debug){ctx.font="12px monospace";ctx.fillText(`${Math.round(1/Math.max(delta,.001))} FPS · ${game.tick} ticks`,pos,92);}
    }
    if(game.comboNotice){ctx.font="bold 15px system-ui";ctx.fillStyle="#abbcdc";ctx.fillText("連擊中斷",36,135);}
    if(a.combo>1){ctx.fillStyle="#fdcb90";ctx.font="bold 28px system-ui";ctx.fillText(`${a.combo} 連擊`,36,140);}
    if(a.state==="Victory"||a.state==="Dead"){
      ctx.font="bold 35px system-ui";ctx.fillStyle="#f6d2a8";ctx.textAlign="center";
      ctx.fillText(a.state==="Victory"?"勝利":"敗北",480,155);ctx.textAlign="start";
    }
    ctx.restore();
  }
}
const disabledVisual=state=>["HitStun","Knockback","Knockdown","GuardBreak"].includes(state);
