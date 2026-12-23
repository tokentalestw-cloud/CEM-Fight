import {danger,imprint} from './resonance.mjs';
import {frameEngagement} from './tactical.mjs';
import {cityShot,cityStrike} from "./taichung-creatures.mjs";
import {cityMotion} from "./taichung-city.mjs";
import {countyMotion} from "./miaoli-town.mjs";
import {localShot,localStrike} from "./miaoli-creatures.mjs";
import {Specials} from './specials.mjs';
import {Sweep} from './sweep.mjs';
import {kick,applyImpulse,poseAge} from './impact.mjs';
import {setback} from './grounds.mjs';
import {arrangeBars,drawBars,placeDamage,OcclusionCue} from './visibility.mjs';
import {attachmentScale,combatScale,forwardSide,shoulderView} from './forward.mjs';
import {BlenderCast} from "./blender.mjs";
import {campusHuman} from './campus-enemies.mjs';
import {labCast,labProjectile} from './lab-effects.mjs';
import {arenaFloor} from './arena-floor.mjs';
import {hills} from './surfaces.mjs';
import {districtMotion} from "./districts.mjs";
import {locations} from './locations.mjs';
import {Grove} from './canopy.mjs';
import {ground,canopyShade} from './materials.mjs';
import {gateModel,traffic} from './east-gate.mjs';
import {halo,castObject,districtShot,districtCast} from "./skills.mjs";
import {factoryWarnings} from "./encounter.mjs";
import * as T from './build/three.module.min.js';
import {Batch,vertexLighting} from './batch.mjs';
import {actor,tone} from './actors.mjs';
import {campus} from './campus.mjs';

const X=x=>(x-480)/48,Z=y=>(y-370)/48;
const {sin,cos,PI}=Math, clamp=T.MathUtils.clamp;
const vec=new T.Vector3();
const mix=(a,b,t)=>Number.isFinite(a)?a+(b-a)*t:b;

function ribbon(){
  const g=new T.BufferGeometry(), vertices=[],colors=[],index=[];
  for(let i=0;i<=40;i++){
    const a=(i/40-.5)*3.85, width=sin(PI*i/40)**.72;
    for(let k=0;k<4;k++){
      const r=1-[.42,.112,.037,0][k]*width;
      vertices.push(sin(a)*r,0,cos(a)*r);
      colors.push(...[[.2,.01,0],[1,.25,.01],[1,.98,.64],[1,.44,.01]][k]);
      const j=i*4+k;
      if(i&&k)index.push(j-5,j-1,j,j-5,j,j-4);
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(index);
  return g;
}

export class World{
  constructor(canvas){
    this.tactical=new URLSearchParams(location.search).get("camera")!=="rear";
    this.renderer=new T.WebGLRenderer({canvas,stencil:true,antialias:!matchMedia('(pointer: coarse)').matches,powerPreference:'high-performance'});
    const gl=this.renderer.getContext(),info=gl.getExtension("WEBGL_debug_renderer_info");
    this.software=!!info && /swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
    this.renderer.shadowMap.enabled=!this.software;
    this.renderer.shadowMap.type=T.PCFShadowMap;
    this.camera=new T.PerspectiveCamera(46,1,.1,105);
    const scene=this.scene=new T.Scene();
    scene.background=new T.Color(0xa8dffc);
    scene.fog=new T.FogExp2(0xffebcf,.034);
    const sun=this.sun=new T.DirectionalLight(0xffecd1,2.56);
    sun.position.set(7,22,13);
    sun.castShadow=true;
    sun.shadow.mapSize.set(1024,1024);
    Object.assign(sun.shadow.camera,{left:-24,right:24,top:23,bottom:-23,near:.3,far:75});
    sun.shadow.normalBias=.035;
    const flash=this.flash=new T.PointLight(0xffb136,0,9);
    scene.add(new T.HemisphereLight(0xf5f7ff,0xa0abc7,1.12),sun,flash);
    const sign=document.createElement('canvas');
    sign.width=512;sign.height=96;
    this.label=new T.Mesh(new T.PlaneGeometry(4.95,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(sign)}));
    this.label.material.map.colorSpace=T.SRGBColorSpace;
    this.label.position.set(0,4.58,-9.83);
    scene.add(this.label);
    this.grove=new Grove(scene);
    this.paving=ground(scene);this.shade=canopyShade(scene);
    this.hills=hills(scene);this.surface=arenaFloor(this.paving);
    this.stage=new Batch(scene);
    this.live=new Batch(scene,true);
    this.specials=new Specials(scene);
    this.live.cast=new BlenderCast(scene);

    this.fast=vertexLighting(sun,flash,scene.fog);
    const arc=ribbon();
    this.arcs=Array.from({length:12},()=>{
      const mesh=new T.Mesh(arc,new T.MeshBasicMaterial({transparent:true,vertexColors:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));
      scene.add(mesh);mesh.visible=false;return mesh;
    });
    this.pool=Array.from({length:420},()=>({life:0}));
    this.head=0;this.labels=[];this.time=0;this.shake=0;this.cine=0;this.slow=0;
    this.focus=new T.Vector3();
    this.cam=new T.Vector3();
    this.yaws=[];
    this.projected=[];this.rendered=[];this.sweeps=[];this.offhand=[];
    if(gl.getContextAttributes()?.stencil)this.cue=new OcclusionCue();
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  get rate(){return this.slow>0&&!this.reduced?.34:1;}
  reset(){
    this.specials.reset();
    for(const p of this.pool)p.life=0;
    for(const strip of this.sweeps)strip?.reset();
    for(const strip of this.offhand)strip?.reset();
    for(const a of this.arcs)a.visible=false;
    this.shake=this.slow=this.cine=this.flash.intensity=0;
    this.labels.length=0;this.framed=false;this.yaws.length=0;
  }
  emit(type,x,y,z,color,duration,size,vx=0,vy=0,vz=0){
    const p=this.pool[this.head++%this.pool.length];
    Object.assign(p,{type,x,y,z,color,duration,size,vx,vy,vz,life:duration});
  }
  events(events,players){
    for(const e of events){
      if(!Number.isFinite(e.x))continue;
      const f=players[e.sourceSlot], id=f?.id??e.id, face=f?.face??e.face??1;
      const x=X(e.x),z=Z(e.y),y=(e.z??0)/48;
      const big=e.move==='awaken', skill=big||/^skill/.test(e.move);
      const c=tone(id);
      const authored=skill&&this.specials.ready(id);
      if(e.kind==='slash'&&!campusHuman(id)&&!f?.enemyArt){
        const ox=f?X(f.x):x,oy=f?f.z/48:y-1;
        if(big&&!e.pulse){
          this.cine=.88;this.slow=.41;
          // Wind-up changes framing. Only confirmed hits displace the camera.
          if(!authored)for(let i=0;i<3;i++)this.emit('ring',ox,.09+i*.17,z,i===1?c:0xffed96,.87-i*.12,10-i*1.1);
          for(let i=0;i<(authored?16:74);i++){
            const a=i*2.4;
            this.emit('spark',ox,.23,z,i%3?(authored?c:0xffc029):0xffefc8,.48+Math.random()*.51,.105,cos(a)*9,3+Math.random()*5,sin(a)*9);
          }
        }
        if(authored)continue;
        const a=this.arcs.find(m=>!m.visible)??this.arcs[0];
        a.visible=true;
        a.position.set(ox,oy+1.21*combatScale,z);
        const rise=e.move==='skill2'||e.move==='Attack2';
        const close=!skill&&(id==='fu'||id==='xiang'||id==='wei');
        a.material.color.set(close?(id==='xiang'?0x89deff:0xffcd75):0xffffff);
        a.userData={age:0,face,rise,close,size:big?4.5:skill?2.88:2.05,life:big?.46:skill?.29:.19};
        if(skill){
          for(let j=0;j<14;j++){
            const n=j*.4488;
            this.emit(id==='qi'?'crystal':'spark',ox,.45,z,c,.44+Math.random()*.26,.145,face*4+cos(n)*3,Math.random()*6,sin(n)*2);
          }
        }
      }
      if(e.kind==='hit'||e.kind==='block'||e.kind==='debris'){
        const color=e.kind==='block'?0x89faff:authored?c:0xffbd28;
        kick(this,e,e.face??face);
        if(authored&&e.kind==='hit')this.specials.hit(id,x,y,z,e.face??face,big);
        const solid=skill||e.tier==='heavy'||e.power>=5;
        this.flash.color.set(color);
        this.flash.position.set(x,y+.32,z);this.flash.intensity=this.reduced?0:15;
        this.emit('burst',x,y,z,color,.14,solid?.86:.49);
        if(solid&&e.kind==='hit'){
          for(let j=0;j<7;j++){
            const n=j*2.4;
            this.emit('smoke',x,.10,z,0xeacfb3,.29,.44,face*2+cos(n)*4,.67,sin(n)*4);
          }
        }
        if(!authored)this.emit('ring',x,.07,z,color,.31,skill?2.92:1.37);
        for(let i=0;i<(authored?9:solid?21:11);i++){
          this.emit('spark',x,y,z,i%4?color:0xfff9de,.18+Math.random()*.32,.063+Math.random()*.071,
            face*(solid?5.4:3.5)+Math.random()*9-4.5,Math.random()*9-3,Math.random()*8-4);
        }
        if(e.amount){
          if(this.labels.length>=16)this.labels.shift();
          this.labels.push({x,y:y+.75,z,life:.63,value:e.amount});
        }
      }
      if(e.kind==='dust'||e.kind==='footstep'){
        for(let i=0;i<6;i++)this.emit('smoke',x,.09,z,0xfff7e2,.47,.62,Math.random()*2-1,Math.random(),Math.random()*2-1);
      }
    }
  }
  fx(dt){
    const b=this.live;
    for(const m of this.arcs){
      if(!m.visible)continue;
      const a=m.userData;
      const t=(a.age+=dt)/a.life;
      if(t>=1){m.visible=false;continue;}
      m.material.opacity=(1-t**2)*(a.close?.5:.95);
      m.scale.setScalar(a.size*(.76+.36*t));
      m.rotation.set(a.rise?-.45:.17,a.face*PI/2+(t-.5)*(a.rise?-2:2),a.rise?1.03:-.32,'YXZ');
    }
    for(const p of this.pool){
      if(p.life<=0)continue;
      p.life-=dt;
      const t=clamp(1-p.life/p.duration,0,1),k=p.size*(1-t);
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
      if(p.type==='smoke'){
        const r=p.size*(.22+sin(PI*t));
        b.part('mist',p.color,p.x,p.y,p.z,r,r*.76,r);
      }else if(p.type==='ring'){
        const r=p.size*(1-(1-t)**2);
        b.part('ring',p.color,p.x,p.y,p.z,r,r,.13,-PI/2);
      }else if(p.type==='burst'){
        for(let i=0;i<4;i++)b.part('spark',i%2?p.color:0xffffdf,p.x,p.y,p.z,k*.42,k*3,k*.43,0,0,i*PI/4);
      }else{
        p.vy-=12*dt;
        if(p.y<0){p.life=0;continue;}
        b.part(p.type==='crystal'?'gem':'spark',p.color,p.x,p.y,p.z,k,k*4,k,Math.atan2(p.vz,p.vy),0,-Math.atan2(p.vx,p.vy));
      }
    }
  }
  track(players,hero,dt,ratio,slot=hero.slot??0){
    const camera=this.camera, side=forwardSide(slot);
    if(this.tactical&&!this.vista){
      frameEngagement(this,players,hero,side,dt,ratio);
    }else{
      if(camera.fov!==46){camera.fov=46;camera.updateProjectionMatrix();}
      // Follow the local engagement, keeping the view down the lane even when
      // the player backs up, dashes past an enemy, or casts an ultimate.
      let ahead=0,behind=0;
      for(const p of players){
        if(p.hp<=0 || p===hero || (hero.team!=null && p.team===hero.team))continue;
        const distance=(p.x-hero.x)*side/48;
        ahead=Math.max(ahead,distance);
        behind=Math.max(behind,-distance);
      }
      const back=clamp(behind,0,7);
      const lead=clamp(1.72+.16*(ahead-3),1.4,3.2)-back*.62;
      const zoom=this.reduced?0:this.cine;
      const range=11.35+back*.72+Math.max(0,1.52-ratio)*3.6-zoom*1.6;
      const shoulder=this.reduced?0:shoulderView(players,hero,side);
      const pitch=.56-.045*zoom+.087*shoulder, yaw=.34+.48*shoulder;
      const damping=this.framed && this.side===side ? 1-Math.exp(-dt*10) : 1;
      this.side=side;
      this.focus.lerp(vec.set(X(hero.x)+side*lead,.97+Math.min(1.5,hero.z/95),Z(hero.y)*.72),damping);
      // Recenter more rapidly than we open the view. Blend the angles, not
      // the chord through the orbit, to avoid a zoom pulse on every stop.
      const blend=damping===1?1:1-Math.exp(-dt*(shoulder?5:12));
      this.yaw=(this.yaw??yaw)+(yaw-(this.yaw??yaw))*blend;
      this.pitch=(this.pitch??pitch)+(pitch-(this.pitch??pitch))*blend;
      this.range=(this.range??range)+(range-(this.range??range))*damping;
      const horizontal=cos(this.pitch)*this.range;
      this.cam.set(-side*cos(this.yaw)*horizontal,sin(this.pitch)*this.range,
        side*sin(this.yaw)*horizontal);
    }
    camera.position.copy(this.focus).add(this.cam);
    camera.lookAt(this.focus);
    applyImpulse(this,dt);
    // A quick dash or switching the focus after a KO can outpace damping.
    // Keep a safety inset around the local player in camera space.
    camera.updateMatrixWorld();
    vec.set(X(hero.x),.95+hero.z/48,Z(hero.y)).applyMatrix4(camera.matrixWorldInverse);
    const half=Math.max(0,-vec.z)*Math.tan(camera.fov*PI/360);
    const dx=vec.x-clamp(vec.x,-half*ratio*.77,half*ratio*.77);
    const dy=vec.y-clamp(vec.y,-half*.47,half*.49);
    if(dx||dy){
      vec.set(dx,dy,0).applyQuaternion(camera.quaternion);
      camera.position.add(vec);this.focus.add(vec);
    }
    this.framed=true;
  }
  draw(game,previous,alpha,dt,ctx,w,h,visibility){
    const {renderer,camera,live:b}=this;
    const budget=this.vista||this.capture?1:this.resolutionScale??1;
    if(this.w!==w||this.h!==h||budget!==this.budget||this.quality!==this.prevQuality||this.lastVista!==this.vista){
      this.budget=budget;
      this.lastVista=this.vista;
      this.prevQuality=this.quality;
      this.renderer.shadowMap.enabled=this.capture||this.vista||(!this.software && this.quality>1);
      const lean=!this.renderer.shadowMap.enabled;
      if(lean!==this.lean)this.ready=false;
      this.lean=lean;
      for(const batch of [this.stage,this.live])batch.lighting(lean?this.fast:null);
      this.w=w;this.h=h;const r=this.software&&!this.capture?Math.min(1,(this.vista?1440:640)/w):budget;
      renderer.setSize(Math.round(w*r),Math.round(h*r),false);
      camera.aspect=w/h;camera.updateProjectionMatrix();
    }
    const rebuild=this.stageId!==game.map||!this.ready;
    // Decouple shadow updates from posing and inputs under mobile GPU pressure.
    const shadows=renderer.shadowMap;
    shadows.autoUpdate=budget>.9;
    if(shadows.enabled&&!shadows.autoUpdate)shadows.needsUpdate=rebuild||renderer.info.render.frame%2===0;
    if(rebuild){
      campus(this.stage,this.scene,game.map,this.label);
      const gate=game.map==='ch2_stage01';
      if(gate)this.gate??=gateModel(this.scene);
      if(this.gate)this.gate.visible=gate;
      // The gate sits on a circular island. Only cover its inner forecourt.
      this.paving.scale.set(gate?.69:1,gate?.5:1,1);
      this.paving.position.set(0,gate?.003:0,gate?.48:0);
      this.shade.visible=['lawn','plum','library','ch2_stage04','ch3_stage06','ch4_stage04'].includes(game.map);
      this.hills.visible=!gate&&game.map!=='ch4_stage03';this.surface(game.map);
      this.paving.material.color.set(0xffffff);
      this.grove.plant(this.stage,game.map,this.lean);
      this.stage.finish();
      this.stageId=game.map;this.ready=true;
    }
    const hero=game.players[game.focusSlot??0]??game.players[0];
    this.localSlot=hero.slot;
    this.time+=dt;
    this.slow=Math.max(0,this.slow-dt);this.cine=Math.max(0,this.cine-dt);
    this.flash.intensity*=Math.exp(-dt*14);
    this.scene.fog.density=this.vista?.011:this.tactical?.013:.021;
    this.sun.position.x=18+1.4*sin(this.time*.48);
    this.track(game.players,hero,dt,w/h,game.focusSlot??0);
    b.reset();
    const t=(game.tick-1+alpha)/60;
    b.push(0,0,-setback);
    districtMotion(b,game.map,this.time);
    b.pop();
    countyMotion(b,game.map,this.time);
    cityMotion(b,game.map,this.time);
    if(game.map==='ch2_stage01'){
      traffic(b,this.time);
    }
    if(this.vista){
      const [,eye,focus]=locations[game.map]??locations.lawn;
      camera.position.set(...eye);
      camera.lookAt(...focus);
    }
    camera.updateMatrixWorld();
    const art=this.specials;
    art.begin(camera,this.side,budget<.9||this.quality<=1||game.players.length>3,this.reduced,this.sun);
    art.solids=b;
    const drifting={lawn:0xd5ac39,plum:0xffbad5,ch2_stage04:0x9fce64,ch3_stage02:0xffca36,ch3_stage06:0xffffff,ch4_stage04:0xffc49c,ch4_stage06:0xffcc61}[game.map];
    const motes=drifting?(this.lean?18:36):0;
    for(let i=0;i<motes;i++){
      const x=((i*7.74+t*.86)%26)-13;
      b.part('gem',drifting,x+.5*sin(i+t),7-(i*.72+t*.84)%7,i*3.16%13-9,.182,.033,.086,t+i,i,t*4+i);
    }
    factoryWarnings(b,game);
    for(const a of game.telegraphs??[]){
      const safe=a.kind==='safe', c=safe?0x10ffd0:0xff2711;
      b.part('ring',c,X(a.x),.048,Z(a.y),a.rx/48,a.ry/48,1,-PI/2);
      b.part('mist',c,X(a.x),.05,Z(a.y),a.rx/24,.25+.15*sin(19*t),a.ry/24);
    }
    for(const p of game.props??[]){
      if(p.hp<=0)continue;
      if(p.decoy){
        if(art.ready('xuan')){
          art.stamp('xuan','decoy',X(p.x),.02,Z(p.y),1.48*attachmentScale,1,0,.5,.99);
          continue;
        }
        b.part('rod',0x417859,X(p.x),.52,Z(p.y),.26,1.07,.26);
        for(let j=0;j<7;j++)b.part('ball',j%2?0x82d335:0x59b91e,X(p.x)+.36*cos(j),1.05+.22*sin(t*3+j),Z(p.y)+.36*sin(j),.44,.61,.44);
        b.part('ball',0xffeb80,X(p.x),1.43,Z(p.y),.44,.44,.44);
        continue;
      }
      b.part('box',0x986140,X(p.x),.385,Z(p.y),.82,.77,.82);
      for(const s of [-1,1])b.part('box',0x473b35,X(p.x)+.29*s,.39,Z(p.y),.067,.81,.86);
    }
    for(const strip of this.sweeps)if(strip)strip.mesh.visible=false;
    for(const strip of this.offhand)if(strip)strip.mesh.visible=false;
    for(const f of game.players){
      const old=previous?.[f.slot],x=X(mix(old?.x,f.x,alpha)),y=mix(old?.z,f.z,alpha)/48,z=Z(mix(old?.y,f.y,alpha));
      const slot=f.slot;
      const pos=this.rendered[slot]??=new T.Vector3();
      pos.set(x,y,z);
      // An open stance shows the face and lead shoulder at rest. Align
      // with the strike axis during windup, independent of camera orbit.
      const stance=!f.enemyArt&&f.state==='Idle'?.44:0;
      const moving=/Run|Walk/.test(f.state) && (Math.abs(f.vx)+Math.abs(f.vy)>12);
      const yaw=moving?Math.atan2(f.vx,f.vy):(f.face||1)*(PI/2-stance);
      const last=this.yaws[slot]??yaw;
      this.yaws[slot]=last+Math.atan2(sin(yaw-last),cos(yaw-last))*(1-Math.exp(-dt*(f.move?54:24)));
      if(f.id==='hy'&&!this.professorMap){
        const mesh=b.items.professor;
        this.professorMap=new T.TextureLoader().load('/duel/art/hy_portrait.png',texture=>{
          texture.colorSpace=T.SRGBColorSpace;
          const mat=mesh.userData.original;
          mat.color.set(0xfff9f5);mat.map=texture;
          mat.emissive.set(0xaaaaaa);mat.emissiveMap=texture;mat.needsUpdate=true;
          mesh.material=mat;
        });
      }
      const gait=Number.isFinite(f.walkPhase)?mix(old?.walkPhase,f.walkPhase,alpha):undefined;
      const frame=poseAge(f,old,alpha);
      actor(b,f,t,x,y,z,this.yaws[slot],combatScale,gait,frame);
      const rig=b.cast.slots.get(slot)?.rig;
      const swinging=!this.reduced&&rig?.root.visible&&f.move;
      if(swinging){
        const strip=this.sweeps[slot]??=new Sweep(this.scene);
        strip.update(f,rig,frame);
      }else this.sweeps[slot]?.reset();
      if(swinging&&f.id==='wei'){
        const second=this.offhand[slot]??=new Sweep(this.scene);
        second.update(f,rig,frame,true);
      }else this.offhand[slot]?.reset();
      for(let i=0;i<3;i++){
        const r=combatScale*(.84-i*.21)/(1+y*.24)*(f.aiStyle==='acrobat'?.71:1);
        b.part('shade',0x19172a,x,.019+i*.002,z,r,r*.7,1,-PI/2);
      }
      if(f===hero){
        art.pool(x,z,.89,0x063653,.84);
        imprint(art,13,x,z,.69,.69,0,0x47fff7,1);
      }
      if(f.team!==hero.team)danger(art,f,frame,x,z);
      if(!art.ready(f.id)&&!f.enemyArt)art.load(f.id);
      art.cast(f,frame,x,y,z);
      halo(b,f,t,game.tick,x,y,z,art.ready(f.id),art.status(f,game.tick,x,y,z));
      if(f.id.startsWith("tc_"))cityStrike(b,f,t,x,y,z);
      if(f.id.startsWith("ml_"))localStrike(b,f,t,x,y,z);
      if(f.id.startsWith("ch2_"))districtCast(b,f,t,x,y,z);
      else if(campusHuman(f.id))labCast(b,f,t,x,y,z);
    }
    for(const p of game.projectiles??[]){
      const x=X(p.x),y=(p.z??48)/48,z=Z(p.y);
      if(art.shot(p,x,y,z)||p.delay>0)continue;
      if(cityShot(b,p,t,x,y,z)||localShot(b,p,t,x,y,z)||labProjectile(b,p,t,x,y,z)||districtShot(b,p,t,x,y,z))continue;
      if(p.kind?.startsWith('skyblade')||p.kind==='floating_blade'){
        b.push(x,y,z,0,0,Math.atan2(p.vz||0,p.vx),p.kind==='skyblade_final'?1.62:1);
        b.part('spark',0x158eff,0,0,0,2,.28,.14);
        b.part('light',0xe8ffff,0,0,0,1.54,.064,.06);
        b.part('light',0xffd355,-.64,0,0,.067,.48,.082);
        b.part('mist',0x2cafff,-.8,0,0,3,.4,.39);
        b.pop();
      }else if(p.kind==='fire_dragon'){
        b.push(x,y,z,0,p.vx>0?0:PI);
        for(let k=0;k<10;k++){
          const h=sin(k*.69+t*14)*.29;
          b.part('spark',k%2?0xffca26:0xff5606,-k*.32,h,0,1.43,1-k*.075,.67);
          b.part('mist',0xff6411,-k*.32,h,0,1.82,1.63-k*.11,1.26);
        }
        for(const s of [-1,1]){
          b.part('spark',0xffdd70,-.25,.39,s*.27,1.4,.17,.18,0,0,-.59);
          b.part('light',0xfffdef,.21,.19,s*.308,.26,.074,.062);
        }
        b.pop();
      }else{
        const c=tone(p.owner?.id??game.players[p.owner]?.id);
        castObject(b,p,t,x,y,z,c);
      }
    }
    art.sparks(dt*this.rate);art.finish();
    this.fx(dt*this.rate);b.finish();
    this.fast.uniforms.density.value=this.scene.fog.density;
    this.fast.uniforms.intensity.value=this.flash.intensity;
    if(this.vista){
      this.cue?.update(null,false);
      this.lens??=miniatureLens();
      this.lens(renderer,this.scene,camera);
      return;
    }
    let count=0,local=null;
    ctx.save();ctx.scale(w/960,w/960);
    for(const f of game.players){
      const pos=this.rendered[f.slot];
      vec.copy(pos).project(camera);
      const x=480*(vec.x+1),y=480*h/w*(1-vec.y);
      // The upper cards can cover a distant target entirely even while
      // its feet are technically on screen. Keep the direction cue visible.
      const underCard=this.tactical&&f!==hero&&vec.y>(game.players.length>2&&game.mode!=='solo'?.77:.68)
        && Math.abs(vec.x)>.32;
      const offscreen=underCard||Math.abs(vec.x)>.96||Math.abs(vec.y)>.99||vec.z>1;
      const depth=vec.z;
      if(f.hp>0 && !offscreen){
        const stature=/dog|squirrel/.test(f.enemyArt??f.id)?1.23:2.34;
        const head=vec.set(pos.x,pos.y+stature*combatScale,pos.z).project(camera).y;
        const height=Math.max(.04,y*w/960/h-(1-head)/2);
        visibility(x/960,y*w/960/h,.4*height*h/w,height);
        const row=this.projected[count++]??={};
        row.f=f;row.x=x;row.top=(1-head)*480*h/w;row.bottom=y;
        row.width=clamp((y-row.top)*.21,9,28);row.depth=depth;
        if(f===hero)local=row;
      }
      if(f.hp<=0||f===hero)continue;
      if(offscreen){
        const dir=vec.z>1?-1:1;
        const sx=clamp(dir*vec.x,-.935,.935),sy=clamp(dir*vec.y,-.62,.54);
        ctx.save();ctx.translate(480*(1+sx),480*h/w*(1-sy));
        ctx.rotate(Math.atan2((sy-dir*vec.y)*h/w,dir*vec.x-sx));
        ctx.fillStyle=f.team===hero.team?'#4eede9':'#ff7950';
        ctx.strokeStyle='#182035';ctx.lineWidth=2;ctx.beginPath();
        ctx.moveTo(9,0);ctx.lineTo(-6,-7);ctx.lineTo(-3,0);ctx.lineTo(-6,7);
        ctx.closePath();ctx.stroke();ctx.fill();ctx.restore();continue;
      }
    }
    const squad=game.players.length>2&&game.mode!=='solo';
    const floor=squad?71:game.mode==='solo'?115:98;
    const blocked=arrangeBars(this.projected,count,local,960*h/w,floor);
    this.cue?.update(b.cast.slots.get(hero.slot)?.rig?.root,blocked);
    renderer.render(this.scene,camera);
    drawBars(ctx,this.projected,count,local,hero.team,blocked,squad);
    ctx.textAlign='center';ctx.lineWidth=3;ctx.font='italic 900 25px sans-serif';
    for(let i=this.labels.length-1;i>=0;i--){
      const n=this.labels[i];n.life-=dt;
      if(n.life<=0){this.labels.splice(i,1);continue;}
      vec.set(n.x,n.y+(.63-n.life)*1.62,n.z).project(camera);
      if(vec.z>1){n.visible=false;continue;}
      placeDamage(this.labels,i,480*(1+vec.x),480*h/w*(1-vec.y)-9,this.projected,count,local,floor,960*h/w);
      if(!n.visible)continue;
      ctx.globalAlpha=Math.min(1,n.life*5);ctx.strokeStyle='#602e26';ctx.fillStyle='#fff47d';
      ctx.strokeText(n.value,n.cx,n.cy+9);
      ctx.fillText(n.value,n.cx,n.cy+9);
    }
    ctx.restore();
  }
}

// Only the inspection view uses a thin depth-of-field pass. Measure in scene
// units from camera-space Z, keeping both roof tiers and arch in focus.
function miniatureLens(){
  const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)});
  const screen=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const pixels=new T.Vector2();
  const mat=new T.ShaderMaterial({
    uniforms:{photo:{value:target.texture},depth:{value:target.depthTexture},pixels:{value:pixels}},
    vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D photo,depth;
      uniform vec2 pixels;
      void main(){
        float z=10.5/(105.-104.9*texture2D(depth,coord).x);
        float blur=smoothstep(31.,44.,z)+1.-smoothstep(11.,19.,z);
        vec3 rgb=texture2D(photo,coord).rgb;
        if(blur>.03){
          for(int i=1;i<=16;i++){
            float a=float(i)*2.4;
            vec2 offset=vec2(cos(a),sin(a))*sqrt(float(i))*.0017*blur;
            rgb+=texture2D(photo,coord+offset*vec2(pixels.y/pixels.x,1.)).rgb;
          }
          rgb/=17.;
        }
        rgb*=1.0-.68*dot(coord-.5,coord-.5);
        gl_FragColor=vec4(max(vec3(0.),rgb*1.07-.009),1.);
        #include <colorspace_fragment>
      }`
  });
  screen.add(new T.Mesh(new T.PlaneGeometry(2,2),mat));
  return (renderer,scene,cam)=>{
    renderer.getDrawingBufferSize(pixels);
    target.setSize(pixels.x,pixels.y);
    renderer.setRenderTarget(target);
    renderer.render(scene,cam);
    renderer.setRenderTarget(null);
    renderer.render(screen,camera);
  };
}
