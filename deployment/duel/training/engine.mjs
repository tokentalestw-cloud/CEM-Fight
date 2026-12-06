import {attackAnchor} from "./clips.mjs";
import {profiles} from './moves.mjs';
import {combat} from './tuning.mjs';
import {react} from './reactions.mjs';
import {aiCommand} from './ai.mjs';
export const STEP = 1 / 60;
export const bounds = {minX:60,maxX:900,minY:292,maxY:454};
const neutral = Object.freeze({x:0,y:0,held:{}});
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const approach = (v,target,max) => v < target ? Math.min(target,v+max) : Math.max(target,v-max);
const disabled = new Set(["GuardBreak","GuardHit","HitStun","Knockback","Airborne","Knockdown","GetUp","Dead","Victory"]);
const locked = new Set(["Land","Dash","Dodge", ...disabled]);
const light = ["Attack1","Attack2","Attack3"];
const skills = ["skill1","skill2","awaken"];
const skillStates={skill1:"Skill1",skill2:"Skill2",awaken:"Skill3"};
const buffered = ["jump","dash","attack","heavy",...skills];

function enter(f,state) {
  f.state = state; f.age = 0; f.move = null; f.struck = false; f.contacts = new Set(); f.emitted = new Set(); f.presented = -1;
}

function fighter(id,x,direction,slot=0,team=slot,y=371) {
  const profile=profiles[id];
  return {
    id,slot,team,x,y,z:0,vx:0,vy:0,vz:0,face:direction,hp:profile.hp,maxHp:profile.hp,guard:100,energy:profile.mp,maxEnergy:profile.mp,
    aura:"",auraUntil:0,reactionReady:0,slowUntil:0,shieldUntil:0,aiGuardUntil:0,
    state:"Idle",age:0,move:null,struck:false,freeze:0,invul:0,queued:new Map(),previous:{},
    heldAttack:0,combo:0,comboTimer:0,stun:0,cooldown:{skill1:0,skill2:0,awaken:0},
    knock:false,counterStrike:0,hitsTaken:0,airLaunches:0,walkPhase:0,contacts:new Set(),emitted:new Set()
  };
}

export function hurtbox(f) {
  return [f.x-27,f.x+27,f.y-19,f.y+19,f.z+8,f.z+(f.state==="Knockdown"?34:145)];
}

export function pushbox(f) {
  return [f.x-26,f.x+26,f.y-15,f.y+15,f.z,f.z+98];
}

export function activePulse(f) {
  if (!f.move) return -1;
  if (f.move.windows) return f.move.windows.findIndex(([lo,hi])=>f.age>=lo&&f.age<hi);
  return f.age>=f.move.start&&f.age<f.move.activeEnd ? 0 : -1;
}

export function phase(f) {
  if (!f.move) return "—";
  return activePulse(f)>=0 ? "Active" : f.age < f.move.start ? "Startup" :
    f.age < f.move.activeEnd ? "間隔" : "Recovery";
}

export function hitbox(f) {
  const pulse=activePulse(f);
  if (pulse<0 || f.move.projectile?.pulse===pulse) return null;
  const [start,end,depth,lo,hi] = f.move.box;
  return [f.x+f.face*(f.face===1?start:end),f.x+f.face*(f.face===1?end:start),
    f.y-depth/2,f.y+depth/2,Math.max(0,f.z+lo),f.z+hi];
}

export function projectileHitbox(p) {
  const half=p.move.projectile.depth/2;
  return [p.x-p.radius,p.x+p.radius,p.y-half,p.y+half,p.z-23,p.z+23];
}

export function intersects(a,b) {
  return [0,2,4].every(i=>a[i]<b[i+1]&&a[i+1]>b[i]);
}

function receive(f,input) {
  const held = input.held || {};
  for (const action of buffered) {
    if ((held[action]&&!f.previous[action]) || input.pressed?.has(action)) f.queued.set(action,13);
  }
  if (held.attack && !f.previous.attack) f.heldAttack = 0;
  if (held.attack) f.heldAttack++;
  if (f.heldAttack >= 25 && f.previous.attack && !held.attack) f.queued.set("heavy",13);
  f.previous = {...held};
}

function take(f,key) {
  return f.queued.delete(key);
}

function start(f,key,game) {
  const move = profiles[f.id].moves[key];
  if (!move) return false;
  if (skills.includes(key)) {
    if (f.cooldown[key] || f.energy < move.cost) return false;
    f.cooldown[key] = move.cooldown;
    if (!game.freeEnergy || f!==game.players[0]) f.energy -= move.cost;
  }
  enter(f,skillStates[key] ?? key);
  f.move = move; f.moveKey = key; if(move.evade) f.invul=Math.max(f.invul,move.evade); f.vx *= .27; f.vy *= .27;
  game.events.push({kind:"swing",...attackAnchor(f),id:f.id,sourceSlot:f.slot,color:profiles[f.id].color,power:move.stop,tag:move.tag,face:f.face});
  return true;
}

function skill(f,game) {
  return skills.some(id=>f.queued.has(id)&&start(f,id,game)&&take(f,id));
}

function transition(f,input,game) {
  if (f.move) {
    const {move,moveKey,age} = f;
    const index = light.indexOf(moveKey);
    if (age>=move.activeEnd-(f.id==="xiang"&&moveKey==="Attack3"?2:0) && f.struck && skill(f,game)) return;
    if (index>=0&&index<2&&age>=move.activeEnd&&age<=move.end&&take(f,"attack")) {
      start(f,light[index+1],game); return;
    }
    if (age < move.end) return;
    enter(f,f.z>0 ? (f.vz>0?"JumpRise":"JumpFall") : "Idle");
  }
  switch (f.state) {
    case "Victory": case "Dead": return;
    case "Land": if (f.age<5) return; break;
    case "Dash": if (f.age<13) return; break;
    case "Dodge": if (f.age<15) return; break;
    case "GuardHit": if (f.age<9) return; break;
    case "JumpStart":
      if (f.age<3) return;
      f.vz=480;f.z=.01;enter(f,"JumpRise");
      break;
    case "GuardBreak": if (f.age<48) return; f.guard=45;break;
    case "HitStun": if (f.age<f.stun) return; break;
    case "Airborne": case "Knockback":
      if (f.z>0 || f.age<f.stun) return;
      if (f.knock) {enter(f,"Knockdown");return;}
      break;
    case "Knockdown": if (f.age<25) return;enter(f,"GetUp");f.invul=24;return;
    case "GetUp": if (f.age<17) return;break;
  }
  if (input.held.trainingDummy) {if(f.state!=="Idle") enter(f,"Idle"); return;}
  if (input.held.guard && f.z===0) {if (f.state!=="Guard") enter(f,"Guard");return;}
  if (f.z===0&&take(f,"dash")) {
    if(input.x) f.face = Math.sign(input.x);
    enter(f,input.held.run?"Dash":"Dodge"); f.invul=input.held.run?0:f.id==="wei"?13:9;return;
  }
  if (f.z===0&&take(f,"jump")) {
    enter(f,"JumpStart");return;
  }
  if (input.x) f.face=Math.sign(input.x);
  if (skill(f,game)) return;
  if (take(f,"heavy")) {start(f, f.z>0?"AirAttack":"HeavyAttack",game); return;}
  if (take(f,"attack")) {start(f,f.z>0?"AirAttack":input.y>.75?"HeavyAttack":"Attack1",game);return;}
  const next = f.z>0 ? (f.vz>=0?"JumpRise":"JumpFall")
    : (Math.hypot(input.x,input.y)>.1 ? (input.held.run?"Run":"Walk") : "Idle");
  if (f.state!==next) enter(f,next);
}

function moveFighter(f,input,events,tick) {
  if (f.freeze) return;
  const length = Math.max(1, Math.hypot(input.x,input.y));
  const pace = profiles[f.id].speed*(tick<f.slowUntil?.62:1)*(f.state==="Run"?1.47:1);
  if (f.state==="Dash"||f.state==="Dodge") {f.vx=f.face*(f.state==="Dash"?570:455); f.vy=clamp(input.y,-1,1)*95;}
  else if (f.move) {
    f.vx = f.age <= f.move.activeEnd ? f.face*f.move.drive : approach(f.vx,0,35);
    f.vy=approach(f.vy,0,20);
  } else if (disabled.has(f.state)) {
    f.vx=approach(f.vx,0,12); f.vy=approach(f.vy,0,12);
  } else {
    const speed = locked.has(f.state)?0:f.state==="Guard"?.28:f.z>0?.85:1;
    f.vx=approach(f.vx,input.x/length*pace*speed,input.x?44:32);
    f.vy=approach(f.vy,input.y/length*pace*speed*.68,input.y?33:25);
  }
  f.x=clamp(f.x+f.vx*STEP,bounds.minX,bounds.maxX);
  f.y=clamp(f.y+f.vy*STEP,bounds.minY,bounds.maxY);
  if (f.z>0 || f.vz>0) {
    f.z=Math.max(0,f.z+f.vz*STEP);
    f.vz-=1250*STEP;
    if (f.z===0) {
      f.vz=0; f.airLaunches=0;
      if (!f.move&&!disabled.has(f.state)) enter(f,"Land");
      events.push({kind:"dust",x:f.x,y:f.y,color:"#d6e7ef"});
    }
  }
  f.walkPhase += Math.hypot(f.vx,f.vy)*STEP/24;
}

function separate(a,b) {
  const boxA=pushbox(a),boxB=pushbox(b);
  if(!intersects(boxA,boxB)) return;
  const sign=(b.x>=a.x?1:-1);
  const xGap=52-Math.abs(a.x-b.x), yGap=30-Math.abs(a.y-b.y);
  if(xGap <= yGap*1.65) {
    a.x=clamp(a.x-sign*xGap/2,bounds.minX,bounds.maxX);
    b.x=clamp(a.x+sign*52,bounds.minX,bounds.maxX);
    a.x=clamp(b.x-sign*52,bounds.minX,bounds.maxX);
  } else {
    const direction=b.y>=a.y?1:-1;
    a.y=clamp(a.y-direction*yGap/2,bounds.minY,bounds.maxY);
    b.y=clamp(a.y+direction*30,bounds.minY,bounds.maxY);
    a.y=clamp(b.y-direction*30,bounds.minY,bounds.maxY);
  }
}

function applyHit(a,b,move,point,game) {
  const block=["Guard","GuardHit"].includes(b.state) && b.face*(a.x-b.x)>=0;
  const combo=a.combo+1;
  const bonus=a.id==="qi"&&move.tag==="crystal"&&b.aura==="crystal"&&b.auraUntil>=game.tick?1.22:1;
  const amount=Math.max(1,Math.round(move.damage*bonus*Math.max(combat.minimumDamage,1-(combo-1)*combat.decay)*
    (block?(b.id==="sheng"?.14:.25):1)*(b.shieldUntil>game.tick?.58:1)));
  const armor=b.move?.armor && b.age < b.move.activeEnd;
  b.hp=Math.max(game.freeHealth?1:0,b.hp-amount);
  const stop=Math.round(move.stop*combat.hitStopScale);
  a.freeze=Math.max(a.freeze,stop);
  b.freeze=Math.max(b.freeze,stop);
  if (!block) {
    b.counterStrike=90;
    a.combo=combo;a.comboTimer=combat.comboWindow;b.hitsTaken++;b.lastHit=game.tick;
  }
  if (block) b.guard=Math.max(0,b.guard-(move.break??22));
  if (b.hp===0) {
    enter(b,"Dead");
  } else if (block && b.guard===0) {
    enter(b,"GuardBreak");
  } else if (block) {
    enter(b,"GuardHit");
  } else if (!armor) {
    if (move.lift>0 && b.z>0) b.airLaunches++;
    else if (move.lift>0) b.airLaunches=1;
    b.knock=Boolean(move.down||b.hitsTaken>=combat.maximumChain||b.airLaunches>combat.maximumAirLaunches);
    b.stun=b.knock?20:move.stun;
    enter(b,b.knock?"Knockback":move.lift?"Airborne":"HitStun");
    const attraction=a.id==="chi"&&move.push<0&&b.aura==="metal"&&b.auraUntil>=game.tick?1.35:1;
    b.vx=a.face*move.push*combat.knockbackScale*attraction/profiles[b.id].mass;
    b.vz=b.knock?Math.min(move.lift||260,260):move.lift;
    if (b.knock) b.invul=58;
  }
  if (!block) {
    if(move.slow) b.slowUntil=game.tick+move.slow;
    if(a.id==="fu"&&a.moveKey==="HeavyAttack") a.energy=Math.min(a.maxEnergy,a.energy+8);
    const reaction=react(a,b,move.tag,game.tick);
    if(reaction) {
      if(a.id==="yun") a.energy=Math.min(a.maxEnergy,a.energy+9);
      game.pending.push({...reaction,at:game.tick+reaction.delay,source:a,target:b});
    }
  }
  game.events.push({kind:block?"block":"hit",x:point[0],y:point[1],z:point[2],amount, source:a.id, sourceSlot:a.slot, move:move.key ?? a.moveKey,
    color:profiles[a.id].color,power:move.stop,tag:move.tag,face:a.face});
}

function opponentInput(a,b,tick,mode) {
  if (mode==="dummy") return {x:0,y:0,held:{trainingDummy:true}};
  const dx=a.x-b.x,dy=a.y-b.y;
  const inRange=Math.abs(dx)<115&&Math.abs(dy)<24;
  const guarding = mode==="guard" || mode==="random" && ((Math.imul((tick/40)|0,2654435761)>>>0)%11)<5 ||
    mode==="cpu" && inRange && Boolean(a.move) && tick%150<36;
  const attack = mode==="attack" || mode==="cpu" || mode==="counter"&&b.counterStrike>0;
  if(mode==="guard"||mode==="random"||mode==="counter") {
    return {x:0,y:0,held:{guard:guarding,attack:attack&&inRange&&tick%21<4}};
  }
  return {
    x:Math.abs(dx)>92?Math.sign(dx):0,
    y:Math.abs(dy)>13?Math.sign(dy):0,
    held:{attack:attack && inRange && !guarding && tick%33<5,guard:guarding,run:Math.abs(dx)>230}
  };
}

export class GameLoop {
  constructor(id="xiang",config={}) {
    const lineup=config.lineup??[id,id==="fu"?"xiang":"fu"];
    const mode=config.mode??"training";
    const positions=lineup.length===4?[[290,360],[670,360],[205,415],[755,415]]:[[337,371],[505,371]];
    this.players=lineup.map((name,i)=>fighter(name,positions[i][0],i%2?-1:1,i,
      mode==="teams"?i%2:i,positions[i][1]));
    this.mode=mode;this.level=config.level??"normal";this.tick=0;this.opponent="dummy";
    this.freeHealth=mode==="training";this.freeEnergy=mode==="training";
    this.events=[];this.projectiles=[];this.pending=[];this.result=null;
    this.props=mode==="training"?[]:[{x:478,y:320,hp:28},{x:687,y:432,hp:28}];
  }

  // Plain tick state for replay comparison and future transport adapters.
  snapshot() {
    const fighters=this.players.map(f=>({
      id:f.id,slot:f.slot,team:f.team,x:f.x,y:f.y,z:f.z,vx:f.vx,vy:f.vy,vz:f.vz,
      face:f.face,state:f.state,age:f.age,hp:f.hp,energy:f.energy,guard:f.guard,
      cooldown:{...f.cooldown},move:f.move?f.moveKey:null,combo:f.combo,
      aura:f.aura,auraUntil:f.auraUntil,invul:f.invul,freeze:f.freeze
    }));
    const projectiles=this.projectiles.map(p=>({
      owner:p.owner.slot,x:p.x,y:p.y,z:p.z,life:p.life,move:p.move.key
    }));
    return {tick:this.tick,mode:this.mode,fighters,projectiles,result:this.result};
  }

  step(input=neutral,remote) {
    this.tick++;
    this.events=[];
    if(this.mode!=="training"&&this.result!==null)return this.events;
    const [a]=this.players;
    const opponents=f=>this.players.filter(other=>other.team!==f.team&&other.hp>0);
    for (const f of this.players) {
      const target=opponents(f).sort((u,v)=>Math.hypot(u.x-f.x,u.y-f.y)-Math.hypot(v.x-f.x,v.y-f.y))[0];
      const command=f===a?input:!target?neutral:this.mode==="training"?
        (remote??opponentInput(target,f,this.tick,this.opponent)):aiCommand(f,target,this.tick,this.level);
      if (f!==a&&target&&!f.move&&!disabled.has(f.state)) f.face=Math.sign(target.x-f.x)||f.face;
      receive(f,command);
      if (f.freeze) {f.freeze--;continue;}
      for (const [key,time] of f.queued) {
        if (time>1) f.queued.set(key,time-1);else f.queued.delete(key);
      }
      for (const key of skills) f.cooldown[key]=Math.max(0,f.cooldown[key]-1);
      f.invul=Math.max(0,f.invul-1);
      f.counterStrike=Math.max(0,f.counterStrike-1);
      if (f.comboTimer>0) f.comboTimer--;
      else if(f.combo>0) {f.combo=0;this.events.push({kind:"combo-end",sourceSlot:f.slot});}
      if (this.tick>f.lastHit+85) f.hitsTaken=0;
      if(f.state!=="Guard"&&!disabled.has(f.state)) f.guard=Math.min(100,f.guard+.39);
      f.energy=this.freeEnergy&&f===a?f.maxEnergy:Math.min(f.maxEnergy,f.energy+(f.id==="xuan"&&f.state==="Idle"?.33:.12));
      f.age++;
      transition(f,command,this);
      moveFighter(f,command,this.events,this.tick);
    }
    for(let i=0;i<this.players.length;i++) for(let j=i+1;j<this.players.length;j++){
      if(this.players[i].hp>0&&this.players[j].hp>0)separate(this.players[i],this.players[j]);
    }
    // Resolve against the current tick's volumes before applying any reaction.
    const contacts=[];
    const contact=(attacker,target,move,box)=>{
      const hurt=hurtbox(target);
      if(!box||target.invul||["Knockdown","GetUp","Dead"].includes(target.state)||target.hp<=0||!intersects(box,hurt)) return false;
      const point=[0,2,4].map(i=>(Math.max(box[i],hurt[i])+Math.min(box[i+1],hurt[i+1]))/2);
      contacts.push([attacker,target,move,point]);return true;
    };
    for(const attacker of this.players) {
      const pulse=activePulse(attacker);
      if (pulse<0||attacker.freeze) continue;
      if(attacker.presented!==pulse){
        attacker.presented=pulse;
        this.events.push({kind:"slash",...attackAnchor(attacker),id:attacker.id,sourceSlot:attacker.slot,
          power:attacker.move.stop,tag:attacker.move.tag,move:attacker.moveKey,
          face:attacker.face,color:profiles[attacker.id].color});
      }
      if (attacker.move.self) {
        if(attacker.emitted.has(pulse))continue;
        attacker.emitted.add(pulse);
        const m=attacker.move;
        if(m.self==="heal") attacker.hp=Math.min(attacker.maxHp,attacker.hp+m.power);
        if(m.self==="shield"){attacker.shieldUntil=this.tick+m.hold;attacker.guard=Math.min(100,attacker.guard+m.power);}
        this.events.push({kind:"support",x:attacker.x,y:attacker.y,z:80,color:profiles[attacker.id].color,power:3});
        continue;
      }
      const move=attacker.move;
      const spec=move.projectile;
      if (spec?.pulse===pulse&&!attacker.emitted.has(pulse)) {
        attacker.emitted.add(pulse);
        this.projectiles.push({owner:attacker,x:attacker.x+attacker.face*spec.offset,
          y:attacker.y,z:attacker.z+spec.height,radius:spec.radius,vx:attacker.face*spec.speed,
          life:spec.life,move:{...move,key:attacker.moveKey,damage:spec.damage}});
      }
      const box=hitbox(attacker);
      for(const [index,prop] of this.props.entries()){
        const key=1000+pulse*10+index;
        if(!box||prop.hp===0||attacker.contacts.has(key))continue;
        if(!intersects(box,[prop.x-18,prop.x+18,prop.y-16,prop.y+16,0,62]))continue;
        attacker.contacts.add(key);
        prop.hp=Math.max(0,prop.hp-move.damage);
        if(!prop.hp)this.events.push({kind:"debris",x:prop.x,y:prop.y,z:37,color:"#f0b869",power:5});
      }
      for(const target of opponents(attacker)){
        const key=pulse*10+target.slot;
        if(!attacker.contacts.has(key)&&contact(attacker,target,move,box)) {
          attacker.contacts.add(key);attacker.struck=true;
        }
      }
    }
    for (const projectile of this.projectiles) {
      const last=projectile.x;
      projectile.x+=projectile.vx*STEP;
      const box=projectileHitbox(projectile);
      box[0]=Math.min(box[0],last-projectile.radius);
      box[1]=Math.max(box[1],last+projectile.radius);
      if(opponents(projectile.owner).some(target=>contact(projectile.owner,target,projectile.move,box))) projectile.life=0;
      projectile.life--;
    }
    this.projectiles=this.projectiles.filter(p=>p.life>0&&p.x>=bounds.minX-50&&p.x<=bounds.maxX+50);
    for(const [attacker,target,move,point] of contacts) applyHit(attacker,target,move,point,this);
    this.pending=this.pending.filter(event=>{
      if(event.at>this.tick)return true;
      const t=event.target;
      if(t.hp>0){
        t.hp=Math.max(this.freeHealth?1:0,t.hp-event.amount);
        if(!t.hp)enter(t,"Dead");
        this.events.push({kind:"reaction",sourceSlot:event.source.slot,x:t.x,y:t.y,z:t.z+92,
          amount:event.amount,name:event.name,power:5,color:profiles[event.source.id].color});
      }
      return false;
    });
    const living=this.players.filter(f=>f.hp>0);
    const teams=new Set(living.map(f=>f.team));
    if (teams.size<=1){
      this.result=teams.size?living[0].team:-1;
      for(const f of living)if(f.state!=="Victory")enter(f,"Victory");
    }
    return this.events;
  }
}

export class FixedClock {
  constructor() {this.accumulator=0; this.previous=null;}
  advance(ms,callback) {
    if(this.previous===null) this.previous=ms;
    this.accumulator+=Math.min(.1,Math.max(0,(ms-this.previous)/1000));
    this.previous=ms;
    while(this.accumulator>=STEP) {callback();this.accumulator-=STEP;}
    return this.accumulator/STEP;
  }
}
