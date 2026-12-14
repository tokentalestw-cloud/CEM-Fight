// The visible bodies use the engine projectile coordinates; no extra hit area.
const {sin,cos,PI}=Math;
const ink=0x24374d,metal=0x9fbbce,cyan=0x15e4f7;

export function cell(b,x,y,z,long,size=1,spin=0){
  b.push(x,y,z,0,spin,spin*.6-.59,size);
  b.part('rod',long?0x089ebe:metal,0,0,0,long?.37:.557,long?.947:.117,long?.37:.557);
  for(const s of [-1,1]){
    b.part('rod',0xe6eff9,0,s*(long?.469:.06),0,long?.301:.45,.025,long?.301:.45);
    b.part('rim',cyan,0,s*(long?.347:.074),0,long?.368:.462,long?.368:.462,.4,PI/2);
  }
  if(long)b.part('rod',metal,0,.504,0,.168,.06,.168);
  else for(const s of [-1,1])b.part('trim',ink,0,.079,0,s>0?.067:.24,.017,s>0?.24:.067);
  b.pop();
}

export function paper(b,x,y,z,scale,angle=0){
  b.push(x,y,z,-.24,.44*sin(angle),angle,scale);
  b.part('box',0xfffaf0,0,0,0,.481,.631,.023);
  for(const s of [-1,1]){
    for(let i=0;i<6;i++)b.part('box',i===3?0xb62229:ink,i===5?-.076:0,.19-i*.066,s*.014,
      i===5?.217:.382,i===0?.027:.014,.008);
    b.part('rim',0xd12a37,.105,-.137,s*.019,.176,.201,.193);
    b.part('box',0xb51827,.121,.244,s*.023,.183,.027,.008,0,0,.189);
  }
  b.pop();
}

function graph(b,x,y,z,k,t){
  b.push(x,y,z,0,0,0,k);
  b.part('mist',0x007f9c,0,0,0,2.9,2.31,.29);
  for(const s of [-1,1]){
    b.part('light',cyan,0,s*.865,0,2.36,.025,.026);
    b.part('light',cyan,s*1.17,0,0,.024,1.74,.026);
  }
  // Forward and reverse potential sweeps with separated redox peaks.
  for(let line=0;line<2;line++){
    let ax,ay;
    for(let i=0;i<=52;i++){
      const a=2*PI*i/52,dx=cos(a),dy=sin(a);
      const px=dx*1.07,py=line?dx*.37+dy*.31:
        dx*.26+dy*(.14+.54*Math.exp(-((dx-Math.sign(dy)*.37)**2)*22));
      if(i)b.part('light',line?0xffe148:0x48ffff,(px+ax)*.5,(py+ay)*.5,0,
        Math.hypot(px-ax,py-ay)+.014,.036,.035,0,0,Math.atan2(py-ay,px-ax));
      if(i===Math.floor(t*65)%52)b.part('spark',0xffffff,px,py,0,.169,.169,.11);
      ax=px;ay=py;
    }
  }
  b.pop();
}
export function bicycle(b,x,y,z,yaw,angle,locked){
  b.push(x,y,z,0,yaw,angle);
  for(const s of [-1,1]){
    b.part('rim',ink,s*.551,0,0,.762,.762,.77);
    b.part('rim',metal,s*.551,0,0,.681,.681,.68);
    for(let j=0;j<6;j++)b.part('box',metal,s*.551,0,0,.682,.012,.011,0,0,j*PI/6);
    b.part('rod',0xb32726,s*.274,.154,0,.057,.644,.055,0,0,s*1.07);
    b.part('rod',ink,s*.51,.306,0,.04,.609,.04,0,0,s*.14);
  }
  b.part('box',0xc0392f,0,.309,0,1,.061,.054);
  b.part('trim',ink,-.45,.587,0,.285,.089,.155);
  b.part('rod',ink,.452,.6,0,.052,.472,.055,PI/2);
  if(locked){
    b.part('rim',ink,.271,.214,0,.24,.24,.267,PI/2);
    b.part('trim',0xfacc39,.267,.147,.12,.156,.153,.088);
  }
  b.pop();
}
export function labProjectile(b,p,t,x,y,z){
  const angle=t*8;
  switch(p.kind){
    case 'coincell':case 'cell18650':cell(b,x,y,z,p.kind==='cell18650',1,angle);break;
    case 'paper':
      for(let j=-1;j<=1;j++)paper(b,x+j*.235,y+j*.17,z+j*.137,.95,sin(angle)*.64-j*.59);
      break;
    case 'cvcurve':graph(b,x,y,z,1.2,t);break;
    case 'bicycle':bicycle(b,x,y,z,0,t*6,false);break;
    default:return false;
  }
  return true;
}
export function labCast(b,f,t,x,y,z){
  const m=f.move;
  if(!m)return;
  const k=Math.min(1,f.age/m.start,(m.end-f.age)/7);
  if(k<=0)return;
  const kind=m.vfxKind;
  b.push(x,y,z,0,f.face===1?0:PI);
  if(kind==='paper'){
    for(let j=0;j<6;j++){
      const a=t*8+j*PI/3;
      paper(b,-.37+.67*cos(a),1.23+.877*sin(a),.43*cos(a),k*.756,a);
    }
  }else if(kind==='cvcurve'){
    if(f.age<m.windows[2][0])graph(b,1.35,1.52,0,k,t);
    for(let j=0;j<4;j++)cell(b,cos(t*7+j*1.57),1.31+sin(t*7+j*1.57),-.439,false,.45*k,t*8);
  }else if(kind==='battery'||kind==='coincell'||kind==='cell18650'){
    if(f.age<m.start||!m.projectiles)cell(b,.794*k,1.57,.148,kind==='cell18650',k,t*9);
  }else if(kind==='shout'||kind==='industry-freeze'){
    const ice=kind==='industry-freeze',c=ice?0x7feaff:0xffcb4c;
    const distance=m.box[1]/48;
    const progress=Math.max(0,Math.min(1,(f.age-m.start+3)/5));
    const h=ice?1.34:1.56;
    b.part('mist',c,.64,h,0,.61*k,.62*k,.62*k);
    if(progress)for(let j=0;j<5;j++){
      const a=1-j*.174,r=(.16+.78*a)*progress;
      b.part(ice?'gem':'ring',c,.6+(distance-.6)*progress*a,h,0,r*k,r*k,ice?.77:.92,0,PI/2);
      if(ice)b.part('mist',c,.56+progress*distance*.43,h,0,progress*distance,.29*k,.45*k);
    }
  }
  b.pop();
}
