// Read-only overlays. Timing, travel distance and lifetime come from the combat snapshots.
const {sin,cos,PI}=Math;
export function halo(b,f,t,tick,x,y,z){
  const id=f.id,face=f.face;
  if(f.shieldUntil>tick||f.counterWallUntil>tick){
    b.part('mist',0xffdb58,x,y+1,z,2.15,2.68,2.06);
    for(let i=0;i<6;i++){
      const a=i*PI/3+t;
      b.part('gem',id==='qi'?0xae67ff:0xffdb4e,x+sin(a),y+1,z+cos(a),.38,1.67,.25,0,a);
    }
  }
  if(f.burnUntil>tick)for(let j=0;j<6;j++){
    b.part('spark',j%2?0xff9c09:0xff4110,x+.35*cos(j),y+.42+((j+t*6)%1),z+.35*sin(j),.14,.47,.13);
  }
  if(f.immobilizedUntil>tick){
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      if(f.bindKind==='roots'){
        b.part('rod',0x478b21,x+.4*sin(a),y+.57,z+.4*cos(a),.13,1.22,.12,.39,a);
        b.part('gem',0x82f442,x+.5*sin(a),y+.89,z+.5*cos(a),.21,.53,.19,.74,a);
      }else b.part('gem',f.bindKind==='crystal'?0xae40ee:f.bindKind==='metal'?0xffac37:0x5bdbff,
        x+.47*sin(a),y+.49,z+.47*cos(a),.42,1.68+sin(a)*.55,.37,.24,a);
    }
  }
  if(!f.move||!/^Skill/.test(f.state))return;
  const k=Math.min(1,f.age/Math.max(1,f.move.start),Math.max(0,(f.move.end-f.age)/8));
  if(!k)return;
  for(let j=0;j<7;j++){
    const a=t*6+j*PI*2/7,r=k*(.58+.13*sin(t*4));
    if(id==='yun'||id==='min'){
      const c=id==='yun'?0xff5486:0x24fff9;
      b.part(id==='min'?'light':'ball',c,x+r*cos(a)+face*.48,y+1.38+r*sin(a),z+r*sin(2*a),.17,.21,id==='min'?.04:.17,t,a);
    }else if(id==='chi'||id==='qi'){
      b.part('gem',id==='chi'?0xffb838:0xa441fa,x+1.27*sin(a),y+.65+sin(j+t)*.27,z+cos(a),.25,k*1.28,.32,.39,a);
    }else if(id==='xuan'){
      b.part('gem',0x99ef51,x+.71*sin(a),y+(a%2),z+.75*cos(a),.13,.31,.15,t,a);
    }else if(id==='sheng'){
      b.part('box',0x858952,x+face*.91,y+k*j*.28,z,.18,.24,1.26);
    }else if(id==='wei'){
      b.part('spark',0xffea27,x+.61*sin(a),y+1,z+.57*cos(a),.092,k*1.23,.089,a,0,a);
    }
  }
}

export function castObject(b,p,t,x,y,z,c){
  b.push(x,y,z,0,p.vx<0?PI:0);
  switch(p.kind){
    case 'thorn_field':
      for(let j=-5;j<=5;j++){
        b.part('cone',0x45832e,j*.22,0,sin(j)*.6,.36,.95+sin(j+t*3)*.28,.44,0,0,.44*sin(j));
        b.part('gem',0xa3ed47,j*.22,.19,sin(j)*.6,.33,.46,.13,.5);
      }
      break;
    case 'memory_echo':
      for(let j=0;j<4;j++){
        b.part('light',0x41e4ed,-j*.25,sin(j+t*5)*.27,cos(j+t*5)*.27,.53,.38,.04,t,j*.6);
      }
      break;
    case 'storm_bolt':
    case 'lightning_spear':
      b.push(0,0,0,0,0,p.kind==='storm_bolt'?-PI/2:0);
      for(let j=0;j<6;j++)b.part('light',j%2?0xffea25:0xfffbb0,-j*.34,0,0,.51,.092,.09,0,0,j%2?.73:-.73);
      b.pop();
      break;
    case 'magnetic_blade':
      b.part('ring',0xffc029,0,0,0,.44,.44,.73,t);
      for(let i=0;i<3;i++)b.part('gem',0xffcf40,0,0,0,.25,1.31,.18,t,0,i*PI/3+t*12);
      break;
    case 'molecular_orb':
      b.part('ball',0xff6ca4,0,0,0,.52,.52,.52);
      for(let i=0;i<3;i++)b.part('ring',0xffcfec,0,0,0,.63,.36,.6,i,t+i);
      break;
    case 'flame_fist':
      b.part('ball',0xff4f0c,0,0,0,.89,.82,.85);
      for(let j=0;j<4;j++)b.part('spark',0xffcc28,-.61,.29-j*.19,0,1.74,.245,.21);
      break;
    default:
      b.part('spark',c,0,0,0,.88,.48,.44,t*7);
  }
  b.part('mist',c,0,0,0,1.31,.85,.85);
  b.pop();
}
