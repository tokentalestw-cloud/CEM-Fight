// Local +Z is forward. Share the combat pose clock for windup, contact and recoil.
const {PI,sin,cos}=Math, sides=[-1,1],ink=0x1e2333,gold=0xffb544,ivory=0xfff4db,red=0xbd3025,teal=0x155565;
export function cityCreature(b,f,t,step,hit,prep,hurt){
  const k=f.id,p=b.part.bind(b),o=p.bind(null,'round'),q=p.bind(null,'trim'),c=p.bind(null,'rod');
  const boss=k==='tc_marshal',tea=k==='tc_tea',cap=k==='tc_cap',angry=f.bossPhase===2;
  function eyes(dx,y,z,r){
    for(const s of sides){
      o(ink,s*dx,y,z,r,r*1.3,r*.65);
      o(0xffffff,s*dx-.018,y+.025,z+.3*r,r*.31,r*.31,r*.19);
      q(ink,s*dx,y+r*.82,z,r*1.52,.035,.054,0,0,s*(.24+.3*prep));
    }
  }
  b.push(0,.035*sin(t*4+f.slot)-prep*.12+hit*.07,hit*.22,.21*hit-.23*hurt-.09*prep);
  if(k==='tc_egret'){
    o(ivory,0,-.02,-.07,.63,.72,1.16,.25);
    c(ivory,0,.39,.24,.26,.83,.26,.32);
    o(ivory,0,.77,.38,.57,.54,.68);
    p('cone',gold,0,.68,1,.24,.84,.21,PI/2);
    for(const s of sides){
      o(ink,s*.19,.8,.61,.1,.13,.12);
      o(0xffe672,s*.19,.82,.665,.04,.04,.04);
      c(ink,.135*s,-.55,.02,.07,.7,.07,step*s);
      o(gold,.135*s,-.86,.12-step*s*.33,.17,.09,.34);
      b.push(.18*s,.03,0,0,.76*s*hit,s*(.31+.4*sin(t*7)+prep));
      for(let j=0;j<6;j++)o(j===5?teal:j>2?0xaedddf:ivory,s*(.68-j*.05),.22-.09*j,.16-.125*j,1.36-j*.09,.21,.26,0,-.25*s,.25*s);
      b.pop();
    }
  }else if(k==='tc_mask'){
    b.push(0,.14*sin(t*3),0,0,.26*sin(t*2),step*.28);
    for(const s of sides){
      for(let j=0;j<4;j++)p('gem',j%2?gold:0x386fb8,.59*s,.48-.23*j,-.1,.28,.78,.22,0,0,s*(-.6+j*.42));
      p('gem',gold,.67*s,-.48,.03,.11,.48,.09,0,0,s*sin(t*6)*.25);
    }
    o(0x243960,0,.18,0,1.28,1.57,.72);
    o(ivory,0,.17,.15,1.18,1.47,.59);
    for(const s of sides){
      o(ink,.249*s,.19,.4,.38,.156,.16,0,0,s*.33);
      p('light',0x55edff,.232*s,.19,.486,.11,.096,.05);
      p('gem',0x326bc0,.25*s,-.024,.411,.106,.276,.064,0,0,s*-.3);
    }
    p('gem',gold,0,.62,.41,.31,.5,.15);
    o(red,0,-.246,.394,.24,.08+hit*.27,.067);b.pop();
  }else{
    const cloth=boss?red:tea?0xd49260:cap?0xf4d397:teal;
    for(const s of sides){
      c(cloth,.21*s,-.522,0,.24,.53,.27,step*s);
      o(cap?0x76412d:ink,.21*s,-.764,.06-step*s*.27,.36,.29,.49);
      const a=s*.3*step+.81*prep-hit*1.4;
      b.push((boss?.6:.46)*s,.061,0,a,0,s*(.31+.26*prep));
      c(cloth,0,-.12,0,.25,.41,.25);
      c(gold,0,-.263,0,.264,.088,.264);
      o(boss?ink:ivory,0,-.375,.046,.32,.315,.342);
      if(boss||(!cap&&!tea&&s===1)){
        c(ink,0,-.189,.265,.071,.91,.071,.34);
        o(boss?gold:red,0,.228,.42,boss?.288:.36,boss?.29:.36,boss?.295:.11);
        if(!boss)o(ivory,0,.228,.48,.24,.24,.026);
      }
      b.pop();
    }
    if(tea){
      c(0xe6a764,0,.128,0,1.012,1.26,1.012);
      for(let j=0;j<11;j++)o(0x452736,.419*sin(j*.571),-.329+.061*sin(j*16),.419*cos(j*.571),.194,.194,.194);
      c(ivory,0,.763,0,1.128,.126,1.128);
      c(teal,0,.82,0,1.033,.078,1.033);
      c(red,.157,1.012,0,.139,.521,.139,0,0,-.33);
      eyes(.213,.289,.463,.144);
    }else if(cap){
      o(ivory,0,.084,0,1.23,1.38,1.05);
      o(0xd35133,0,.772,0,1.93,.961,1.74);
      o(0xffc899,0,.54,0,1.81,.27,1.68);
      for(let j=0;j<9;j++)o(ivory,.748*sin(j*.698),1.007+.057*sin(j*4),.672*cos(j*.698),.269,.153,.279);
      o(ivory,0,1.238,0,.525,.09,.49);eyes(.243,.162,.49,.163);
    }else if(boss){
      o(angry?0xa92a15:0x263751,0,-.03,0,1.21,1.12,.86);
      for(const s of sides){
        q(gold,s*.537,.246,0,.52,.21,.7,0,0,s*.22);
        p('cone',red,s*.425,.74,-.209,.342,.986,.36,-.45,0,-s*.67);
        p('gem',gold,s*.386,.924,0,.245,.71,.262,0,0,-s*.58);
        o(red,s*.385,.472,.303,.225,.44,.19);
      }
      o(0x902723,0,.511,.15,.87,.83,.732);
      eyes(.168,.49,.481,.146);
      c(gold,0,.863,.04,1.035,.155,.971);
      p('gem',angry?0xff5824:teal,0,1,.223,.46,.636,.422);
      c(red,0,-.162,.581,.954,.64,.954,PI/2);
      for(const z of [.319,.88])c(gold,0,-.162,z,1,.078,1,PI/2);
      c(ivory,0,-.162,.924,.864,.039,.864,PI/2);
      c(red,0,-.162,.951,.294,.039,.294,PI/2);
      for(let j=0;j<12;j++)o(ink,.382*sin(j*PI/6),-.162+.382*cos(j*PI/6),.95,.049,.049,.05);
    }else{
      o(teal,0,-.064,0,.94,1,.775);
      q(gold,0,-.086,.362,.063,.434,.069);
      c(gold,0,.487,.014,.984,.612,.984,PI/2);
      c(ivory,0,.487,.339,.864,.053,.864,PI/2);
      eyes(.176,.444,.371,.119);
      q(ink,.058,.626,.379,.046,.245,.04,0,0,-.54);
      c(teal,0,.978,0,1.119,.289,.978);
      c(gold,0,.88,0,1.126,.062,.991);
      o(ink,0,.844,.307,1.088,.089,.845);
      p('gem',gold,0,1,.482,.247,.182,.076);
    }
  }
  b.pop();
}
export function cityShot(b,p,t,x,y,z){
  if(!p.id?.startsWith('tc_'))return false;
  b.push(x,y,z,0,PI/2);
  if(p.kind==='pearl'){
    b.part('round',0x492035,0,0,0,.66,.66,.66);
    b.part('round',ivory,.12,.19,.24,.113,.113,.113);
  }else if(p.kind==='wing'){
    for(const s of sides)b.part('gem',0xbffbf6,0,0,-.18,.88,.12,.31,0,s*.81);
  }else{
    for(let j=0;j<3;j++){
      const w=.83-.19*j;
      b.part('rim',p.kind==='drum'?gold:0x93e4ff,0,0,j*.14,w,w,.1,0,0,t*3);
    }
  }
  b.pop();return true;
}
export function cityStrike(b,f,t,x,y,z){
  const m=f.move,k=m?.vfxKind;
  if(!k)return;
  const a=(f.age-m.start)/(m.end-m.start);
  if(a<0||a>=1)return;
  const burst=k==='spores'||k==='festival',r=m.box[1]/48*(1-(1-a)**4),h=sin(PI*a);
  b.push(x,y,z,0,f.face>0?0:PI);
  for(let i=0;i<18;i++){
    const u=i/18,theta=u*2*PI;
    if(burst)b.part(k==='spores'?'round':'gem',i%2?gold:k==='spores'?ivory:red,r*cos(theta),.13+h*(.61+sin(i*7+t)*.53),r*.394*sin(theta),.23*h,(k==='spores'?.23:.97)*h,.23*h,t,0,theta);
    else b.part(k==='baton'?'spark':'trim',i%2?gold:ivory,r*u,.58+h*sin(u*PI),sin(i*5)*.54,.26*h,.13*h,.043,0,t*3,i);
  }
  b.pop();
}
