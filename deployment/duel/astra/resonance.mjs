// Alpha masks in the same batch as weapon strokes. Generate once per game,
// independently of device resolution. White pixels can take any skill colour.
const {PI,sin,cos,abs,max,min,exp}=Math,tau=2*PI;
const seals={fu:4,sheng:5,xiang:6,qi:7,xuan:8,chi:9,min:10,wei:11,yun:12};
const sat=x=>min(1,max(0,x));
const line=(v,w)=>max(0,1-abs(v)/w);
function mask(cell,x,y){
  const r=Math.hypot(x,y),a=Math.atan2(y,x);
  if(cell===0)return max(0,1-r*r)**3;
  if(cell===1)return .55*exp(-6*y*y)+.67*exp(-150*y*y);
  if(cell===2){ // A tapered, directional danger lane with chevrons.
    const v=x-.19*(1-abs(y));
    return .32+.54*line(abs(y)-.94,.07)+.61*line(x-.94,.09)
      +.51*line(v-.45,.08)+.3*line(v-.14,.06);
  }
  if(cell===14){ // pencil of light and its fine, uneven parallel filaments
    const u=(y+1)*.5;
    return (1-u*u)*(.43*exp(-x*x*6)+.7*exp(-x*x*168)
      +.34*line(abs(x)-.34,.035)*sat(.65+sin(y*6+x*17)));
  }
  if(r>=.99)return 0;
  if(cell===3){
    const crest=r-.78+.033*sin(9*a+3*r)+.012*cos(21*a);
    return line(crest,.045)+.53*line(crest+.081,.19)*(.65+.35*cos(13*a));
  }
  if(cell===13)return line(r-.84,.063)+.93*line(r-.69,.035)*sat(cos(a*4)*3);
  // Different radial profiles: flare, shield plates, swept edges, facets,
  // leaves, spinning vanes, echo, forks, and molecule bonds.
  let v;
  switch(cell){
    case 4:v=line(r-.59-.22*sin(5*a-6*r),.111);break;
    case 5:v=line(r-.72,.144)*sat(9*cos(4*a));break;
    case 6:v=line(sin(1.5*a-2.7*r),.2)*sat((r-.38)*2.2);break;
    case 7:v=line(r*cos((a+PI*3.5)%(PI/3)-PI/6)-.62,.054);break;
    case 8:v=line(r-.58-.18*cos(a*7),.074);break;
    case 9:v=line(cos(8*a-4*r),.44)*sat((r-.53)*5);break;
    case 10:v=line(r-.55-.115*sin(2*a+6*r),.04)+line(r-.74,.033);break;
    case 11:v=line(r-.62-.19*Math.asin(sin(7*a))*.64,.069);break;
    case 12:v=line(Math.hypot(r-.7,.26*sin(3*a))-.112,.04)+line(r-.7,.027);break;
    default:return 0;
  }
  return .92*line(r-.87,.028)+.83*line(r-.94,.025)*sat(4*cos(6*a))
    +.46*line(r-.73,.22)+v*sat((r-.31)*6)*sat((.91-r)*8);
}
export function brushPixels(){
  const data=new Uint8Array(512*512*4).fill(255);
  for(let y=0;y<512;y++)for(let x=0;x<512;x++){
    const cell=(x>>7)+4*(y>>7);
    data[(y*512+x)*4+3]=Math.round(255*sat(mask(cell,((x%128)-63.5)/64,((y%128)-63.5)/64)));
  }
  return data;
}

// All four corners are in world coordinates so marks stay attached to the
// floor even at the rear of the arena, on jumps, and for the opposite team.
export function imprint(art,cell,x,z,rx,rz,angle,color,alpha){
  const l=art.ink;
  if(alpha<.012||l.n>=l.max)return;
  const c=cos(angle),s=sin(angle),i=l.n++*4;
  for(let j=0;j<4;j++){
    const u=Number(j===1||j===2),v=Number(j>=2);
    const dx=rx*(2*u-1),dz=rz*(2*v-1);
    l.vertex(i+j,x+dx*c-dz*s,.052,z+dx*s+dz*c,
      ((cell%4)+.01+.98*u)/4,((cell>>2)+.01+.98*v)/4,color,alpha);
  }
}

export function danger(art,f,age,x,z){
  const m=f.move;
  if(!m?.box||!f.enemyArt||!f.hp||age>=m.start||m.start<10||m.spawnDecoy||
     m.projectile?.pulse===0||m.projectiles?.some(p=>p.pulse===0)||m.barrierTicks)return;
  const [lo,hi,depth]=m.box;
  if(hi<=lo||depth<=0)return;
  const t=sat(age/m.start),d=f.face;
  const r=(hi-lo)/96,w=depth/96;
  const center=x+d*(lo+hi)/96;
  imprint(art,2,center,z,d*r,w,0,0x8f0617,.64);
  imprint(art,2,center-d*r*(1-t),z,d*r*t,w*.93,0,0xff4820,.61+.38*t);
}

export function channel(art,id,i,x,z,d,age,m,c,opacity){
  const pre=sat(age/max(m.start,1)),t=age-m.start;
  const focus=sat(1-max(t,0)/(i===2?24:11))*pre*opacity;
  if(focus<.02)return;
  const r=(i===2?1.96:1.23)*(.66+.34*pre+.5*sat(t/13));
  const a=art.reduced?0:d*age*.042;
  art.pool(x,z,r*1.28,0x160f32,.57*focus);
  imprint(art,seals[id],x,z,r,r,a,c,focus);
  if(i===2&&!art.low)imprint(art,seals[id],x,z,r*.81,r*.81,-a,0xfff5d1,.72*focus);
  if(t>=0||art.reduced)return;
  // Stream in from the perimeter and converge on the casting hand.
  const n=i===2?3:1;
  for(let j=0;j<n;j++){
    const phase=pre*3+j*tau/n;
    art.path(art.low?7:13,.108,c,focus,(p,u)=>{
      const q=phase+u*d*1.87,dist=r*(1-u);
      p.set(x+d*.47*u+cos(q)*dist,.06+u*u*pre*1.12,z+sin(q)*dist);
    });
  }
}

export function pillar(art,x,y,z,height,r,c,opacity){
  const l=art.ink;
  if(l.n>=l.max||opacity<.02||art.reduced)return;
  const i=l.n++*4,m=art.right;
  for(let j=0;j<4;j++){
    const u=Number(j===1||j===2),v=Number(j>=2);
    const dx=r*(2*u-1);
    l.vertex(i+j,x+m[0]*dx,y+height*v,z+m[2]*dx,.503+.244*u,.753+.244*v,c,opacity);
  }
}

export function landing(art,p,x,y,z,c){
  if(!p.vz||p.vz>=0||p.delay>0||y<0)return;
  const time=-y/p.vz*48,final=p.kind==='skyblade_final';
  if(time>.46)return;
  const cx=x+p.vx*time/48,t=sat(1-time/.46);
  const radius=(final?1.14:.64)*(1.41-.61*t);
  imprint(art,13,cx,z,radius,radius,0,c,.26+.56*t);
  art.pool(cx,z,radius,c,t*.65);
  if(final&&t>.35)pillar(art,cx,.04,z,1.8*t,.54,c,t*.79);
}
