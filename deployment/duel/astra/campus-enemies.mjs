// First chapter. All poses are read from the same 60 Hz move and hit windows
// as the classic campaign. No visual timer spawns a projectile or deals damage.
import {portrait} from './sculpt.mjs';
import {cart} from './encounter.mjs';
import {bicycle,cell,paper} from './lab-effects.mjs';
const sides=[-1,1],{PI,sin,cos}=Math;
const ink=0x191928,white=0xf9fcff,steel=0x565c70,skin=0xfab995;
const outfits={
  ch2_boss_zephyr_x:[0x232331,0xd7def3,0x272630,0x9997a4],
  hy:[white,0x9584c4,0x292636,0x36201c],
  george:[0xe6d6c6,0xd4c1ad,0x3d3d48,0xdfdcd5],
  tr:[0x232131,0x00665e,0x282638,0x19131b],
  bike_admin:[0x9eafcf,0xa9b8d2,0x292e42,ink],
  strange_person:[0x544d3f,0x262324,0x51566a,0x302324]
};
export const campusHuman=id=>Object.hasOwn(outfits,id);

function professor(b,t,strike,run){
  const p=b.part.bind(b),hair=0x36201c;
  p('professor',white,0,0,0,.69,.79,.665);
  p('round',hair,0,.144,-.097,.778,.77,.757);
  for(const s of sides){
    p('round',skin,s*.325,-.025,0,.101,.174,.115);
    p('lock',hair,s*.33,.04,.069,.117,.624,.194,.159,s*.21,s*.096);
  }
  for(let i=-4;i<=4;i++){
    const x=i*.073;
    p('lock',i%2?hair:0x4b3027,x,.326-.007*i*i,.257-x*x*1.53,.151,.336+.04*cos(i),.168,-.34,x*2,.18);
  }
  p('round',hair,0,-.052,-.407,.287,.308,.32);
  // Secondary motion follows the transfer of weight into the throwing hand.
  b.push(0,-.08,-.414,.49+.53*strike+.29*run+.077*sin(t*5),-.54);
  p('rod',ink,0,-.134,0,.227,.115,.224);
  for(let i=-2;i<=2;i++)p('lock',i%2?hair:0x573027,i*.055,-.608,0,.233,1.15-.055*i*i,.244,.23,0,-i*.067);
  b.pop();
}

export function campusActor(b,f,t,{step,phase,run,hit,down,stride,wind,strike,flinch=0,follow=0,age=f.age??0}){
  const {id,move:m,face=1}=f;
  const executive=id==='ch2_boss_zephyr_x';
  const hy=id==='hy',tr=id==='tr',geo=id==='george',admin=id==='bike_admin',stray=id==='strange_person';
  const [coat,shirt,pants,hair]=outfits[id];
  const p=b.part.bind(b),box=p.bind(null,'trim'),orb=p.bind(null,'round');
  const breath=.022*sin(3*t+(f.slot??0));
  const lean=breath-.32*flinch+(geo?.04:run?.15:admin?.04+.56*wind-.19*strike:
    (stray?.11:.02)+strike*(stray?.39:.25)-wind*.15+.08*follow);

  if(geo){
    cart(b,phase);
    box(0x2c3239,0,.14,-.359,1,.98,.167);
    p('rim',ink,0,.178,.54,.56,.56,.56,-.75);
    for(const s of sides){
      orb(pants,s*.172,-.021,.286,.32,.308,.691);
      orb(pants,s*.17,-.235,.566,.26,.52,.27);

    }
  }else for(const s of sides){
    const knee=run?.93*Math.max(0,-s*cos(phase)):.16+wind*.22;
    b.push(s*.127,0,s*.051,-s*stride-.52*knee,0,s*.145);
    p('jogger',pants,0,-.202,0,.288,.518,.308);
    if(!tr&&!executive)box(pants,s*.119,-.234,0,.094,.195,.199);
    b.push(0,-.406,0,knee);
    p('jogger',pants,0,-.188,0,.225,.468,.243);
    p('shoe',hy?0x46415d:stray?0xbfaf9a:ink,0,-.413,.055,.228,.183,.425,-knee*.4);
    box(hy||stray?white:ink,0,-.487,.058,.23,.045,.407);
    if(hy)for(let j=0;j<3;j++)box(white,0,-.373,.112+j*.04,.148,.035,.023,.45);
    b.pop();b.pop();
  }
  const twist=geo?0:(strike-wind)*(stray?.75:.51)-step*.31+.24*flinch+.144*follow;
  b.push(0,0,0,lean,twist);
  orb(pants,0,.05,0,.565,.293,.412);
  p('coat',coat,0,.415,0,.603,.705,.446);
  box(shirt,0,.431,.196,.306,.566,.071);
  p('rod',ink,0,.14,0,.596,.087,.473);
  box(steel,0,.143,.248,.116,.069,.022);
  p('neck',skin,0,.773,0,.211,.252,.22);
  if(hy){
    for(let j=0;j<14;j++)orb(0x6a5a92,.103*sin(j*2.61),.247+j*.029,.235,.035,.042,.01);
    for(const s of sides){
      for(let j=0;j<3;j++)p('rod',j===1?0x86fff0:steel,s*(.168+j*.044),.13,.221-j*.035,.041,.133,.041);
      b.push(s*.155,.236,-.121,.18+.4*Math.abs(step)+strike*.68,0,s*.19);
      p('panel',white,0,-.392,0,.401,.915,.139);
      p('panel',0xe3e9f6,s*.125,-.366,.117,.131,.842,.286,.03,0,.06*s);
      b.pop();
    }
    box(white,.192,.457,.212,.13,.118,.035);
    for(let i=0;i<3;i++)box(i===2?0x675494:ink,.16+i*.03,.543,.217,.017,.09,.024);
  }
  if(executive){
    // Original fab director with suit, tie, lapel pin, cuffs and badge.
    box(0x752136,0,.483,.245,.059,.441,.033);
    box(0x8c2642,0,.688,.253,.091,.091,.046,0,0,PI/4);
    for(const s of sides){
      box(coat,s*.123,.256,.223,.222,.519,.069,0,.37*s,.18*s);
      box(0x363545,s*.128,.537,.244,.112,.413,.042,0,.32*s,-.392*s);
      box(coat,s*.175,.054,-.131,.323,.45,.148,.09,0,s*.18);
    }
    orb(0xedb35c,.174,.554,.282,.053,.053,.018);
    for(let j=0;j<3;j++)orb(0xb09360,0,.12+j*.084,.271,.029,.029,.018);
  }
  if(geo)for(let j=0;j<7;j++)p('rod',0x985856,0,.216+.067*j,0,.607,.011,.486);
  for(const s of sides){
    box(coat,s*.172,.502,.205,.101,.445,.071,0,.24*s,.271*s);
    box(hy?0xe8eaf1:coat,s*.113,.661,.222,.093,.243,.064,0,.19*s,-.516*s);
    if(admin){
      box(steel,s*.144,.462,.238,.155,.131,.033);
      box(ink,s*.205,.732,.031,.175,.057,.149);
    }
    if(stray)box(0x363024,s*.175,.327,.213,.15,.154,.059);
  }
  if(admin){box(ink,0,.442,.252,.019,.51,.02);box(white,0,.275,.265,.105,.135,.021)}
  b.push(0,1.015+.009*sin(t*4),0,-lean*.65,-twist*.82-face*.38,0,.604);
  if(hy)professor(b,t,strike,Math.abs(step));
  else {
    portrait(b,id,hair,shirt,tr,t,{hurt:hit,down,focus:m,slot:f.slot});
    if(executive){
      for(let j=-3;j<=3;j++)p('lock',0xbcbac0,j*.091,.4,.07,.196,.67,.196,1.24,j*.13,-.45);
      for(const s of sides)box(0x383441,.137*s,.014,.363,.2,.081,.022,0,.397*s);
    }
    if(admin){
      orb(0x262d48,0,.367,-.027,.909,.587,.912);
      box(ink,0,.277,.427,.761,.071,.522,-.084);
    }
    if(stray)for(let i=-3;i<=3;i++)p('lock',hair,.095*i,.18,.34-.013*i*i,.15,.56,.19,-.21,i*.12,-.25);
    if(geo&&m)orb(0x5f2c23,0,-.155,.307,.152,.133,.052);
  }
  b.pop();
  for(const s of sides){
    const lead=s===-1,reach=lead?strike:0;
    const raise=.37*flinch+breath+(geo?.756:admin&&m?.748+strike:tr&&lead?1.09+.506*strike:
      lead?.17+step*.63+1.49*reach-.55*wind-.17*follow:.08-step*.63-.54*strike);
    const bend=geo?.617:admin&&m?.54:tr&&lead?.5*(1-strike):lead?.26+.87*wind-.16*reach:
      hy?.89+wind*.41:stray?.16:1.12;
    b.push(s*.307,.648,0,-raise,0,s*(geo?.049:.178+wind*.31));
    p('sleeve',coat,0,-.137,0,.216,.393,.239);
    b.push(0,-.305,0,-bend);
    p('sleeve',geo||admin?skin:coat,0,-.132,0,.172,.34,.187);
    p('rod',hy?0xd9e3f6:steel,0,-.272,0,.17,.05,.17);
    if(executive)box(white,0,-.298,0,.16,.05,.173);
    orb(skin,0,-.361,0,.164,.206,.17);
    if(hy&&!lead)paper(b,0,-.45,.082,.74);
    if(hy&&lead&&(!m||age<m.start))cell(b,0,-.467,.063,m?.vfxKind==='battery',.53);
    if(tr&&lead){
      b.push(0,-.39,0,raise+bend,0,-s*.178);
      box(steel,0,.054,0,.13,.137,.43);
      p('rod',0x0bd6f0,0,-.149,.021,.158,.326,.166);
      p('rod',white,0,-.126,.021,.162,.069,.17);
      p('cone',0x74eaff,0,.054,.282,.157,.259,.144,PI/2);
      b.pop();
    }
    if(admin&&lead&&!m){
      p('rim',ink,0,-.505,0,.187,.326,.146,0,PI/2);
      box(ink,0,-.578,0,.101,.069,.262);
    }
    b.pop();b.pop();
  }
  b.pop();
  if(admin&&m&&age<m.start)bicycle(b,0,-.52+.28*wind,.804,PI/2,0,true);
}
