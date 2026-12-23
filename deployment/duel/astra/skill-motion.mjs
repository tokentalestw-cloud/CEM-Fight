// Frame-driven ornaments, sampled directly in combat space. Keep the centre
// of the lane clear. No per-ability timers or extra meshes/materials.
const {PI,cos,sin,min,max}=Math,turn=2*PI;
const sides=[-1,1],sat=v=>max(0,min(v,1)),out=u=>1-(1-sat(u))**3;
const edge={fu:0xffe997,sheng:0xffffb8,xiang:0xbffbff,qi:0xffdcff,
  xuan:0xe3ff9c,chi:0xffecad,min:0xc2ffff,wei:0xfff8cb,yun:0xffdbec};

// Pair a soft, coloured wake with a narrow moving crest. Both occupy the
// existing brush batch, including the low-detail path.
function plume(art,id,c,w,a,trace){
  art.path(art.low?8:16,w,c,a,trace);
  if(!art.low)art.path(10,w*.24,edge[id],a*.82,trace);
}

export function windup(art,id,i,x,y,z,d,c,pre){
  if(art.reduced||pre<.03)return;
  const span=(i===2?1.66:1.08),r=span*(1.14-.78*pre),a=.85*pre;
  const b=art.solids;
  for(const s of sides){
    if(id==='fu'||id==='wei'){
      if(id==='wei')art.bolt(x-d*r,y+.17,z+s*r,d*(r+.58),.82,-s*r,pre*.2,a);
      else plume(art,id,c,.14,a,(p,u)=>{
        const v=1-u,angle=u*3+pre*4;
        p.set(x+d*(.63-v*r*1.87),y+.98+sin(angle)*v*r,z+s*v*r*(.85+.36*cos(angle)));
      });
    }else if(id==='xiang'){
      plume(art,id,c,.088,a,(p,u)=>{
        const h=i===2?3.5:1.12;
        p.set(x+d*(u-.41),y+h*(.15+.85*pre)+s*(i===1?1:.28)*(1-u)*r,z+s*(1-u)*r);
      });
    }else if(id==='sheng'){
      // Dust gathers into the two edges of the braced shield.
      art.path(9,.155,c,a,(p,u)=>p.set(x+d*(.85-r*(1-u)),y+.08+.65*u*u,z+s*(.54+r*(1-u))));
    }else if(id==='qi'||id==='chi'){
      for(let j=0;j<(art.low?2:4);j++){
        const t=j*.72+pre*(id==='qi'?.64:2.2),size=pre*.28;
        b?.part('gem',j%2?edge[id]:c,x+d*.44+s*r*cos(t),y+.33+.35*j,z+s*r*sin(t),size,size*(id==='qi'?1.85:.6),size,0,t,s*(.5-pre));
      }
    }else if(id==='xuan'){
      art.path(12,.093,c,a,(p,u)=>p.set(x+d*(u-.34),y+.04+u*u*pre,z+s*(1-u)*r*(1+.38*sin(u*8))));
    }else if(id==='min'){
      art.surface(id,'memory',2,1,.64*a,(p,u,v)=>p.set(x+d*(.84-.43*u),y+.71+pre*.64-v*.68,z+s*(r+u*.54)));
    }else if(id==='yun'){
      const t=pre*4;
      art.stamp(id,'orb',x+s*cos(t)*r,y+1+s*.5*sin(t),z+s*r*sin(t),.41,a);
    }
  }
}

// Use actual window boundaries (including delayed pulses), not an elapsed
// wall clock: hit-stop, replay and online snapshots retain the same phase.
export function pulseAge(move,age){
  let start=move.start;
  if(move.windows)for(const w of move.windows)if(w[0]<=age)start=w[0];
  return age-start;
}
export function release(art,f,i,x,y,z,c,a,opacity){
  if(art.reduced||opacity<.03)return;
  const {id,face:d,move:m}=f,b=art.solids,big=i===2;
  const beat=pulseAge(m,a+m.start),u=out((beat+1)/13),phase=a*.084;
  const strength=(1-sat(beat/(big?21:14)))*opacity;
  const reach=m.box[1]/48;
  if(id==='fu'||id==='wei'&&!big){
    // Split the wake around the shoulders instead of hiding the attacker.
    const dash=id==='wei'?i===0:i===1;
    for(const s of sides)plume(art,id,c,dash?.24:.16,strength,(p,v)=>{
      const tail=1-v;
      p.set(x+d*(.66-tail*(dash?3.1:1.63)*u),y+.72+v*.34+.16*sin(v*5+phase+s),
        z+s*(.32+u*tail*.81+.22*sin(v*5+phase)));
    });
  }else if(id==='sheng'){
    // A curved rib cage folds forward around the shield. Brace stays
    // vertical for a parry. The fortress folds down on its second beat.
    const drop=big?sat((a-m.windows[1][0]+m.start+5)/5):0;
    const lift=big?1.5*(1-drop)*out(a/11):0;
    const cx=x+d*(.76+.48*drop),w=(big?1.68:i===1?1.22:.87)*(.71+.29*u);
    const ht=(big?1.23:.91)*opacity;
    for(const sign of sides){
      plume(art,id,c,.135,opacity,(p,v)=>{
        const zOff=sign*w*v;
        p.set(cx+d*(.22-.45*v*v),y+.91+lift+ht*(.96-.41*v*v),z+zOff);
      });
      if(b)for(let j=1;j<=3;j++){
        const f=j/3,xx=cx+d*(.16-.44*f*f),zz=z+sign*w*f;
        b.part('gem',j===3?0x657135:0xc1af68,xx,y+.89+lift,zz,.16,ht*(2.16-.83*f*f),.21,-sign*.18,0,0);
        b.part('spark',edge[id],xx-.08*d,y+.93+lift,zz,.11,ht*(1.39-.42*f),.058,-sign*.18);
      }
    }
    if(i===1)return;
    const slam=big&&a>=m.windows[1][0]-m.start;
    if(big&&!slam)return;
    const centre=x+d*(slam?1.1:.74),speed=slam?2.78:1.51;
    for(const s of sides){
      plume(art,id,c,.18,strength,(p,v)=>{
        const theta=v*(slam?2.68:1.56);
        p.set(centre+d*speed*u*cos(theta),.08+.34*sin(v*PI)*(1-u),z+s*speed*.74*u*sin(theta));
      });
      if(b)for(let j=0;j<(art.low?3:6);j++){
        const theta=(j+.3)*.43,h=strength*(.19+.34*sin(beat*.23+j)**2);
        b.part('gem',j%2?0x937857:0xd1aa6c,centre+d*speed*u*cos(theta),h*.31,z+s*.71*speed*u*sin(theta),.26*h,h,h*.83,theta,phase,s*h);
      }
    }
  }else if(id==='xiang'){
    if(!big)return;
    const k=sat((m.activeEnd-m.start-a)/18)*opacity;
    // The summoning fan hangs above the shoulder, opening between salvos.
    for(const s of sides)plume(art,id,c,.134,k*.84,(p,v)=>{
      const angle=v*1.99+.12;
      p.set(x+d*(v-.5),y+3.73-.83*cos(angle),z+s*(1.53+.18*cos(phase*3))*sin(angle));
    });
  }else if(id==='qi'){
    const cx=i===0?x+d*reach*.57:x;
    const shatter=i===1?m.windows[1][0]-m.start:big?17:10;
    const v=sat((a-shatter)/13);
    if(v>0&&v<1&&b)for(let j=0;j<(art.low?8:19);j++){
      const theta=j*2.4,r=(big?2.06:1.47)*(.72+.86*v);
      const size=(.22+.12*cos(j*7))*(1-v);
      b.part('gem',j%3?c:edge[id],cx+cos(theta)*r,.21+(1.48+.71*sin(j*5))*sin(PI*v),z+sin(theta)*r,size,size*2.7,size,theta+v*6,theta,v*5);
    }
  }else if(id==='chi'){
    const cx=x+d*reach*.57,grab=i===1;
    // Brass and steel plates orbit on different planes, then converge
    // onto the fist before the actual delayed throw resolves.
    const drop=big?sat((a-m.followup.delay+5)/5):0;
    const count=art.low?4:8;
    if(b)for(let j=0;j<count;j++){
      const t=turn*j/count+phase*(grab?-2.23:1.78);
      const r=big?1.82-drop*1.04:grab?2.66-1.82*u:.92;
      const px=cx+r*cos(t),pz=z+r*sin(t)*.77,py=.93+.41*sin(t*2)+(big?1.05-drop*1.21:0);
      const size=(big?1.11:.85)*opacity;
      b.part('gem',j%2?0xbc631c:0xffbd38,px,py,pz,.31*size,.1*size,size,.43,-t,.73);
      b.part('spark',0xffefbe,px,py+.055,pz,.107*size,.05*size,size,.43,-t,.73);
      art.pool(px,pz,.47,0x984718,.43*opacity);
    }
    if(big&&drop===0)return;
    const k=big?sat((a-m.followup.delay+5)/12):u;
    for(const s of sides)plume(art,id,c,.133,opacity*(1-k*.58),(p,v)=>{
      const radius=grab?2.65*(1-k*.72):big?2.45*k:.7+k*.51;
      const angle=2.79*v+phase*(grab?-2:1);
      p.set(cx+s*radius*cos(angle),.08+(1-v)*(grab?.93:1.5)*(1-k*.79),z+s*radius*.69*sin(angle));
    });
  }else if(id==='min'&&i!==1){
    // A fan of loose holographic pages unfolds from the spine. New pages
    // lift on each echo while the previous projection travels downrange.
    const n=big?5:3;
    for(let j=0;j<n;j++){
      const side=j-(n-1)/2,t=side*.57+phase;
      const k=sat((beat+2-Math.abs(side)*1.17)/10);
      const px=x+d*(.37+1.63*k+.32*cos(t)),pz=z+side*(.49+.37*k);
      const py=y+1.14+.76*sin(k*PI)+.26*cos(t);
      const alpha=opacity*(1-k*.76);
      art.surface(id,'memory',3,1,alpha,(p,v,h)=>{
        p.set(px+d*(.35*h+.27*sin(v*PI)),py+.87*(.5-h)+.16*sin(t+v*3),pz+.75*(v-.5));
      });
      art.path(6,.086,c,alpha,(p,v)=>p.set(px-d*.82*v,py-.63*v*v,pz-.32*v*side));
    }
  }else if(id==='min'){
    // Reversed trails retract to the actual rewind destination.
    for(const s of sides)plume(art,id,c,.096,strength,(p,v)=>{
      const angle=5*v-phase*3;
      p.set(x+s*(1.7-u)*cos(angle),y+.19+v*1.61,z+s*(1.7-u)*sin(angle));
    });
  }else if(id==='wei'&&big){
    for(let j=0;j<m.projectiles.length;j++){
      const dt=a+m.start-m.windows[j][0];
      if(dt<0||dt>=12)continue;
      const px=x+d*m.projectiles[j].offset/48;
      for(const s of sides){
        const scale=.61+out(dt/9);
        art.bolt(px,2.47,z,.36*d,-2.31,s*scale,phase,.89*opacity*(1-dt/12));
        art.pool(px,z+s*scale,.76,c,opacity*.64);
      }
    }
  }else if(id==='yun'&&i!==0){
    const cx=big?x:x+d*reach*.57;
    const r=moleculeRadius(m,a,big);
    for(let j=0;j<6;j++){
      const t=j*turn/6+phase*2;
      art.path(3,.045,edge[id],opacity*.83,(p,v)=>{
        const angle=t+v*turn/6;
        p.set(cx+r*cos(angle),.82+.55*cos(angle*2),z+r*sin(angle));
      });
    }
  }
}
export function moleculeRadius(m,a,big){
  if(!big)return 1.47;
  const split=m.windows[1][0]-m.start;
  return a<split?2.45-1.68*sat(a/split):.77+2.03*out((a-split)/9);
}

// Pooled contact bursts emit only after confirmed hits. The ballistic arc
// fans out on the far side of the target to keep the local fighter visible.
export function contact(art,h,c){
  if(art.reduced||h.life<=.06)return;
  const {x,y,z,id,life,face:d,big}=h;
  const k=1-life,n=art.low?3:big?9:5;
  const distance=(big?2.42:1.61)*out(k);
  for(let j=0;j<n;j++){
    const theta=j*2.4,side=sin(theta),jump=.79+.57*cos(theta);
    const r=distance*(.74+.25*sin(j*5));
    const dx=d*(.34+.31*cos(j*4))*r,dz=r*side;
    const px=x+dx,py=max(.07,y+jump*r-1.56*k*k),pz=z+dz;
    if(id==='xuan'||id==='qi'||id==='chi'||id==='yun'){
      const scale=(big?.22:.156)*life;
      art.solids?.part(id==='yun'?'round':'gem',j%3?c:edge[id],px,py,pz,scale,scale*(id==='yun'?1:2.51),scale*(id==='xuan'?.25:1),theta+k*7,theta,d*k*6);
    }
    if(id==='wei'&&j<2&&!art.low)art.bolt(x,y,z,dx,py-y,dz,k,life);
    else art.path(4,.043+.053*life,j%2?edge[id]:c,life,(p,u)=>{
      const v=.43+u*.57;
      p.set(x+dx*v,max(.07,y+jump*r*v-1.56*k*k*v*v),z+dz*v);
    });
  }
}
