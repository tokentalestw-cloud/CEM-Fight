import {StageLight} from "./stage-light.mjs";
import {choosePose} from "./clips.mjs";
import {SpriteBatch} from "./gpu-sprites.mjs";
import {profiles} from './moves.mjs';
import {visuals} from './animation-data.mjs';
import {hitbox,hurtbox,pushbox,projectileHitbox} from './engine.mjs';

function sprite(url) {
  const image=new Image();image.src="/duel/art/"+url;return image;
}

export class AnimationController {
  constructor(id) {
    this.idle=sprite(id+"_idle.png");this.attack=sprite(id+"_action.png");
    this.authored=visuals[id];
    if(this.authored.placeholder){
      this.idle=sprite(`anim/${id}_idle.webp`);
      this.attack=sprite(`anim/${id}_atk1.webp`);
      this.walk=Array.from({length:4},(_,i)=>sprite(`anim/${id}_walk${i}.webp`));
      this.hurt=sprite(`anim/${id}_hurt.webp`);
      this.upper=sprite(`anim/${id}_atk2.webp`);
      this.cross=sprite(`anim/${id}_atk3.webp`);
      this.guard=sprite(`anim/${id}_guard.webp`);
      this.down=sprite(`anim/${id}_hurt.webp`);
      this.heights=new Map();this.anchors=new Map();this.skills=[];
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
    const {pose}=choosePose(f,false);
    const [,skill,phase]=/^skill([1-3])-(wind|strike)$/.exec(pose)??[];
    const image=skill?this.skills[Number(skill)-1]?.[phase]:
      pose.startsWith("walk")?this.walk[+pose.slice(-1)]:this[pose];
    return image?.complete&&image.naturalWidth?image:this.idle;
  }
}

export {EffectManager} from "./vfx.mjs";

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
      tone.type=e.kind==="hit"||(e.power??0)>=6?"triangle":"sine";
      tone.frequency.setValueAtTime(e.kind==="block"?310:e.kind==="slash"?243:e.kind==="swing"?212:90+(e.power??0)*12,now);
      tone.frequency.exponentialRampToValueAtTime(e.kind==="block"?160:48,now+.12);
      gain.gain.setValueAtTime(e.kind==="swing"?.05:.14,now);
      gain.gain.exponentialRampToValueAtTime(.001,now+.15);
      tone.connect(gain).connect(this.context.destination);tone.start(now);tone.stop(now+.16);
    }
  }
}

function bar(ctx,x,y,value,color,width,height=8){
  const bevel=(size)=>{
    if(size<=0)return;
    ctx.beginPath();ctx.moveTo(x+6,y);ctx.lineTo(x+size+6,y);ctx.lineTo(x+size,y+height);
    ctx.lineTo(x,y+height);ctx.closePath();ctx.fill();
  };
  ctx.fillStyle="#102236";bevel(width);
  ctx.fillStyle=color;bevel(Math.max(0,Math.min(100,value))*width/100);
}
function debugBox(ctx,box,color){
  if(!box)return;
  ctx.strokeStyle=color;ctx.lineWidth=1.5;
  for(const y of [box[2],box[3]])ctx.strokeRect(box[0],y-box[5],box[1]-box[0],box[5]-box[4]);
}

export class CameraController {
  constructor(canvas){
    this.canvas=canvas;
    this.ctx=canvas.getContext("2d");this.back=sprite("nthu-lawn.jpg");
    this.portraits=Object.fromEntries(Object.keys(profiles).map(id=>[id,sprite(id+"_portrait.png")]));
    const lawn=this.back,cafeteria=sprite("nthu-cafeteria.jpg"),library=sprite("nthu-library.jpg"),
      plum=sprite("nthu-plum.jpg"),materials=sprite("nthu-materials.jpg"),delta=sprite("nthu-delta.jpg");
    this.maps={lawn,cafeteria,library,plum,materials,delta,rift:lawn,corridor:materials,reactor:delta};
    this.quality=2;this.viewport={width:960,height:500};
    this.damageBars=new Map();this.stageLight=new StageLight();
    this.x=480;this.y=297;this.zoom=1;this.characterHeight=.30;
    new ResizeObserver(([entry])=>{this.viewport=entry.contentRect;this.resize();}).observe(canvas);
    this.animations={};
    this.gpuCanvas=document.createElement("canvas");
    this.overlay=document.createElement("canvas");
    this.gpuCanvas.className="world-layer";
    this.overlay.className="world-layer";
    for(const layer of [this.gpuCanvas,this.overlay])layer.setAttribute("aria-hidden","true");
    canvas.after(this.gpuCanvas,this.overlay);
    const renderer=new URLSearchParams(location.search).get("renderer");
    this.gpu=renderer==="canvas2d"?null:new SpriteBatch(this.gpuCanvas,{force:renderer==="webgl"});
    this.resolutionScale=1;this.frameBudget=0;this.samples=0;this.goodWindows=0;
    this.foreground=this.overlay.getContext("2d");
  }
  resize(){
    const {width,height}=this.viewport;
    const density=Math.min(devicePixelRatio||1,this.quality,Math.sqrt(2_600_000/Math.max(1,width*height)))*this.resolutionScale;
    const pixelWidth=Math.max(1,Math.round(width*density)),pixelHeight=Math.max(1,Math.round(height*density));
    if(pixelWidth===this.canvas.width&&pixelHeight===this.canvas.height&&this.overlay.width===pixelWidth)return;
    this.canvas.width=pixelWidth;this.canvas.height=pixelHeight;
    for(const layer of [this.gpuCanvas,this.overlay]){
      layer.width=this.canvas.width;layer.height=this.canvas.height;
    }
  }
  animation(id){return this.animations[id]??=new AnimationController(id);}
  prepare(players){
    const ids=players.map(p=>p.id).sort().join(",");
    if(ids!==this.lineup){
      this.gpu?.clearAtlas();this.lineup=ids;
      for(const key of Object.keys(this.animations))if(!players.some(f=>f.id===key))delete this.animations[key];
    }
    return players.map(f=>this.animation(f.id).idle);
  }
  setQuality(value){
    if(this.quality===value)return;
    this.quality=value;this.resolutionScale=1;this.frameBudget=0;this.samples=0;this.goodWindows=0;
    this.resize();
  }
  observeFrame(seconds){
    if(seconds<=0||seconds>.25)return;
    this.frameBudget+=seconds;this.samples++;
    if(this.samples<120)return;
    const average=this.frameBudget/this.samples;
    this.frameBudget=0;this.samples=0;
    this.goodWindows=average<.0175?this.goodWindows+1:0;
    const next=average>.022?Math.max(.7,this.resolutionScale-.12):
      this.goodWindows>=3?Math.min(1,this.resolutionScale+.08):this.resolutionScale;
    if(next!==this.resolutionScale){this.resolutionScale=next;this.resize();}
  }
  draw(game,previous,alpha,delta,debug,effects){
    let ctx=this.ctx;
    const [a]=game.players;
    const actors=game.players.filter(f=>f.hp>0);
    const frame=actors.length?actors:game.players;
    const spread=Math.max(...frame.map(f=>f.x))-Math.min(...frame.map(f=>f.x));
    const followX=frame.reduce((sum,f)=>sum+f.x,0)/frame.length;
    const followY=frame.reduce((sum,f)=>sum+f.y,0)/frame.length;
    const {width:w,height:h}=this.canvas;
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
    this.foreground.imageSmoothingEnabled=true;this.foreground.imageSmoothingQuality="high";
    ctx.fillStyle="#132637";ctx.fillRect(0,0,w,h);
    ctx.save();
    const base=Math.min(w/960,h/500);
    const damping=1-Math.exp(-9*delta);
    effects.quality=this.quality;
    const highlight=effects.focal?.life??0;
    const targetZoom=Math.min(1.13,1+Math.max(0,1-spread/470)*.11+highlight*.24);
    this.zoom+=(targetZoom-this.zoom)*damping;
    const scale=base*this.zoom;
    const center=(v,min,max)=>min>max?(min+max)/2:Math.max(min,Math.min(max,v));
    const focalX=frame.length===2&&highlight?followX+(effects.focal.x-followX)*highlight*.65:followX;
    this.x=center(this.x+(focalX-this.x)*damping,w/2/scale,960-w/2/scale);
    this.y=center(this.y+(followY-60-this.y)*damping,h/2/scale,500-h/2/scale);
    const characterScale=this.characterHeight*h/base/166;
    ctx.translate(w/2,h/2);ctx.scale(scale,scale);
    ctx.translate(-this.x+Math.cos(game.tick*1.6)*effects.shake,-this.y+Math.sin(game.tick)*effects.shake*.42);
    const back=this.maps[game.map??"lawn"]??this.back;
    if(back?.complete&&back.naturalWidth){
      const cover=Math.max(w/back.naturalWidth,h/back.naturalHeight);
      ctx.save();ctx.resetTransform();
      ctx.drawImage(back,(w-back.naturalWidth*cover)/2,(h-back.naturalHeight*cover)/2,back.naturalWidth*cover,back.naturalHeight*cover);
      ctx.restore();
    }
    this.stageLight.ambient(ctx,game.tick,this.quality);
    effects.drawFloor(ctx);
    const matrix=ctx.getTransform(),commands=[],details=[];
    for(const f of [...game.players,...game.props].sort((x,y)=>x.y-y.y)){
      if(f.slot===undefined){
        if(f.hp>0)this.stageLight.prop(ctx,f);
        continue;
      }
      const old=previous[f.slot]??f;
      const x=old.x+(f.x-old.x)*alpha,y=old.y+(f.y-old.y)*alpha,z=old.z+(f.z-old.z)*alpha;
      const anim=this.animation(f.id);
      const image=anim.frame(f);
      this.stageLight.contact(ctx,x,y,z,f.slot===0);
      if(image.complete&&image.naturalWidth){
        const original=anim.idle.naturalHeight||840;
        const stature=({sheng:1.06,xiang:1.04,qi:1.03,min:1.02,fu:.96,chi:.90,yun:.90,xuan:.89,wei:.88})[f.id]??1;
        const moving=f.state==="Walk"||f.state==="Run";
        const breathe=f.state==="Idle"?Math.sin(game.tick*.08+f.slot)*.015:0;
        const airStretch=z>8?.04:0;
        const strideBob=moving&&z<=1?Math.abs(Math.sin(f.walkPhase*Math.PI*.5))*4.2:0;
        const lunge=f.move&&f.age>=f.move.start&&f.age<f.move.activeEnd?7:0;
        const height=(anim.heights.get(image)??(anim.walk.includes(image)?150:image.naturalHeight/original*166))*characterScale*stature*(1+breathe+airStretch);
        const width=image.naturalWidth/image.naturalHeight*height*(1-breathe*.5-airStretch*.6);
        const anchor=anim.authored.placeholder?.5:(anim.anchors.get(image)??.5);
        const origin=-width*anchor;
        const flash=f.freeze&&disabledVisual(f.state)?.32:0;
        const opacity=f.hp===0&&anim.authored.placeholder?.42:1;
        const enqueue=(ghost,shift)=>{
          const left=x+f.face*(origin+shift+lunge);
          commands.push({image,x:left*scale+matrix.e,right:(left+f.face*width)*scale+matrix.e,
            y:(y-z-strideBob-height)*scale+matrix.f,bottom:(y-z-strideBob)*scale+matrix.f,opacity:ghost? .19:opacity,flash:ghost?0:flash});
        };
        if(f.state==="Dash"||f.move?.drive>450)enqueue(true,-18);
        enqueue(false,0);
      }
      details.push({f,x,y,z});
    }
    ctx.restore();
    const accelerated=this.gpu?.draw(commands)??false;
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
      if(debug){
        if(debug.hurt) debugBox(ctx,hurtbox(f),"#6de8ff");
        if(debug.push) debugBox(ctx,pushbox(f),"#a4ff95");
        if(debug.hit) debugBox(ctx,hitbox(f),"#ff9967");
        ctx.font="13px monospace";ctx.fillStyle="#fff";
        ctx.fillText(`${f.state} ${Math.round(f.x)} / ${Math.round(f.y)} / Z ${Math.round(f.z)}`,x-62,y-z-175);
      }
    }
    for(const p of game.projectiles){
      effects.projectile(ctx,p);
      if(debug?.projectile) debugBox(ctx,projectileHitbox(p),"#e597ff");
    }
    effects.draw(ctx,delta); ctx.restore();
    ctx.save();ctx.scale(w/960,w/960);
    const compact=game.players.length>2;
    const time=(game.tick/60)|0;
    ctx.fillStyle="#061324e8";ctx.fillRect(441,7,78,29);
    ctx.fillStyle="#b6e7ff";ctx.textAlign="center";ctx.font="700 18px monospace";
    ctx.fillText(`${Math.floor(time/60)}:${String(time%60).padStart(2,"0")}`,480,27);
    ctx.textAlign="start";
    for(const [index,f] of game.players.entries()){
      const x=compact?[15,230,522,738][index]:index?648:30;
      const wide=compact?146:248;
      ctx.fillStyle="#071321dc";ctx.fillRect(x-4,9,wide+49,70);
      ctx.fillStyle=index===0?"#73d5fd":f.team===0?"#8ce9c1":"#9096af";
      ctx.fillRect(x-4,9,2,70);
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
      bar(ctx,pos,34,trail,"#ffb55d",wide);
      bar(ctx,pos,34,hp,hp<28?"#ff706d":profiles[f.id].color,wide);
      bar(ctx,pos,48,100*f.energy/f.maxEnergy,"#67cdfd",wide*.87,5);
      bar(ctx,pos,59,f.guard,"#a6ec9e",wide*.71,4);
      ctx.fillStyle="#dbeeff";ctx.font=compact?"bold 10px monospace":"bold 12px monospace";
      ctx.fillText(`HP ${Math.ceil(f.hp)}   EN ${Math.floor(f.energy)}   ◈ ${Math.floor(f.guard)}`,pos,74);
      if(debug){ctx.font="12px monospace";ctx.fillText(`${Math.round(1/Math.max(delta,.001))} FPS · ${game.tick} ticks`,pos,92);}
    }
    if(game.comboNotice){ctx.font="bold 15px system-ui";ctx.fillStyle="#abbcdc";ctx.fillText("連擊中斷",36,135);}
    if(a.combo>1){ctx.fillStyle="#fdcb90";ctx.font="bold 28px system-ui";ctx.fillText(`${a.combo} 連擊`,36,140); ctx.font="bold 14px system-ui";ctx.fillText(`${game.displayDamage??0} 累積傷害`,39,162);}
    if(a.state==="Victory"||a.state==="Dead"){
      ctx.font="bold 35px system-ui";ctx.fillStyle="#f6d2a8";ctx.textAlign="center";
      ctx.fillText(a.state==="Victory"?"勝利":"敗北",480,155);ctx.textAlign="start";
    }
    ctx.restore();
  }
}
const disabledVisual=state=>["HitStun","Knockback","Knockdown","GuardBreak"].includes(state);
