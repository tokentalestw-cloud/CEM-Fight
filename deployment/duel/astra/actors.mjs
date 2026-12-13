import {fittings,talisman} from './wardrobe.mjs';
import {portrait} from './sculpt.mjs';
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
  const cloth=id==='xuan'?0xe7d1a0:id==='qi'||id==='chi'||id==='min'?white:suit;
  const hair=id==='hy'||id==='george'?0xbcc4cf:girl?id==='yun'?0x241b2a:id==='chi'?0x4d2721:0x39222b:id==='fu'?0x130f1b:id==='sheng'?0x2e1c1c:0x19162a;
  const sword=id==='xiang'||id==='wei',tank=id==='sheng';
  const casting=['chi','qi','xuan','yun'].includes(id);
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
  const part=b.part.bind(b),box=part.bind(null,'trim'),ball=part.bind(null,'round'),rod=part.bind(null,'rod');
  const lean=hit?-.36:guard?.13:run?.18:jump?.12: .03+.29*strike-.12*wind+.64*tuck;
  if(id!=="george")for(const s of sides){
    const flex=run?Math.max(0,-s*cos(phase))*.96:jump?s===1?1:.53:crouch*4+wind*.38+1.45*tuck;
    b.push(s*.155,0,s*.062,-s*stride-.53*flex-.79*tuck,run?0:s*.133,s*.153);
    part('jogger',tank?0x394435:pants,0,-.2,0,.31,.504,.304);
    box(ink,s*.131,-.172,.016,.069,.163,.186);
    box(tank?0x857542:steel,s*.171,-.136,.016,.021,.063,.182);
    box(gold,s*.184,-.153,.016,.01,.04,.026);
    box(steel,0,-.29,0,.252,.075,.25);
    b.push(0,-.407,0,.11+flex);
    part('jogger',ink,0,-.18,0,.231,.423,.253);
    part('knuckle',tank?steel:0x26364b,0,-.016,.075,.255,.258,.188);
    box(tank?0xc0bf90:steel,0,-.012,.166,.163,.13,.029);
    box(c,0,.011,.185,.118,.017,.017);
    rod(c,0,-.285,0,.226,.07,.228);
    b.push(0,-.33,0,s*stride-.11-.47*flex);
    part('shoe',id==='xuan'?0xc8b783:suit,0,-.033,.071,.259,.249,.425);
    part('shoe',white,0,-.126,.075,.267,.087,.451);
    part('shoe',ink,0,-.164,.075,.264,.038,.459);
    ball(c,0,-.072,.245,.202,.065,.089);
    for(let j=0;j<3;j++)box(white,0,.083-j*.019,.093+j*.039,.149,.018,.016,.16,0,j%2?.09:-.09);
    box(c,s*.12,-.058,.075,.022,.036,.183,.306);
    box(c,0,-.043,-.132,.164,.113,.022);
    b.pop();b.pop();b.pop();
  }
  b.push(0,0,0,lean,slash*.78-step*.29,hit?.14:0);
  const breath=.014*sin(t*3+f.slot);
  ball(pants,0,.06,0,.63,.35,.42);
  part('coat',suit,0,.405+breath,0,tank?.78:.672,.725,.47);
  rod(ink,0,.14,0,.677,.099,.48);
  box(gold,0,.14,.236,.115,.076,.038);
  box(['xiang','qi','wei'].includes(id)?white:steel,0,.447,.224,.2,.49,.047);
  box(id==='qi'?0x4c2267:ink,0,.451,.255,id==='qi'?.062:.014,.46,.014);
  box(gold,0,.604,.269,.03,.047,.018);
  box(0x323346,0,.14,.26,.072,.036,.012);
  part('hood',id==='qi'?white:c,0,.706+breath,-.064,.751,.311,.618);
  fittings(b,id,t,c);
  if(id==='qi'){
    box(0x662597,0,.404,.281,.073,.405,.03);
    part('gem',0xffce52,0,.604,.288,.089,.144,.058);
  }
  if(id==='xuan'||id==='min')ball(white,0,.701,-.11,.813,.316,.593);
  rod(skin,0,.812,0,.258,.29,.263);
  for(const s of sides){
    box(c,s*.159,.468,.213,.093,.52,.062,0,s*.34,-s*.19);
    box(suit,s*.229,.512,.166,.088,.41,.067,0,s*.45,-s*.21);
    box(white,s*.139,.465,.249,.013,.46,.015,0,s*.25,-s*.19);
    box(ink,s*.214,.161,.202,.148,.157,.097,0,s*.53);
    box(steel,s*.214,.188,.239,.134,.052,.061,0,s*.54);
    box(id==="qi"?white:c,s*.27,.674,.112,.146,.212,.26,-.36,s*.44,-s*.26);
    box(steel,s*.221,.404,-.178,.049,.466,.044,0,0,s*.19);
    box(c,s*.152,.51,-.219,.024,.38,.033,0,0,s*.21);
    box(gold,s*.177,.373,-.21,.068,.04,.053);

    box(white,s*.073,.457,-.228,.043,.268,.033,0,0,-s*.53);
    if(!tank){
      const tail=id==='xiang'||id==='qi'||id==='min'?.61:.26;
      b.push(s*.206,.22,-.147,.22+Math.abs(step)*.51+.075*sin(t*5+s),0,s*.16);
      part('panel',id==='qi'?0x552572:suit,0,-tail*.465,0,.331,tail*1.167,.106);
      box(c,0,-tail+.03,0,.291,.074,.116);
      box(c,s*.13,-tail*.5,0,.028,tail,.113);
      if(tail>.3)box(white,s*.06,-tail+.123,-.053,.137,.026,.023,0,0,s*.54);
      b.pop();
    }
    if(tank){
      box(0x302f23,s*.178,.451,.222,.294,.49,.121);
      for(let j=0;j<2;j++){
        box(0x887746,s*.157,.31+j*.257,.284,.229,.21,.116);
        box(0x4a4632,s*.157,.353+j*.257,.352,.231,.092,.038);
        box(0xdbab53,s*.157,.329+j*.257,.378,.043,.065,.018);
      }
    }
  }
  box(white,0,.34,-.229,.277,.039,.04);
  // The head sits directly over the collar, counter-rotating against the shoulder.
  b.push(0,1.094+breath,0,-lean*.68,-slash*.54+step*.22);
  portrait(b,id,hair,c,girl,t,{hurt:hit,down,focus:m||guard,slot:f.slot});
  b.pop();
  for(const s of sides){
    const lead=s===(sword?-1:tank?1:-reverse);
    const swing=lead?strike:0;
    const boxing=id==='fu'&&state==='Idle';
    const ready=boxing?.071*sin(t*3+s):0;
    const pitch=guard?-1.06:hit?.68:state==='Victory'?-2.72:run?step*s:boxing?-.32+ready:lead?
      -.22-1.23*swing+(sword?-1.75:.8)*wind:-.36+.68*strike-.53*wind;
    b.push(s*(tank?.42:.35),.632+breath,0,pitch,lead?-slash*.44:0,s*(.16+.4*swing));
    part('sleeve',tank||cloth===white||id==='xuan'?cloth:c,0,-.096,0,.34,.509,.35);
    rod(ink,0,-.22,0,.278,.037,.283);
    rod(white,0,-.265,0,.26,.055,.26);
    box(ink,s*.149,-.04,0,.045,.173,.184);
    for(const k of sides)box(white,s*.172,-.035,k*.033,.015,.111,.018,k*.58);
    box(white,s*.172,-.079,0,.016,.015,.136);
    const elbow=guard?-1.62:hit?-.3:run?-1:boxing?-1.78+ready:
      casting&&lead?-1.38+1.15*swing:lead?-.69+.6*swing:-1.03;
    b.push(0,-.33,0,elbow);
    part('sleeve',id==='qi'||id==='xuan'?skin:steel,0,-.133,0,.24,.411,.255);
    box(suit,s*.094,-.172,.036,.074,.179,.179);
    box(c,s*.134,-.179,.046,.017,.102,.109);
    rod(c,0,-.267,0,.237,.08,.232);
    b.push(0,-.345,0);
    const fist=id==='fu'?.321:.207;
    part('knuckle',ink,0,0,0,fist,fist,fist);
    if(id==='fu'){
      part('rim',c,s*.154,0,.012,.208,.206,.343,0,PI/2);
      part('rim',gold,s*.166,0,.012,.139,.141,.321,0,PI/2);
    }
    ball(ink,-s*fist*.36,0,fist*.255,.105,.128,.098);
    for(let j=-1;j<=1;j++)box(id==='fu'?c:steel,s*fist*.402,-.029,j*fist*.247,.086,fist*.55,fist*.213);
    if(id==='fu'){
      part('knuckle',c,0,-.096,.019,.305,.161,.277);
      for(const k of sides){
        box(ink,k*.065,-.165,.036,.035,.042,.173);
        box(gold,k*.065,-.19,.061,.018,.018,.079);
      }
      box(gold,s*.174,-.007,0,.044,.071,.198);
      part('light',0xffd777,s*.196,-.001,0,.012,.027,.18);
    }
    if(sword&&(lead||id==='wei')){
      const rise=state==='Skill2'||state==='Attack2';
      // Blade crosses the frontal plane on contact, then continues past the wrist.
      b.push(0,0,0,.6+strike*(rise?.43:1.06),slash*.33+s*strike*.27,-s*.1);
      const len=id==='wei'?.68:1.23;
      rod(ink,0,0,0,.078,.458,.078,PI/2);
      box(steel,0,0,.197,.119,.419,.105);
      for(const k of sides){
        box(gold,0,k*.187,.229,.099,.079,.17,-k*.4);
        box(steel,0,k*.059,.349,.095,.048,.321,-k*.14);
      }
      ball(c,0,0,.197,.162,.155,.17);
      box(gold,0,0,-.217,.097,.097,.061);
      part('spark',c,0,0,.21+len*.48,.136,.196,len*1.19);
      part('light',strike?0xffda58:0xe1ffff,0,-.042,.19+len*.45,.054,.047,len*.95);
      b.pop();
    }else if(tank&&s===1){
      b.push(0,0,.16,.95);
      box(steel,0,0,0,.766,1.19,.174);
      for(const k of sides){
        box(0x6f7979,k*.332,0,.114,.072,.902,.039);
        for(let i=0;i<4;i++)box(k>0?gold:0xc48123,k*.184,-.199+i*.115,.146,.038,.049,.025);
        box(0x1e2833,0,k*.524,.171,.402,.073,.037);
        part('light',0xffcb41,0,k*.525,.2,.267,.018,.032);
      }
      box(suit,0,0,.103,.66,1.07,.084);
      for(const a of sides){
        box(gold,0,a*.37,.152,.485,.064,.04);
        for(const j of sides)ball(steel,a*.266,j*.461,.158,.067,.065,.042);
        box(steel,a*.284,0,.16,.083,.49,.071);
        box(0xdcc179,a*.073,0,.158,.033,.277,.039,0,0,a*.524);
      }
      box(0xdcc179,0,-.11,.158,.291,.032,.038);
      b.pop();
    }else if(id==='min'&&s===1){
      b.push(.046,0,.102,-pitch-elbow-.48);
      box(0x77412b,0,.035,.087,.505,.131,.396,.27);
      box(white,0,.083,.102,.478,.092,.369,.27);
      for(const a of sides){
        box(0x53312b,a*.125,.139,.11,.253,.031,.394,.27,0,a*.17);
        box(gold,a*.125,.157,.112,.194,.021,.31,.27,0,a*.17);
        box(0x184552,a*.125,.171,.116,.16,.016,.263,.27,0,a*.17);
      }
      part('rim',0x26edff,0,.396,.061,.264,.261,.212,0,t*.73);
      part('gem',c,0,.396,.061,.151,.21,.124,0,t*1.11);
      b.pop();
    }else if(casting&&lead){
      // Keep the palm projection on the outer side of the elbow, not in the forearm.
      b.push(-.088,0,.058,-pitch-elbow,0,.16);
      talisman(b,id,c,t);
      b.pop();
    }
    b.pop();b.pop();b.pop();
  }
  b.pop(); b.pop();
}
