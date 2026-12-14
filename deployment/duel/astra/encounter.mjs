import {fabZoneOutline} from '../training/fab-boss.mjs';

const steel=0x243750, cream=0xfff1c7, gold=0xffae23;
const sides=[-1,1];
const {PI,sin,cos}=Math;

// Shared creature rigs. Shell, legs, mouth, crest, tail and wing variants move independently.
export function creature(b,id,t,step,attack){
  const part=b.part.bind(b),ball=part.bind(null,'ball'),box=part.bind(null,'box');
  const mechanical=/android|drone|wafer|zephyr/.test(id);
  const wing=/barbet|fairy|kite|wind|chimera/.test(id);
  const hover=wing||/drone|wafer|zephyr/.test(id);
  const rock=/guardian|sentinel|ancient|zephyr/.test(id);
  const fruit=/meatball|persimmon|noodle|tea/.test(id);
  const crab=id.includes('crab'), fish=id.includes('mudskipper'), cat=id.includes('leopard');
  const shell=mechanical?0x94b6d6:rock?0x546c62:crab?0xdd3a19:fish?0x4c907f:cat?0xe48a18:
    /imp|tea/.test(id)?0x528632:fruit?0xce6523:/fairy|chimera/.test(id)?0xddace5:0x39a0c9;
  const accent=id.includes('zephyr')?0xfe3771:mechanical?0x09e2ff:wing?0x99fff7:gold;
  b.push(0,hover?.35+.14*sin(4*t):crab||fish?-.31:0,.12*attack);
  if(rock)box(shell,0,.1,0,1,1.07,.78);
  else ball(shell,0,.03,0,1.17,fruit?1.2:.87,.87);
  ball(steel,0,.18,.353,.85,.36,.18);
  for(const s of sides){
    part('light',accent,.17*s,.19,.448,.17,.077,.06,0,0,s*.18);
    if(!hover){
      b.push(s*.24,-.23,0,-s*step);
      part('rod',steel,0,-.28,0,.27,.55,.24);
      box(shell,0,-.58,.09,.37,.25,.43);
      b.pop();
    }
    b.push(s*.55,.21,0,-attack*1.29+step*.42,0,s*(.38+attack*.58));
    (rock?box:ball)(shell,0,-.23,0,.35,.71,.41);
    ball(steel,0,-.5,.09,rock?.51:.32,.35,.37);
    if(crab||rock)for(const j of sides)part('cone',shell,j*.12,-.47,.37,.29,.64,.22,1.55,0,j*.48);
    b.pop();
    if(wing){
      b.push(s*.32,.25,0,0,0,-s*(1.36+.58*sin(11*t)));
      for(let i=0;i<4;i++)part('gem',i%2?accent:shell,0,.76-i*.09,-i*.17,.22,1.51,.48,-i*.13);
      b.pop();
    }
    if(mechanical){
      part('rod',steel,s*.64,.42,0,.3,.73,.34,PI/2);
      part('light',accent,s*.64,.42,.37,.22,.18,.05);
      if(hover)part('cone',accent,s*.64,-.7,0,.25,.5+.15*sin(t*13),.28,PI);
    }
    if(cat||id.includes('chimera'))part('cone',shell,s*.31,.58,0,.31,.5,.22);
    if(crab||fish)ball(cream,s*.26,.39,.16,.225,.225,.225);
    if(id.includes('ancient')||id.includes('imp')){
      part('rod',0x754421,s*.36,.64,0,.23,.94,.21,0,0,-s*.37);
      ball(0x7fb83a,s*.52,1.07,0,.73,.54,.53);
    }
  }
  if(id.includes('wafer')||id.includes('zephyr')){
    for(let j=0;j<4;j++)part('gem',accent,1.06*sin(t*3+j*PI/2),.64,1.06*cos(t*3+j*PI/2),.18,.63,.23);
    part('ring',accent,0,.88,0,.87,.87,.95,PI/2);
  }
  if(fruit){
    part('rod',cream,0,.52,0,.93,.165,.93);
    if(id.includes('noodle'))for(let i=-2;i<=2;i++)part('rod',gold,i*.115,.26,.44,.07,.69,.077,0,0,.13*sin(i+5*t));
    else part('gem',0x4ca548,0,.741,0,.33,.53,.22,0,0,.77);
  }
  if(fish||cat)part('cone',shell,0,.09,-.61,.33,.95,.35,-1.3,0,.3*sin(6*t));
  b.pop();
}

export function cart(b,phase){
  b.part('trim',0x118488,0,-.42,.06,1.46,.56,2.23);
  b.part('trim',steel,0,-.517,1.196,1.375,.239,.151);
  b.part('trim',0x162437,0,-.372,1.202,.719,.256,.091);
  b.part('round',0x18868c,0,-.098,.789,1.412,.409,.91);
  b.part('box',cream,0,-.18,.86,1.38,.37,.66);
  for(const s of sides){
    b.part('round',steel,s*.49,-.21,1.19,.303,.303,.119);
    b.part('round',0xffffaf,s*.49,-.21,1.241,.209,.209,.097);
    for(const j of sides){
      b.part('rod',0x182132,s*.71,-.61,j*.667,.62,.24,.62,0,0,PI/2);
      b.part('rod',steel,s*.821,-.61,j*.667,.436,.032,.436,0,0,PI/2);
      b.part('rim',cream,s*.84,-.61,j*.667,.386,.386,.386,0,PI/2);
      b.part('box',cream,s*.84,-.61,j*.667,.05,.28,.28,phase);
    }
  }
}

export function factoryWarnings(b,game){
  const encounter=game.fabEncounter;
  if(!encounter?.attack)return;
  const a=encounter.attack,rem=a.hitAt-game.tick;
  for(const zone of a.zones){
    const path=fabZoneOutline(zone);
    for(let i=0;i<path.length;i++){
      const [x,z]=path[i],[nx,nz]=path[(i+1)%path.length];
      b.part('light',rem<10?0xff270c:0xffab24,(x+nx-960)/96,.06,(z+nz-740)/96,
        Math.hypot(nx-x,nz-z)/48+.02,.09,.055,0,-Math.atan2(nz-z,nx-x));
    }
    const x=(zone.x-480)/48,z=(zone.y-370)/48;
    b.part('mist',0xf42338,x,.11,z,zone.rx/23,.3,zone.ry/23);
    if(a.kind==='wafer')b.part('rod',0x59d8fc,x,.29+Math.max(0,rem)*.043,z,1.2,.066,1.2,.3,game.tick*.15);
    else if(rem<=0)b.part('mist',0xffb33e,x,1,z,zone.rx/24,2.56,zone.ry/24);
  }
}
