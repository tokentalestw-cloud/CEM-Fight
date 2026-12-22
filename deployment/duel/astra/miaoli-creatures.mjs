// Joint space faces +Z. Gait, windup, contact and recoil are sampled by actors.mjs.
const {sin,cos,PI}=Math, ink=0x282433, gold=0xf5b64e, ivory=0xffefd2;
const sides=[-1,1];
function flower(p,x,y,z,size,a,white){
  for(let j=0;j<5;j++){
    const q=a+j*PI*.4;
    p('round',white?ivory:0xffbe42,x+size*.36*sin(q),y+size*.36*cos(q),z,size*.49,size*.78,size*.24,0,0,-q);
  }
  p('round',white?gold:0xc64e1f,x,y,z+.07*size,size*.29,size*.29,size*.22);
}
export function miniature(b,f,t,step,hit,prep,hurt){
  const id=f.id,p=b.part.bind(b),o=p.bind(null,'round'),q=p.bind(null,'trim');
  const breath=sin(t*3+f.slot)*.034, red=0xdd4534;
  const legs=id==='ml_lion'||id==='ml_cat',lion=id==='ml_lion';
  const angry=f.bossPhase===2;
  b.push(0,breath-.13*prep+.1*hit,hit*.2,.17*hit-.2*hurt-.09*prep);
  function eyes(x,y,z,r){
    for(const s of sides){
      o(ink,s*x,y,z,r,r*1.28,r*.7);
      o(0xffffff,s*x-.015,y+.023,z+.32*r,r*.32,r*.32,r*.21);
      q(ink,s*x,y+r*.78,z,r*1.31,r*.23,.06,0,0,s*(.23+prep*.27));
    }
  }
  if(legs){
    const fur=lion?0xb76b32:angry?0xee913b:0xdca15d, dark=lion?0x603121:0x543428;
    o(fur,0,-.03,-.15,.99,.94,1.54);
    o(lion?0xe5a04e:ivory,0,-.21,.27,.73,.8,.75);
    for(const s of sides){
      for(const a of sides){
        b.push(s*.32,-.15,a*.48-.12,step*s*a*.85-(a===1?.92*hit:0));
        o(fur,0,-.2,0,.38,.7,.41);o(lion?dark:ivory,0,-.61,.09,.39,.28,.5);
        for(let j=-1;j<=1;j++)o(dark,j*.1,-.63,.29,.069,.096,.11);
        b.pop();
      }
      for(let j=0;j<5;j++)o(dark,s*.467,.06+.08*cos(j*3),j*.16-.53,.073,.15,.106);
    }
    for(let j=0;j<10;j++)o(j%2?dark:fur,.36*sin(j*.27+t*4),-.04+j*.1,-.71-.088*j,.18,.24,.24);
    b.push(0,.37+.11*hit,.47,.16*prep-.23*hit,step*.15);
    if(lion)for(let i=0;i<12;i++){
      const a=PI*i/6;
      o(i%2?0x804221:0x975124,.6*cos(a),.58*sin(a),-.12,.43,.41,.65);
      o(gold,.6*cos(a),.58*sin(a),.17,.144,.144,.1);
    }
    o(fur,0,0,0,1.28,1.06,1.08);
    for(const s of sides){
      o(dark,s*.46,.39,-.08,.42,.49,.29);
      o(lion?gold:0xf6b899,s*.46,.42,.01,.25,.29,.14);
      o(ivory,s*.181,-.19,.416,.51,.36,.31);
      for(let j=0;j<3;j++)o(dark,s*(.34+j*.034),.009-.086*j,.39,.186,.049,.084,0,s*.54,-s*.31);
      o(ink,s*.102,.33,.401,.055,.26,.064,0,0,s*.31);
      if(!lion)flower(p,s*.52,-.32,.31,.265,t*.4,true);
    }
    eyes(.234,.041,.476,.166);
    o(ink,0,-.107,.568,.209,.128,.113);
    o(red,0,-.32,.429,.24,.14+.18*hit,.114);
    p('rim',gold,0,-.47,0,1.19,.89,1.13,PI/2);
    p('gem',angry?0xff4422:0x5bccaf,0,.29,.52,.22,.32,.12);
    b.pop();
  }else if(id==='ml_train'){
    q(0x22535b,0,-.28,0,1.16,.48,1.84);
    q(0x286873,0,.36,-.51,1.02,.92,.74);
    q(ink,0,.89,-.51,1.31,.17,1.04);
    p('rod',0x305665,0,.14,.324,.92,1.16,.92,PI/2);
    for(let j=0;j<3;j++)p('rod',gold,0,.14,.28+j*.29,.952,.044,.952,PI/2);
    for(const s of sides){
      q(0xffcd79,s*.53,.54,-.51,.04,.41,.42);
      for(let i=-1;i<=1;i++){
        const a=t*5+hit*3;
        p('rod',ink,s*.52,-.61,i*.57,.61,.24,.61,0,0,PI/2);
        p('rod',red,s*.65,-.61,i*.57,.46,.07,.46,0,0,PI/2);
        q(gold,s*.697,-.61,i*.57,.03,.41,.07,a);
      }
      q(ivory,s*.74,-.61+.15*sin(t*5),.15*cos(t*5),.059,.082,1.29);
    }
    for(let i=-3;i<=3;i++)q(red,i*.15,-.51,.99,.1,.51,.104,-.42);
    eyes(.19,.16,.92,.16);
    p('rod',ink,0,.69,.45,.32,.42,.32);
    p('rod',gold,0,.89,.45,.47,.13,.47);
    for(let i=0;i<4;i++){
      const u=(i*.25+t*.98)%1;
      p('mist',ivory,.13*sin(i+t),1+u,.45-.55*u,.32+u*.54,.29+u*.6,.46+u*.37);
    }
  }else if(id==='ml_sail'){
    o(red,0,-.22,0,1.37,.95,1.13);
    o(0xfcaf59,0,-.36,.35,1.12,.61,.58);
    p('rod',ink,0,.55,-.21,.074,1.83,.074);
    for(let i=0;i<8;i++)q(i%3?ivory:0xd14935,.043*i,1.32-.137*i,-.21+.1*sin(i*.43),.11+.09*i,.146,.061);
    for(const s of sides){
      for(let j=0;j<3;j++)o(red,s*(.51+j*.128),-.61,.32-.34*j,.213,.81,.23,step*s*cos(j*3),0,s*.61);
      b.push(s*.63,-.19,.39,-hit+prep,-s*.39,s*.2);
      o(0xfc6a46,s*.25,.15,.31,.57,.73,.59);
      o(red,s*.04,.39,.36,.24,.44,.28,0,0,s*.4);b.pop();
      o(ivory,s*.27,.07,.43,.32,.37,.25);
    }
    eyes(.27,.07,.555,.137);
  }else if(id==='ml_berry'){
    o(0xc72845,0,.06,0,1.38,1.43,1.24);
    o(0xdc3348,0,-.26,0,1.1,1.07,1.07);
    for(let i=0;i<26;i++){
      const a=i*2.4,h=(i%6)*.176-.47,r=.64-.5*h*h;
      if(cos(a)<.67||h<-.25)o(0xffd27b,sin(a)*r,h,cos(a)*r,.091,.146,.071);
    }
    for(let i=0;i<8;i++)p('gem',i%2?0x548b35:0x87b337,0,.68,0,.44,.13,1.62,.24,i*.8);
    p('rod',0x4a6d37,0,.81,0,.13,.52,.14,0,0,.44);
    for(const s of sides){
      o(0x552638,s*.28,-.75,s*step*.28,.43,.331,.61);
      o(0xef6972,s*.61,-.08,.1+hit*.41,.36,.42,.38,step*s);
    }
    eyes(.248,.05,.57,.195);
    flower(p,.44,.52,.37,.29,.1,true);
  }else{
    b.push(0,sin(t*4)*.14,0,0,step*.3);
    for(let i=0;i<12;i++){
      const a=i*PI/6;
      o(i%2?0xfc9a2d:0xf77522,.285*sin(a),.21,.285*cos(a),.55,1.25,.55);
    }
    for(const s of sides){
      p('rod',ink,0,.2+s*.57,0,.654,.12,.654);
      p('rod',gold,0,.2+s*.5,0,.86,.05,.86);
      flower(p,s*.54,.26,.08,.44,s*t,true);
      q(red,s*.136,-.56,.043,.109,.54,.085,step*.43,0,s*.26+.25*sin(t*4));
    }
    p('rim',gold,0,.89,0,.55,.57,.12);
    eyes(.222,.23,.534,.14);b.pop();
  }
  b.pop();
}
export function localShot(b,p,t,x,y,z){
  if(!p.id?.startsWith('ml_'))return false;
  b.push(x,y,z,t*7,t*3);
  if(p.kind==='berry'){
    b.part('round',0xde2343,0,0,0,.68,.79,.68);
    for(let i=0;i<5;i++)b.part('gem',0x76b538,0,.31,0,.22,.1,.89,.32,i*1.26);
  }else for(let i=0;i<3;i++){
    b.push(0,0,0,0,i*PI/3);flower(b.part.bind(b),0,0,0,.57,t*4,p.kind==='tung');b.pop();
  }
  b.pop();return true;
}
export function localStrike(b,f,t,x,y,z){
  const m=f.move,k=m?.vfxKind;
  if(!k)return;
  const a=(f.age-m.start)/(m.end-m.start);
  if(a<0||a>=1)return;
  b.push(x,y,z,0,f.face>0?0:PI);
  for(let i=0;i<13;i++){
    const u=i/12,r=m.box[1]/48*(1-(1-a)**4),h=sin(PI*a);
    if(k==='snow')flower(b.part.bind(b),r*cos(u*PI*2),.21+h*(1.41+sin(i*6+t)),r*.41*sin(u*PI*2),.44*h,t*6,true);
    else if(k==='steam')b.part('mist',ivory,-u*2,.3+u*.48,cos(i*4)*.63,h,.61*h,h);
    else if(k==='claw')for(let j=0;j<3;j++)b.part('spark',j===1?gold:ivory,r*sin(u*PI),.44+u+j*.16,u*2-1,.15*h,.08,.34,0,(u-.5)*PI);
    else b.part(k==='surf'?'round':'gem',k==='surf'?0x50bcbf:0xb57237,r*u,h*.44,sin(i*3)*.54,.3,h*1.22,.27,0,0,-.65);
  }
  b.pop();
}
