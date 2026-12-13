import {creature,cart} from "./encounter.mjs";
const ink=0x11182b, pants=0x243250, steel=0x455772, white=0xf2f2e7, skin=0xffbb88, gold=0xffb522;
const palette={xiang:0x087afa,fu:0xff6814,sheng:0x799240,wei:0xffcb18,yun:0xf85379,xuan:0x79b941,chi:0xd89632,min:0x12c2cd,qi:0xa04fef,hy:0xa51e3d,bike_admin:0x709bc4};
export const tone=id=>palette[id]??0xc84556;
const sides=[-1,1],sat=x=>Math.min(1,Math.max(0,x));
const smooth=x=>sat(x)**2*(3-2*sat(x));
const {sin,cos,PI}=Math;

function animal(b,squirrel,step,strike){
  const c=squirrel?0xaa5525:0xd58439;
  b.part('ball',c,0,.53,0,.58,.56,1.1);
  b.part('ball',c,0,.75,.45+strike*.18,.64,.66,.59);
  b.part('ball',white,0,.64,.71,.43,.25,.36);
  b.part('ball',ink,0,.69,.86,.16,.12,.15);
  for(const s of sides){
    b.part('cone',c,s*.19,1.06,.46,.22,.38,.2,0,0,-s*.22);
    b.part('ball',ink,s*.14,.81,.7,.1,.12,.08);
    for(const j of sides){
      b.part('rod',c,s*.16,.29,j*.31,.17,.5,.17,step*s*j);
      b.part('ball',white,s*.16,.09,j*.31-sin(step*s*j)*.24,.22,.17,.27);
    }
  }
  b.part('ball',c,0,.9,-.58,squirrel?.6:.16,squirrel?1.4:.8,squirrel?.67:.17,-.36,0,step*.21);
}

// Local +Z is forward. Rotation is always relative to the parent joint.
export function actor(b,f,t,x,y,z,yaw){
  const {state='',id,age=0,move:m}=f;
  const c=tone(id),enemy=!!f.enemyArt,animalId=/squirrel|dog/.exec(f.enemyArt??id);
  const girl=['xuan','chi','yun','wei','tr'].includes(id);
  const suit=id==='sheng'||id==='xuan'?0x394431:id==='min'||id==='yun'||id==='chi'?white:ink;
  const hair=id==='hy'||id==='george'?0xbcc4cf:girl?0x39222b:0x19162a;
  const sword=id==='xiang'||id==='wei',tank=id==='sheng';
  const run=/Run|Walk|Turn/.test(state), jump=/Jump|AirAttack/.test(state);
  const guard=state.startsWith('Guard'), hit=/Hit|Launch|GuardBreak/.test(state);
  const down=state==='GetUp'?1-smooth(age/14):state==='Knockdown'||state==='Defeat'||f.hp===0?1:0;
  const phase=(f.walkPhase??t*5)*1.72;
  const step=run?sin(phase)*(state==='Walk'?.52:.83):0;
  const prep=m?smooth(age/Math.max(m.start,1)):0;
  const contact=m?smooth((age-m.start+2)/Math.max(3,Math.min(7,m.activeEnd-m.start+2))):0;
  const recover=m?smooth((age-m.activeEnd)/Math.max(1,m.end-m.activeEnd)):0;
  const pulse=m?.windows?.find(([start])=>age<start+5);
  const recoil=pulse&&pulse[0]!==m.start?sin(PI*sat((age-pulse[0]+7)/9))*.87:0;
  const wind=prep*(1-contact)*(1-recover)+recoil, strike=contact*(1-recover)*(1-recoil);
  const reverse=state==='Attack2'||state==='Skill2'?-1:1;
  const slash=(wind-strike)*reverse, tumble=state==='Launch'||state==='AirHit'&&f.knock;
  const dodging=state==='Dodge';
  const roll=tumble?-(.45+smooth(age/22)*PI*2):down?-PI/2*down:dodging?PI*2*smooth(age/15):0;
  const tuck=dodging?sin(PI*age/15)**2:0;
  const lift=animalId?.52:.91, size=animalId?1:enemy?Math.min(1.26,f.visualScale||1):id==='hy'?1.18:1;
  const crouch=/Landing|JumpStart/.test(state)?.17:guard?.09:0;
  // Lower the pelvis as the feet spread. The support leg extends to the floor.
  const stride=step+.11+strike*.3;
  const hip=lift+.024-(animalId?.26:.57)*down-crouch*.45-.045*wind
    -(animalId?0:.77*(1-cos(stride)))+.09*tuck;
  b.push(x,y+hip*size,z,roll,yaw,0,size);
  if(id.startsWith('ch2_')){
    creature(b,id,t,step,strike);b.pop();return;
  }
  if(id==='george')cart(b,phase);
  if(animalId){
    b.push(0,-.48,0);animal(b,animalId[0]==='squirrel',step,strike);b.pop();b.pop();return;
  }
  const part=b.part.bind(b),box=part.bind(null,'box'),ball=part.bind(null,'ball'),rod=part.bind(null,'rod');
  const lean=hit?-.36:guard?.13:run?.18:jump?.12: .03+.29*strike-.12*wind+.64*tuck;
  if(id!=="george")for(const s of sides){
    const flex=run?Math.max(0,-s*cos(phase))*.96:jump?s===1?1:.53:crouch*4+wind*.38+1.45*tuck;
    b.push(s*.155,0,s*.062,-s*stride-.53*flex-.79*tuck,0,s*.115);
    rod(pants,0,-.208,0,.263,.462,.28);
    box(steel,0,-.29,0,.252,.075,.25);
    b.push(0,-.407,0,.11+flex);
    rod(ink,0,-.18,0,.205,.41,.22);
    ball(steel,0,0,.07,.255,.23,.22);
    rod(c,0,-.285,0,.226,.07,.228);
    b.push(0,-.33,0,s*stride-.11-.47*flex);
    box(suit,0,-.048,.068,.24,.19,.39);
    box(white,0,-.127,.073,.249,.074,.414);
    box(c,0,-.068,.242,.237,.079,.073);
    b.pop();b.pop();b.pop();
  }
  b.push(0,0,0,lean,slash*.78-step*.29,hit?.14:0);
  const breath=.014*sin(t*3+f.slot);
  ball(pants,0,.06,0,.63,.35,.42);
  rod(suit,0,.405+breath,0,tank?.78:.63,.7,.445,PI);
  rod(ink,0,.14,0,.677,.099,.48);
  box(gold,0,.14,.236,.115,.076,.038);
  box(id==='xiang'?white:steel,0,.447,.207,.2,.49,.045);
  ball(c,0,.707+breath,-.081,.806,.289,.622);
  rod(skin,0,.812,0,.258,.29,.263);
  for(const s of sides){
    box(c,s*.162,.493,.19,.071,.5,.059,0,s*.25,-s*.16);
    box(white,s*.073,.457,-.228,.043,.268,.033,0,0,-s*.53);
    if(!tank){
      const tail=id==='xiang'||id==='qi'||id==='min'?.61:.26;
      b.push(s*.206,.22,-.147,.22+Math.abs(step)*.51+.075*sin(t*5+s),0,s*.16);
      box(suit,0,-tail*.5,0,.28,tail,.103);
      box(c,0,-tail+.03,0,.291,.074,.116);
      b.pop();
    }
    if(tank)box(0x938448,s*.157,.44,.21,.24,.26,.115);
  }
  box(white,0,.34,-.229,.277,.039,.04);
  // The head sits directly over the collar, counter-rotating against the shoulder.
  b.push(0,1.094+breath,0,-lean*.68,-slash*.54+step*.22);
  ball(skin,0,.016,0,.671,.73,.648);
  ball(hair,0,.167,-.068,.783,.677,.745);
  for(let j=-2;j<=2;j++){
    part('cone',hair,j*.128,.235,.235-.023*j*j,.24,.45-.04*Math.abs(j),.264,2.95,0,-.38);
    if(!girl)part('cone',hair,j*.127,.388,-.094,.266,.378,.28,-.96,0,-j*.34);
  }
  for(const s of sides){
    ball(skin,s*.326,0,-.002,.117,.198,.13);
    if(girl)ball(hair,s*.274,-.17,-.175,.25,1.15,.36,-.17);
    if(!girl||id==='yun'){
      b.push(s*.139,.022,.29,0,s*.37);
      box(ink,0,.079,0,.238,.023,.044);
      box(ink,0,-.068,0,.209,.015,.041);
      for(const j of sides)box(ink,j*.11,.005,0,.018,.15,.045,0,0,-j*.09);
      box(0xffd6ad,0,0,0,.203,.125,.029);
      b.pop();
      box(ink,s*.244,.04,.15,.056,.045,.315,0,s*.48);
    }
    box(ink,s*.126,.018,.331,.059,.094,.03);
    box(white,s*.125-.014,.043,.349,.022,.025,.012);
    box(hair,s*.139,.122,.313,.159,.032,.033,0,s*.32,s*.19);
    if(id==='xiang'||id==='chi'){
      rod(ink,s*.36,0,0,.243,.114,.243,0,0,PI/2);
      rod(c,s*.417,0,0,.166,.051,.166,0,0,PI/2);
    }
  }
  if(!girl||id==="yun")box(ink,0,.048,.331,.086,.022,.02);
  box(0x7c4239,0,-.133,.301,.102,.018,.016);
  if(id==='xuan'||id==='bike_admin'){
    ball(pants,0,.366,0,.828,.479,.787);
    rod(c,0,.273,0,.847,.093,.793);
    ball(ink,0,.601,0,.179,.182,.2);
  }
  b.pop();
  for(const s of sides){
    const lead=s===(sword?-1:tank?1:-reverse);
    const swing=lead?strike:0;
    const pitch=guard?-1.06:hit?.68:state==='Victory'?-2.72:run?step*s:lead?
      -.22-1.23*swing+(sword?-1.75:.8)*wind:-.36+.68*strike-.53*wind;
    b.push(s*(tank?.42:.35),.632+breath,0,pitch,lead?-slash*.44:0,s*(.16+.4*swing));
    ball(c,0,-.017,0,.33,.331,.356);
    rod(suit,0,-.18,0,.252,.303,.254);
    rod(white,0,-.265,0,.26,.055,.26);
    b.push(0,-.33,0,guard?-1.62:hit?-.3:run?-1:lead?-.69+.6*swing:-1.03);
    rod(steel,0,-.16,0,.218,.34,.227);
    rod(c,0,-.267,0,.237,.08,.232);
    b.push(0,-.345,0);
    const fist=id==='fu'?.316:.207;
    ball(ink,0,0,0,fist,fist,fist);
    if(id==='fu')box(c,0,-.092,.02,.244,.103,.218);
    if(sword&&(lead||id==='wei')){
      const rise=state==='Skill2'||state==='Attack2';
      // Blade crosses the frontal plane on contact, then continues past the wrist.
      b.push(0,0,0,.6+strike*(rise?.43:1.06),slash*.33+s*strike*.27,-s*.1);
      const len=id==='wei'?.68:1.23;
      rod(ink,0,0,0,.078,.458,.078,PI/2);
      box(gold,0,0,.197,.097,.387,.086);
      part('spark',c,0,0,.21+len*.48,.136,.196,len*1.19);
      part('light',strike?0xffda58:0xe1ffff,0,-.042,.19+len*.45,.054,.047,len*.95);
      b.pop();
    }else if(tank&&s===1){
      b.push(0,0,.16,.95);
      box(steel,0,0,0,.766,1.19,.174);
      box(suit,0,0,.103,.66,1.07,.084);
      for(const a of sides)box(gold,0,a*.37,.152,.485,.064,.04);
      b.pop();
    }else if(id==='min'&&s===1){
      for(const a of sides)box(a>0?white:0x844329,0,.065*a,.09,.48,.09,.343,.34);
    }else if(['qi','chi','xuan','yun'].includes(id)&&lead){
      for(let j=0;j<4;j++){
        const a=t*2+j*PI/2;
        part(id==='yun'?'ball':'gem',c,.19*cos(a),.325+.08*sin(2*a),.19*sin(a),.1,id==='yun'?.11:.28,.12,a);
      }
    }
    b.pop();b.pop();b.pop();
  }
  b.pop(); b.pop();
}
