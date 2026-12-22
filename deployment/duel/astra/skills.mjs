// Read-only overlays. Timing, travel distance and lifetime come from the combat snapshots.
const {sin,cos,PI}=Math;
export function halo(b,f,t,tick,x,y,z,authored=false,bound=false){
  const id=f.id,face=f.face;
  if(!(authored&&(id==='sheng'||id==='qi'))&&(f.shieldUntil>tick||f.counterWallUntil>tick)){
    b.part('mist',0xffdb58,x,y+1,z,2.15,2.68,2.06);
    for(let i=0;i<6;i++){
      const a=i*PI/3+t;
      b.part('gem',id==='qi'?0xae67ff:0xffdb4e,x+sin(a),y+1,z+cos(a),.38,1.67,.25,0,a);
    }
  }
  if(f.burnUntil>tick)for(let j=0;j<6;j++){
    b.part('spark',j%2?0xff9c09:0xff4110,x+.35*cos(j),y+.42+((j+t*6)%1),z+.35*sin(j),.14,.47,.13);
  }
  if(!bound&&f.immobilizedUntil>tick){
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      if(f.bindKind==='roots'){
        b.part('rod',0x478b21,x+.4*sin(a),y+.57,z+.4*cos(a),.13,1.22,.12,.39,a);
        b.part('gem',0x82f442,x+.5*sin(a),y+.89,z+.5*cos(a),.21,.53,.19,.74,a);
      }else b.part('gem',f.bindKind==='crystal'?0xae40ee:f.bindKind==='metal'?0xffac37:0x5bdbff,
        x+.47*sin(a),y+.49,z+.47*cos(a),.42,1.68+sin(a)*.55,.37,.24,a);
    }
  }
  if(authored||!f.move||!/^Skill/.test(f.state))return;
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

// Chapter two special attacks use the same sources as the damage resolver.
// A crystal shard and a semiconductor disc share a flight profile, not art.
export function districtShot(b,p,t,x,y,z){
  const phase=t*9,kind=p.kind;
  if(!p.id?.startsWith('ch2_'))return false;
  const part=b.part.bind(b);
  b.push(x,y,z,0,p.vx<0?PI:0);
  switch(kind){
    case 'claw_wave':case 'wind_blade':
      for(let i=-6;i<=6;i++){
        const a=i*.196;
        part('spark',kind==='claw_wave'?0xff805d:p.id.includes('kite')?0xffcd69:0x92ffea,
          .71*cos(a)-.5,.71*sin(a),0,.24-.019*Math.abs(i),.331,.092,0,0,a);
      }
      break;
    case 'mud_glob':
      part('round',0x885133,0,0,0,.741,.684,.701);
      for(let i=1;i<5;i++)part('ball',0xba724a,-i*.2,sin(phase+i)*.21,0,.34/i,.34/i,.34/i);
      break;
    case 'persimmon_disc':
      part('round',0xfe6f0d,0,0,0,.85,.52,.865,phase);
      for(let i=0;i<4;i++)part('gem',0xb0cf18,0,.25*cos(phase),.25*sin(phase),.15,.09,.73,phase,i*PI/4);
      break;
    case 'prism_feather':case 'tea_wave':case 'blossom_orb':
      for(let i=0;i<7;i++){
        const a=i*PI*2/7+phase,feather=kind==='prism_feather';
        const c=feather?[0x1359da,0x0abf67,0xdc241c,0xf8c125][i%4]:kind==='tea_wave'?0x9bca26:0xffecfb;
        part('gem',c,feather?i*.165-.49:cos(a)*.31,feather?.079*sin(i):sin(a)*.31,0,.358,.611,.133,0,0,feather?.71:a-PI/2);
      }
      part('spark',0xffbc21,0,0,0,.249,.256,.22);
      break;
    case 'drone_bolt':case 'laser_beam':{
      const d=kind==='laser_beam'?2.23:.95;
      part('light',0xffbfee,-d*.31,0,0,d,.08,.096);
      part('mist',0xb837ff,-d*.31,0,0,d*1.18,.47,.51);
      part('spark',0xff7ad4,0,0,0,.78,.196,.205);
      break;
    }
    case 'wafer_disc':
      if(p.id.includes('chimera')){
        part('gem',0x829aff,0,0,0,1.49,.477,.451,phase);
        part('spark',0xbfeaff,0,.081,.085,1.314,.186,.17,phase);
      }else{
        b.push(0,0,0,.31+cos(phase)*.393,phase,.47);
        part('rod',0x6981c4,0,0,0,1.06,.072,1.06);
        part('ring',0x77fbff,0,0,0,.54,.54,.8,PI/2);
        for(let i=-3;i<=3;i++)for(const s of [-1,1])part('light',i%2?0xefb7fb:0x8ef3ff,
          i*.129,s*.04,0,.014,.012,Math.sqrt(1-(i*.26)**2));
        b.pop();
      }
      break;
    default:b.pop();return false;
  }
  b.pop();return true;
}

export function districtCast(b,f,t,x,y,z){
  const m=f.move;
  if(!m)return;
  const k=Math.max(0,Math.min(1,f.age/m.start,(m.end-f.age)/9));
  const reach=m.box[1]/48,kind=m.vfxKind;
  if(!k)return;
  b.push(x,y,z,0,f.face===1?0:PI);
  if(kind==='root_spike'||kind==='ground_shockwave'){
    for(let j=0;j<8;j++){
      const h=Math.max(.01,Math.min(k,(f.age-m.start+8-j)/5)),u=j/8;
      b.part(kind==='root_spike'?'cone':'gem',kind==='root_spike'?0x94652f:0x696561,u*reach,.44*h,.35*cos(j*3),.397,h*1.59,.48,0,0,-.37);
    }
  }else if(kind==='heal_wave'||kind==='crystal_shield'||kind==='storm_cataclysm'){
    for(let j=0;j<8;j++){
      const a=j*PI/4+t*3;
      b.part('gem',kind==='heal_wave'?0x58ef96:0xb9acff,k*cos(a),.93+.44*sin(a*2),k*sin(a),.197,.71*k,.179);
    }
  }else if(kind==='noodle_snare'){
    for(let j=0;j<19;j++)b.part('round',0xffdf99,reach*k*j/19,.51+.2*sin(j*.66+t*8),0,.35,.103,.13,0,0,.52*cos(j*.66+t*8));
  }else if(/slash|cyclone/.test(kind)){
    for(let j=-6;j<=6;j++)b.part('spark',kind==='shadow_slash'?0xc1a1ff:0x8de8ff,
      k*reach*(.82-j*j*.011),1+j*.135,0,.144,.401,.071,0,0,j*.194);
  }
  b.pop();
}
