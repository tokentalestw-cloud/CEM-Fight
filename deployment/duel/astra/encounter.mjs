import {fabZoneOutline} from '../training/fab-boss.mjs';

const steel=0x243750, cream=0xfff1c7, gold=0xffae23;
const sides=[-1,1];
const {PI,sin,cos}=Math;

// Restore silhouettes from chapter2/enemies/redraw-* instead of a common
// helmet and visor. Origin is the hip socket, facing local +Z.
export function creature(b,id,t,step,attack,wind=0,flinch=0){
  const p=b.part.bind(b),o=p.bind(null,'round'),box=p.bind(null,'trim'),gem=p.bind(null,'gem');
  const kind=id.slice(4),has=key=>kind.includes(key);
  const leaf=0x78973b,tan=0xc48a4a,brown=0x66412d,ice=0xa6c8ff,red=0xb63120;
  const stone=has('stone'),tree=has('ancient'),cat=has('leopard'),robot=has('android'),wafer=has('wafer');
  const meat=has('meatball'),tea=has('tea'),windSpirit=has('wind'),fairy=has('fairy'),imp=has('imp'),fruit=has('persimmon');
  const crab=has('crab'),fish=has('mudskipper'),bird=has('barbet'),glass=has('chimera');
  const shell=stone?0x8d8971:tree?brown:cat?tan:robot?0xe8dcee:wafer?steel:meat?0xb85419:tea?0x577335:
    imp?0x86763d:windSpirit?0x43b3cf:fairy?0x86bd64:fruit?0xff6e0e:fish?0x737f89:crab?0xae3928:bird?leaf:ice;
  const hover=windSpirit||fairy||bird||fruit||has('kite')||has('drone')||has('noodle');
  const mass=stone||tree||robot?.6:1;
  const lift=hover?.26+.126*sin(t*4):crab||fish?-.31:0;
  const pulse=hover?.078*sin(t*3):.033*step;
  b.push(0,lift-.09*wind+.04*attack,.22*attack-.12*wind-.15*flinch,
    mass*(.17*attack-.16*wind-.26*flinch),.21*(attack-wind),pulse);
  if(has('kite')){
    b.push(0,.3,0,-.23,.32,.18*sin(t*4));
    box(red,0,0,0,1.19,1.19,.096,0,0,PI/4);
    for(const s of sides){
      box(tan,0,0,.067,.067,1.759,.052,0,0,s>0?0:PI/2);
      gem(cream,s*.282,.19,.071,.47,.3,.071,0,0,s*.5);
      o(steel,s*.253,.171,.118,.108,.101,.05);
      for(let j=0;j<7;j++)p('lock',j%2?red:tan,s*(.33+.1*sin(j+t*6)),-.448-j*.105,-j*.174,.185,.52,.103,.99);
    }
    b.pop();
  }else if(has('drone')){
    box(steel,0,0,0,.862,.507,.79);
    o(0x37ddff,0,0,.403,.368,.342,.197);
    for(const s of sides){
      p('rim',steel,.786*s,.106,0,.884,.884,.88,PI/2);
      box(ice,.786*s,.106,0,.825,.057,.113,0,t*28*s);
      p('rod',steel,.253*s,-.261,.38,.218,.781,.213,1.19);
      gem(0xfb7bea,.253*s,-.38,.817,.135,.142,.303);
    }
  }else if(crab||fish||bird||glass){
    p(glass?'gem':'round',shell,0,.03,0,crab?1.47:.785,.7,crab?.92:1.417);
    const front=crab?.27:.568;
    o(bird?0x209fb5:shell,0,.264,front,.675,.597,.64);
    if(bird)gem(gold,0,.224,1.067,.18,.185,.592);
    if(fish||glass){
      for(let j=0;j<6;j++)gem(glass?0x8578cf:tan,0,.42,-.59+j*.193,.237,.997-.062*j,.463,-.65);
      gem(shell,0,.104,-.843,.289,.865,.381,-1.15,0,step*.62);
    }
    for(const s of sides){
      o(gold,s*.21,.32,front+.19,.178,.21,.189);
      o(steel,s*.21,.34,front+.26,.102,.12,.113);
      if(bird){
        b.push(s*.247,.226,0,0,0,s*(.8+.59*sin(t*12)));
        for(let j=0;j<6;j++)gem([0x339942,0xce3b11,0xe6c523,leaf,0x22af92,steel][j],s*.137,.524,.238-.119*j,.257,1.49,.312,-.18*j);
        b.pop();
      }else if(crab){
        for(let j=0;j<4;j++)p('rod',shell,s*.668,-.302,.329-j*.22,.116,.727,.139,step*s,0,s*.781);
        b.push(s*.82,.26+attack*.23+.28*wind,.537+attack*.632-.25*wind,0,0,-s*.47,s<0?1:.59);
        o(0xd95a2d,0,0,0,.66,.54,.54);
        for(const j of sides)p('cone',tan,j*.159,.257,.216,.207,.653,.204,.47,0,-j*.41);
        b.pop();
      }else for(const j of sides)gem(shell,s*.327,-.285,j*.429,.228,.772,.27,s*step*j);
    }
  }else if(has('noodle')){
    for(let j=0;j<22;j++){
      const a=t*4+j*.94;
      p('rim',j%4?cream:tan,.145*sin(a),-.78+j*.074,.174*cos(a),.836-.31*cos(j*.54),.81,.936,1.31,a);
    }
    o(cream,0,.73,.181,.575,.454,.626);
    for(const s of sides){
      gem(red,s*.157,.791,.444,.157,.079,.088,0,0,s*.43);
      p('rod',red,s*.26,.89,0,.044,1.11,.044,.7,0,-s*.45);
    }
  }else{
    const bulky=stone||tree||meat;
    const wide=bulky?1.15:.701;
    p(stone?'trim':'round',shell,0,.141,0,wide,1.021,wide*.923);
    o(imp?steel:fruit?shell:tea||windSpirit||fairy?0xfac9a6:shell,0,.592,.088,.694,.594,.646);
    if(imp||tea)p('cone',tan,0,.958,.077,1.274,.504,1.273,-.09);
    if(imp||fairy||fruit||tree||stone)for(let j=-3;j<=3;j++)gem(leaf,j*.119,.919,-.104,.247,.628,.284,-.34,0,-j*.37);
    if(tea||windSpirit||fairy||cat||robot){
      for(let j=0;j<7;j++)p('panel',j%2?(robot?steel:cream):shell,(j-3)*.116,-.027,-.355,.241,1.246,.111,.58,0,(j-3)*.19);
    }
    if(cat||robot)o(cat?leaf:0xd4ced8,0,.679,-.003,.821,.736,.709);
    if(meat){
      p('rod',cream,0,-.068,0,1.39,.48,1.37);
      for(let j=0;j<13;j++)o(j%2?leaf:tan,sin(j*8)*.52,.444+.073*cos(j),cos(j*8)*.461,.164,.147,.176);
    }
    if(wafer){
      p('rod',steel,.45,.132,.45,1.333,.189,1.353,PI/2);
      for(let j=-5;j<=5;j++)box([ice,0xc29fee,0x42ccde][(j+5)%3],.45+j*.105,.132,.557,.095,1.225*Math.sqrt(1-j*j/35),.02);
    }
    if(tea)p('rod',tan,.586,.173,.279,.084,1.882,.08,0,0,.168);
    for(const s of sides){
      o(imp||robot?0xffeb77:steel,s*.137,.61,.392,.094,.104,.075);
      if(cat){
        p('cone',tan,s*.229,.855,.095,.302,.333,.231);
        for(let j=0;j<5;j++)o(brown,s*.296,.126*j,.195,.131,.098,.112);
      }
      if(!hover){
        p('jogger',tree?brown:stone?shell:steel,s*.238,-.327,0,wide*.338,.812,wide*.389,step*s);
        o(shell,s*.252,-.753,.114-sin(step*s)*.309,wide*.427,.273,.52);
      }
      const lead=s<0, swing=lead?1.35:.73;
      b.push(s*wide*.49,.36,0,-.315-attack*swing+step*s+wind*(lead?.72:-.4),
        s*.24*attack,s*(.366+.44*wind+.28*flinch));
      p(stone?'trim':'sleeve',shell,0,-.227,0,wide*.33,.725,wide*.365);
      o(bulky?shell:steel,0,-.57,.049,wide*.39,.331,wide*.399);
      if(tree||stone)for(let j=-1;j<=1;j++)gem(tree?brown:0xa39a77,j*.129,-.846,0,.139,.651,.207,.23);
      b.pop();
      if(fairy||windSpirit||fruit)for(let j=0;j<4;j++)gem(j%2?shell:cream,s*.619,.248-j*.13,-.209,.28,1.273,.124,-.41,0,s*(1.43+j*.277+.2*sin(t*6)));
    }
  }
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
