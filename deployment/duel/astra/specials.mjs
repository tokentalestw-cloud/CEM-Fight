import {channel,imprint,pillar,landing} from './resonance.mjs';
import {windup,release,moleculeRadius,contact} from './skill-motion.mjs';
// Visual-only: cast phase comes from the fighter's move, trajectory from the
// live projectile, sparks from confirmed events. No independent damage clock.
import {attachmentScale as fit} from './forward.mjs';
import {SkillLayer} from './skill-layer.mjs';
import {decoySpec} from '../training/skill-slice.mjs';
const {sin,cos,PI,min,max,abs}=Math, tau=2*PI;
const clamp=x=>max(0,min(1,x));
const ease=x=>1-(1-clamp(x))**3;
const color={fu:0xff4a0b,sheng:0xd6ed47,xiang:0x118aff,qi:0xb233ff,xuan:0x82ea16,
  chi:0xffb023,min:0x1dedff,wei:0xffc800,yun:0xff327d};
const owners={fire_dragon:'fu',flame_fist:'fu',skyblade:'xiang',skyblade_final:'xiang',
  floating_blade:'xiang',thorn_field:'xuan',magnetic_blade:'chi',memory_echo:'min',
  storm_bolt:'wei',lightning_spear:'wei',molecular_orb:'yun'};
const impact={fu:'fire',sheng:'impact',xiang:'chips',qi:'shards',xuan:'debris',chi:'slam',
  min:'memory',wei:'dash',yun:'field'};
const charge={fu:['fist','fire','head'],sheng:['charge','counter','tower'],xiang:['trail','slash','final'],
  qi:['cube','wall','seal'],xuan:['cuff','debris','rupture'],chi:['fragments','blade','palm'],
  min:['book','rewind','book'],wei:['dash','spear','storm'],yun:['orb','field','vortex']};

export class Specials extends SkillLayer{
  constructor(scene){
    super(scene);
    this.bursts=Array.from({length:20},()=>({life:0}));
    this.head=0;
  }
  reset(){
    for(const item of this.bursts)item.life=0;
  }
  hit(id,x,y,z,face,big){
    if(!this.ready(id))return;
    const h=this.bursts[this.head++%this.bursts.length];
    h.id=id;h.x=x;h.y=y;h.z=z;h.face=face;h.big=big;h.life=1;
  }
  sparks(dt){
    for(const h of this.bursts){
      if(h.life<=0)continue;
      const {id,x,y,z,face,big}=h,k=ease(1-h.life);
      this.stamp(id,impact[id],x+face*.32*k,y+.28*k,z,
        face*this.side*(big?3.2:2.15)*(.45+k),h.life*(this.reduced?.43:.87),.17*face*this.side);
      contact(this,h,color[id]);
      if(!this.reduced){
        const radius=(big?2.36:1.52)*k;
        imprint(this,3,x+face*.34*k,z,radius,radius*.77,face*k,color[id],h.life);
        if(big)pillar(this,x,.04,z,3.8*(1-.6*k),.94,color[id],h.life*.88);
      }
      this.glint(x,y,z,big?1.37:.92,color[id],h.life);
      this.pool(x,z,(big?2:1.2)*k,color[id],.62*h.life);
      h.life-=dt/(big?.33:.22);
    }
  }
  // Several open arcs, not a solid disc. Let the ground and feet show through.
  orbit(x,y,z,r,c,alpha,phase,rise=0){
    const n=this.low?2:3;
    for(let i=0;i<n;i++){
      const start=phase+tau*i/n;
      this.path(this.low?12:20,.11+.025*r,c,alpha,(p,u)=>{
        const a=start+u*tau*.87/n,d=r*(.82+.18*u);
        p.set(x+d*cos(a),y+rise*u,z+d*sin(a));
      });
    }
  }
  bolt(x,y,z,dx,dy,dz,t,alpha){
    const phase=this.reduced?1:Math.floor(t*24);
    for(let j=0;j<(this.low?1:2);j++){
      this.path(16,j?.042:.115,j?0xfffce1:0xffb400,alpha,(p,u)=>{
        const rnd=sin(443*u+phase*3.1)*sin(PI*u);
        p.set(x+dx*u+.12*rnd,y+dy*u+.23*rnd,z+dz*u+.3*rnd);
      });
    }
  }
  hand(x,y,z,dir,grip,opacity){
    const q=ease(grip),d=dir*this.side;
    this.stamp('chi','palm',x,y,z,d*2.35,opacity);
    // Articulated hinges on the top of the palm. Curl inwards for the grab.
    for(let i=0;i<4;i++){
      const s=i-1.5;
      this.stamp('chi','finger',x+.15*dir*s,y+.51+.15*cos(s)-.06*q,z+.41*dir*s,
        d*.44,opacity,-s*.15*(1-q)*d+PI*q,.5,.85);
    }
    this.stamp('chi','thumb',x-.29*dir,y+.08,z-.76*dir,d*1.03,opacity,d*(.36+.8*q),.2,.7);
  }
  cast(f,age,x,y,z){
    if(!f.move||!(f.id in charge)||!this.ready(f.id)||f.hp<=0)return;
    const i=f.moveKey==='awaken'?2:f.moveKey==='skill2'?1:f.moveKey==='skill1'?0:-1;
    if(i<0)return;
    const {id,face:d,move:m}=f,dir=d*this.side,c=color[id];
    const a=age-m.start,pre=clamp(age/max(1,m.start)),fade=clamp((m.end-age)/9);
    const t=a/60,u=ease(a/11),big=i===2,phase=this.reduced?0:t*4;
    const opacity=fade*(this.reduced?.7:1);
    const radius=big?2.65:1.64;
    // Local contrast on bright paving without darkening the HUD or sky.
    if(big)this.pool(x+d*.9,z,5.6,0x13152f,.53*opacity*pre);
    channel(this,id,i,x,z,d,age,m,c,opacity);
    this.pool(x,z,radius,c,pre*.41*opacity);
    const reach=max(.7,m.box[1]/48),p=x+d*reach*.57;
    const solid=this.solids;
    // Fragments share the world's light, instancing and shadow pass.
    if(solid&&a>=0&&fade>.04&&!this.reduced){
      const n=this.low?4:big?12:7;
      for(let j=0;j<n;j++){
        const theta=j*2.4+phase*(id==='chi'?-2:1),k=sin(j*27)*.28+.72;
        const r=radius*k*u,sz=k*fade*(big?.24:.17)*u;
        const ox=x+cos(theta)*r,oz=z+sin(theta)*r,oy=y+.18+(1.07+.38*cos(j*23))*u;
        if(id==='xuan')solid.part('gem',j%2?0xcad853:0x548e2f,ox,oy,oz,sz,sz*2.25,sz*.36,t*5,theta,.91);
        if(id==='chi')solid.part('gem',j%2?0xf2c262:0xa26124,ox+p-x,oy,oz,sz,sz*.73,sz*3.12,phase,theta,1);
        if(id==='yun')solid.part('round',j%2?0xff7ea4:0x96335a,ox,oy,oz,sz,sz,sz);
        if(id==='fu'||id==='sheng'||id==='wei'){
          solid.part('gem',j%2?0x8b6450:0xc7a176,ox,Math.max(.04,oy*.67-3*t*t),oz,sz,sz*.74,sz*1.31,phase,theta,1);
        }
      }
    }
    if(a<0){
      windup(this,id,i,x,y,z,d,c,pre);
      this.stamp(id,charge[id][i],x+d*.66*fit,y+1.23*fit,z,dir*fit*(.52+.8*pre),.78*pre,dir*.32);
      return;
    }
    release(this,f,i,x,y,z,c,a,opacity);
    if(id==='fu'){
      if(i===1){
        this.stamp(id,'fire',x-d*.31,y+.51,z,dir*(1.77+1.65*u),opacity,.55*dir,.72,.76,.34);
        this.orbit(x,y+.11,z,.7+u*1.85,c,opacity,phase,.76*(1-u));
      }else{
        this.stamp(id,'fire',x+d*.48*fit,y+1.09*fit,z,dir*(1.15+u),opacity*.83,.63*dir,.71);
        if(big)this.orbit(x,.15,z,1.7,c,.74*opacity,phase,1.54);
      }
    }else if(id==='sheng'){
      const slam=big?clamp((age-m.windows[1][0]+5)/5):0,wall=big?1.5*(1-slam)*u:0;
      const span=fit*[1.18,2.26,2.56][i],cx=x+d*(.84*fit+.48*slam);
      this.surface(id,['charge','counter','tower'][i],6,1,.94*opacity,(v,s,h)=>{
        const a=(s-.5)*1.82;
        v.set(cx+d*span*(cos(a)-.87)*.61,y+.98*fit+wall+(.5-h)*[1.94,1.82,2.55][i],z+d*span*sin(a)*.66);
      });
      this.pool(cx,z,span*.59,0x33231a,.45*opacity);
      if(i===0||slam>.3){
        this.stamp(id,slam?'shock':'debris',x+d,y+.13,z,dir*(slam?5.55:2.76),opacity,0,.5,.8);
        this.orbit(x+d,.12,z,slam?3.3*u:1.26,c,.84*opacity,phase);
      }
    }else if(id==='xiang'){
      if(big){
        const k=clamp((m.activeEnd-age)/22);
        if(!this.reduced){
          // Each summoning stream winds up to the airborne sword fan.
          const lift=clamp((a+4)/12);
          for(const s of [-1,1])this.path(this.low?10:18,.119,c,k,(v,u)=>{
            const a=phase+s*PI+u*3.9,r=1.52-.46*sin(u*PI);
            v.set(x+cos(a)*r,y+.12+3.45*u*lift,z+sin(a)*r);
          });
        }
        this.orbit(x,y+3.54,z,1.63,0x2f8bff,k,phase,.52);
        this.stamp(id,'trail',x,y+3.82,z,dir*3.81,k*.84);
      }else{
        const rise=i===1;
        const swing=ease((a+1)/(m.activeEnd-m.start+3));
        const head=swing*3.48-1.74;
        const span=.58+2.78*swing*(.51+.49*fade);
        const blade=(v,s,r)=>{
          const angle=head-span*(1-s);
          v.set(x+d*(.19+r*cos(angle)),y+1.12+r*sin(angle)*(rise?.76:.14),z+d*r*sin(angle)*(rise?.42:1));
        };
        // Wrap the atlas crescent round the same swing plane as the edge.
        this.surface(id,'slash',3,8,opacity*.83,(v,s,h)=>blade(v,1-h,1.22+s*1.49+.46*u));
        for(let n=0;n<(this.low?1:2);n++){
          this.path(22,n?.069:.31,n?0xe2ffff:0x008aff,opacity,(v,s)=>blade(v,s,1.84+.42*u+n*.12));
        }
        const r=2.25+.42*u;
        this.glint(x+d*(.19+r*cos(head)),y+1.12+r*sin(head)*(rise?.76:.14),
          z+d*r*sin(head)*(rise?.42:1),.54,c,opacity*(1-swing*.65));
      }
    }else if(id==='qi'){
      const cx=i===0?p:x, r=(big?2.14:1.55)*(.56+.44*u);
      const pop=clamp((a-(i===1?m.windows[1][0]-m.start:big?17:10))/11);
      this.ground(id,'seal',cx,z,r*1.17,.93*opacity,phase*.38);
      this.orbit(cx,.1,z,r,c,opacity,phase);
      for(let j=0;j<(big?7:4);j++){
        const angle=j*tau/(big?7:4)+.45,h=ease((a+2-j%3)/7);
        const px=cx+r*cos(angle),pz=z+r*sin(angle);
        const width=(big?1.42:1.04)*h*(.92+.16*cos(j*3));
        if(solid&&pop<1&&width>.02){
          const ht=width*(1-pop)*1.43;
          solid.part('gem',j%2?0x8952cb:0xb773df,px,.49*ht,pz,width*.74,ht,width*.65,.17,angle,.12);
          solid.part('spark',0xefd2ff,px-.09*d,.57*ht,pz+.15*width,.082*width,ht*.96,.107*width,.17,angle,.12);
          this.pool(px,pz,width*.75,0x2d1542,.56*(1-pop));
        }
        this.stamp(id,'wall',px,.05,pz,dir*width,(1-pop)*opacity*.55,.18*cos(angle),.5,1);
        if(!this.low)this.glint(px,1.44*width,pz,.55,c,(.62+.36*sin(phase*4+j))*(1-pop)*opacity);
      }
      if(pop)this.stamp(id,'shards',cx,1+pop,z,dir*(2.5+2*pop),opacity);
    }else if(id==='xuan'){
      const cx=i===0?x+d*decoySpec.offset/48:i===1?x+d*1.92:x;
      this.stamp(id,'rupture',cx,.12,z,dir*(1.75+u*1.56),opacity,0,.5,.81);
      const n=big?5:2;
      for(let j=0;j<n;j++){
        const angle=j*tau/n+phase*.52,r=(big?2.36:1.3)*u;
        this.path(18,.171,0x4b8726,opacity,(v,s)=>{
          const q=angle+1.85*s;
          v.set(cx+r*s*cos(q),.11+1.52*s**3,z+r*s*sin(q));
        });
        const end=angle+1.85,px=cx+r*cos(end),pz=z+r*sin(end);
        // Pin leaves directly to the growing stem's curve.
        if(solid&&!this.reduced)for(let l=1;l<=(this.low?2:4);l++){
          const s=.19*l,theta=angle+1.85*s,size=.31*u*opacity;
          solid.part('gem',l%2?0x4a9229:0xa9cd34,cx+r*s*cos(theta),.11+1.52*s**3,z+r*s*sin(theta),
            size,.091*u,size*1.79,.37,theta+l*1.27,.3);
        }
        if(big&&solid&&!this.reduced){
          const w=opacity*u;
          for(let leaf=0;leaf<5;leaf++){
            const rot=leaf*tau/5+angle;
            solid.part('round',leaf%2?0xfff4cc:0xfffeea,px+.21*w*cos(rot),1.55*u,pz+.21*w*sin(rot),
              .39*w,.16*w,.24*w,.15,-rot,.31);
          }
          solid.part('spark',0xffb92a,px,1.62*u,pz,.25*w,.21*w,.25*w);
        }
        this.stamp(id,'cuff',px,.97*u,pz,dir*1.42*u,opacity*.86,angle);
        if(!this.low)this.stamp(id,'debris',px,1.32*u,pz,dir*1.57*u,opacity*.94,angle+phase);
        this.glint(px,1.36*u,pz,.52,0xcaff23,opacity);
      }
    }else if(id==='chi'){
      if(big){
        const fall=ease((a-m.followup.delay+5)/5);
        this.hand(p,1.22+1.05*u-fall*1.52,z,d,(a-5)/10,opacity);
        this.orbit(p,.12,z,1.63,c,opacity,-phase*2,.37);
        this.stamp(id,'fragments',p,1.04+u-fall,z,dir*3.96,opacity*.83,-phase*.58);
        if(fall)this.stamp(id,'slam',p,.16,z,dir*(1.61+2.77*fall),opacity,0,.5,.77);
      }else{
        this.stamp(id,'fragments',p,.93,z,dir*(i===1?3.55-1.62*u:1.64),opacity,phase);
        this.orbit(p,.15,z,(i===1?2.68:1.25)*(1-.57*u),c,opacity,-phase*2,.41);
      }
    }else if(id==='min'){
      this.stamp(id,i===1?'rewind':'book',x+d*.78*fit,y+1.48*fit,z,dir*fit*(1.67+.61*u),opacity,i===1?-phase*2:0);
      if(i===1||big)this.orbit(x,.14,z,1.63,c,.88*opacity,-phase,1.1);
      if(big)for(let j=0;j<3;j++){
        const angle=phase*1.41+j*tau/3;
        const launch=clamp((age-m.windows[j][0]+5)/8);
        if(launch===1)continue;
        this.surface(id,'memory',3,1,opacity*.84*(1-launch),(v,s,h)=>{
          const q=angle+(s-.5)*.85;
          v.set(x+1.46*cos(q)*(1-launch)+d*.58*launch,1.48+.46*sin(angle*2)+(.5-h),z+1.46*sin(q)*(1-launch));
        });
      }
    }else if(id==='wei'){
      if(big){
        this.orbit(p,.1,z,1.94,c,opacity,phase);
        for(let j=0;j<3;j++){
          const strength=1-abs(age-m.windows[j][0])/10;
          if(strength>0)this.bolt(x+d*m.projectiles[j].offset/48,.1,z,.24,4.4,.21,t,strength*opacity);
        }
      }else{
        this.stamp(id,i?'spear':'dash',x+d*.42,y+1.02,z,dir*(2+1.32*u),opacity,.67*dir,.63);
        this.bolt(x-d*2,y+.63,z,d*(3+u),.55,0,t,opacity);
      }
    }else if(id==='yun'){
      const cx=big?x:p,r=moleculeRadius(m,a,big);
      if(big)this.ground(id,'vortex',cx,z,r*1.12,opacity,phase);
      else this.stamp(id,i?'field':'orb',cx,.91,z,dir*2.38*(.65+.35*u),opacity,phase*.35);
      if(i!==0){
        this.orbit(cx,.18,z,r,c,opacity,phase*2,.72);
        for(let j=0;j<6;j++){
          const angle=j*tau/6+(this.reduced?0:a*.168);
          this.stamp(id,'orb',cx+r*cos(angle),.82+.55*cos(angle*2),z+r*sin(angle),.48,opacity);
        }
      }
    }
  }
  shot(p,x,y,z){
    const {kind,vx,age=0,delay=0}=p,id=owners[kind];
    if(!id||!this.ready(id))return false;
    const vy=p.vz||0,angle=this.heading(vx,vy),d=Math.sign(vx)||1,dir=d*this.side;
    const t=this.reduced?0:age/60,c=color[id];
    if(delay>0){
      // Only stage the next volley. It cannot leave the summon point early.
      if(delay<24 && id==='xiang'){
        const k=1-delay/24;
        this.stamp(id,kind==='skyblade_final'?'final':'blade',x,y,z,1.54,.24+k*.5,angle);
      }
      return true;
    }
    if(p.vz<0)landing(this,p,x,y,z,c);
    if(kind==='thorn_field'){
      const grow=ease((age+1)/11);
      this.stamp(id,'rear',x,.05,z,3.25*grow,.95,0,.5,.94);
      this.stamp(id,'front',x-.43*this.side,.04,z,3.05*grow,.88,0,.5,.91);
      this.orbit(x,.08,z,1.6*grow,c,.83,t*2,.36);
      return true;
    }
    if(kind==='fire_dragon'){
      const wave=t*11,k=ease((age+3)/14);
      if(!this.reduced)for(const side of [-1,1]){
        this.path(this.low?9:17,.25,side>0?0xff6422:0xffb332,.94,(v,u)=>{
          const phase=wave-u*6;
          v.set(x-d*3.91*u*k,y+.34*sin(phase)-u*.49,z+side*(.49+.37*cos(phase))*k);
        });
      }
      // The snout remains at the live hit volume. Coil the spine behind it.
      const turn=this.heading(this.side,0)*dir;
      if(!this.reduced)for(let j=0;j<2;j++){
        this.path(this.low?9:16,.145,0xfff4ab,.91,(v,u)=>{
          const q=wave-u*7+j*PI;
          v.set(x-d*3.12*u*k,y+.47*sin(q)-u*.37,z+.62*cos(q)*k);
        });
      }
      const bend=sin(wave)*.29;
      this.stamp(id,'tail',x-3.08*d*k,y-.61*k+bend,z-.53*dir,dir*2.24*k,.94,turn-.21*sin(wave-2),.92,.5,0);
      this.stamp(id,'body',x-1.19*d*k,y-.32*k,z-.27*dir,dir*2.55*k,.97,turn+.16*cos(wave),.89,.5,.58);
      this.stamp(id,'jaw',x+.04*d,y-.14,z,dir*.93,1,turn-.18*dir*(1+cos(wave)),.65,.2);
      this.stamp(id,'head',x,y,z,dir*2.22,1,turn,.81,.61);
      this.pool(x,z,1.95,0xff4508,.7);
      this.glint(x,y+.23,z,.38,0xffdb42,.92);
      this.path(22,.41,0xff991b,.85,(v,u)=>v.set(x-d*4*u*k,y+u*(sin(wave-u*6)*.53-.73),z+.32*sin(u*8)));
      return true;
    }
    if(kind==='storm_bolt'){
      pillar(this,x,.04,z,4.7,.92,0xffcf25,.93);
      this.stamp(id,'storm',x,y,z,2.74,1,0,.5,.91);
      this.bolt(x,y,z,.14,3.72,.39,t,.96);
      this.pool(x,z,1.32,c,.61);
      return true;
    }
    if(!this.reduced&&(kind==='molecular_orb'||kind==='memory_echo'||kind==='magnetic_blade'||kind==='flame_fist')){
      for(const s of [-1,1]){
        const phase=t*17,dy=.43*sin(phase)*s,dz=.43*cos(phase)*s;
        if(kind==='molecular_orb')this.stamp(id,'orb',x,y+dy,z+dz,.38,.95);
        if(kind==='memory_echo')this.stamp(id,'memory',x-d*(s===1?.79:1.33),y-.12,z+.25*s,1.16,.32,s*.16);
        this.path(9,.099,c,.83,(v,u)=>{
          const angle=phase-5.3*u,r=(.4+.19*u)*s;
          v.set(x-d*min(age/60,.21)*u*abs(vx)/48,y+r*sin(angle),z+r*cos(angle));
        });
      }
    }
    const blade=id==='xiang',final=kind==='skyblade_final';
    const key=blade?(final?'final':'blade'):id==='min'?'memory':id==='fu'?'fist':
      id==='wei'?'spear':id==='chi'?'blade':'orb';
    const size=final?3.14:blade?1.94:id==='min'||id==='yun'?1.51:id==='wei'?2.94:2.08;
    const length=min(age/60,blade?.18:.26);
    if(!this.low||!blade||final){
      this.path(9,final?.28:blade?.133:.24,c,.84,(v,u)=>{
        v.set(x-vx*length*u/48,y-vy*length*u/48,z+u*.11*sin(u*7+t*16));
      });
    }
    if(blade){
      if(final||!this.low)this.glint(x,y,z,final?.86:.43,0x40dfff,final?.98:.75);
      if(!this.low)this.stamp(id,'trail',x,y,z,2.55,.74,angle,1);
    }
    // Fine moving cores read against the warm paving, even where a textured
    // blade is almost edge-on. Anchor both ends to the simulated trajectory.
    if(!this.reduced&&length>0&&(!this.low||final||!blade)){
      const span=length*.82;
      this.path(6,final?.104:.064,0xfffbe2,.97,(v,u)=>{
        v.set(x-vx*span*u/48,y-vy*span*u/48,z);
      });
    }
    const rot=id==='yun'?t*3:id==='min'?.14*cos(t*9):angle;
    if(blade||id==='chi'||id==='wei'){
      // The tip follows the simulated velocity in X/Z (game height is world Y).
      const speed=max(1,Math.hypot(vx,vy)),dx=vx/speed,dy=vy/speed;
      const roll=id==='chi'?t*14:.39;
      const thickness=size*(blade?.26:id==='chi'?.52:.36);
      for(const q of [roll,roll+PI/2])this.surface(id,key,1,1,.95,(p,u,v)=>{
        const along=(u-.76)*size,cross=(.5-v)*thickness;
        p.set(x+dx*along-dy*cross*cos(q),y+dy*along+dx*cross*cos(q),z+cross*sin(q));
      });
      this.pool(x,z,size*.41,c,.3);
    }else this.stamp(id,key,x,y,z,size,1,rot,id==='yun'||id==='min'?.5:.76);
    if(!this.low&&id!=='xiang')this.pool(x,z,1.08,c,.42);
    return true;
  }
  status(f,tick,x,y,z){
    if(this.ready(f.id)&&(f.id==='sheng'||f.id==='qi')&&(f.shieldUntil>tick||f.counterWallUntil>tick)){
      const a=clamp((max(f.shieldUntil||0,f.counterWallUntil||0)-tick)/10);
      const r=this.reduced?0:tick*.04;
      this.orbit(x,y+.06,z,1.13,color[f.id],.79*a,r,.46);
      if(!f.move){
        const shield=f.id==='sheng';
        this.stamp(f.id,shield?'counter':'rear',x+f.face*.76*fit,y+.94*fit,z,f.face*this.side*1.85*fit,a*.56);
      }
    }
    if(f.immobilizedUntil<=tick||!f.immobilizedUntil)return false;
    const type=f.bindKind,id=type==='roots'?'xuan':type==='metal'?'chi':type==='crystal'?'qi':null;
    if(!id||!this.ready(id))return false;
    const life=f.immobilizedUntil-tick,k=clamp(life/8);
    if(id==='chi')return true; // Cast already has the moving fingers.
    if(id==='qi'){
      this.stamp(id,'cube',x,y+.85*fit,z,1.69*fit,.68*k);
      if(life<10)this.stamp(id,'shards',x,y+1.18,z,3.5-1.4*k,1-k);
    }else{
      this.stamp(id,'cuff',x,y+.58*fit,z,1.42*fit,.94*k);
    }
    return true;
  }
}
