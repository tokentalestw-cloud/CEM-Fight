import {cityCreature} from "./taichung-creatures.mjs";
import {miniature} from "./miaoli-creatures.mjs";
import {outfit} from './fabrics.mjs';
import {features} from './likeness.mjs';
import {fittings,talisman,uniform} from './wardrobe.mjs';
import {portrait} from './sculpt.mjs';
import {campusActor,campusHuman} from './campus-enemies.mjs';
import {creature} from "./encounter.mjs";
const ink=0x11182b, pants=0x243250, steel=0x455772, white=0xf2f2e7, skin=0xffbb88, gold=0xffb522;
const palette={xiang:0x087afa,fu:0xff6814,sheng:0x799240,wei:0xffcb18,yun:0xf85379,xuan:0x79b941,chi:0xd89632,min:0x12c2cd,qi:0xa04fef,hy:0x20e7ed,george:0xffb65f,tr:0xabf2ff,strange_person:0xbfc7ab,bike_admin:0x709bc4};
export const tone=id=>palette[id]??0xc84556;
const sides=[-1,1],sat=x=>Math.min(1,Math.max(0,x));
const smooth=x=>sat(x)**2*(3-2*sat(x));
const {sin,cos,PI}=Math;

function animal(b,squirrel,t,phase,run,wind,strike,flinch){
  // A squirrel bounds in fore/hind pairs. A dog trots in diagonal pairs.
  const cycle=phase*(squirrel?1.85:1.3), speed=run?1:0;
  const breath=.014*sin(4*t), spring=speed*(squirrel?.12:.046)*sin(cycle)**2;
  const bob=breath+spring-.096*wind+.07*strike;
  const reach=.19*strike-.10*wind-.09*flinch;
  const wag=sin(t*(squirrel?4:7)+cycle*.32)*(.08+speed*.14);
  const c=squirrel?0x8e5b36:0x3c2c26,tan=squirrel?0xc47b36:0xc18a51;
  b.push(0,0,0,0,0,0,squirrel?.77:1);
  b.push(0,bob,reach,.24*wind-.12*strike-.21*flinch);
  b.part('round',c,0,.53,0,.51,.55,1.14);
  b.part('round',tan,0,.473,.247,.495,.469,.57);
  if(!squirrel){
    b.part('rod',0x9f3026,0,.706,.36,.484,.104,.51,-.51);
    b.part('gem',gold,0,.584,.545,.088,.153,.052,.24*speed*sin(cycle));
  }
  b.push(0,.779+.024*sin(4*t),.443+strike*.12,.33*strike-.21*wind+.08*speed*cos(cycle),.086*sin(t*2));
  b.push(0,-.115,.16,.12+.42*strike+.07*speed*(1+sin(7*t)));
  b.part('round',0x47232a,0,-.031,.118,.315,.117,.26);
  b.part('round',tan,0,-.079,.12,.31,.119,.28);
  if(!squirrel)b.part('round',0xe67a78,0,-.048,.23,.128,.044,.19);
  b.pop();
  b.part('round',c,0,0,0,.562,.537,.577);
  b.part('round',tan,0,-.089,.233,.398,.267,.39);
  b.part('round',ink,0,-.055,.416,.132,.103,.108);
  for(const s of sides){
    b.part('lock',c,s*.192,.199,-.021,.192,.32,.164,PI+.18*wind+.082*sin(t*5+s),0,s*.26);
    b.part('round',ink,s*.149,.019,.22,.101,.121,.086);
    b.part('round',white,s*.164,.052,.256,.028,.036,.023);
    if(!squirrel)b.part('round',tan,s*.125,.12,.22,.098,.061,.066);
  }
  b.pop();
  b.pop();
  for(const s of sides)for(const j of sides){
    const q=cycle+(squirrel?(j<0?PI:0)+s*.23:(j===s?PI:0));
    const lift=Math.max(0,sin(q))*speed;
    const swing=speed*.6*cos(q)+j*.18*wind-.31*strike;
    b.push(s*.157,.486+bob*.28,j*.325+.56*reach,swing);
    b.part('round',c,0,-.046,0,.199,.387,.294);
    b.push(0,-.192,0,-swing*1.35+lift*.62*j);
    b.part('rod',tan,0,-.103,0,.127,.257,.143);
    b.part('round',tan,0,-.226+.054*lift,.047,.157,.15,.249,.35*swing-lift*.62*j);
    b.pop();b.pop();
  }
  b.push(0,bob,reach,0,0,0);
  for(let i=0;i<11;i++){
    const a=i*.214,r=squirrel?.214+.42*sin(a*1.39):.158-.008*i;
    const y=.574+(squirrel?.992:.681)*sin(a*.772),z=-.485-(squirrel?.626:.52)*sin(a*1.33);
    b.part('round',i%2?c:squirrel?0x744325:c,wag*sin(a),y+.058*sin(t*5-a)*sin(a),z,r,r+.079,r);
  }
  b.pop();b.pop();
}

// Local +Z is forward. Rotation is always relative to the parent joint.
export function actor(b,f,t,x,y,z,yaw,scale=1,gait=f.walkPhase,age=f.age??0){
  const {state='',id,move:m}=f;
  const c=tone(id),enemy=!!f.enemyArt,animalId=/squirrel|dog/.exec(f.enemyArt??id);
  const girl=['xuan','chi','yun','wei'].includes(id);
  const player=!enemy&&Object.hasOwn(features,id);
  const posing=player&&f.showcase&&state==='Idle';
  const suit=id==='sheng'||id==='xuan'?0x394431:id==='qi'?0x57236a:id==='chi'?0x45302a:id==='yun'?0x3c2530:id==='fu'||id==='wei'?0x232128:ink;
  const cloth=id==='xuan'?0xe7d1a0:id==='qi'||id==='chi'||id==='min'||id==='yun'?white:suit;
  const hair=girl?id==='yun'?0x241b20:id==='chi'?0x40251f:0x342021:id==='fu'?0x1b171a:id==='sheng'?0x301e19:id==='min'?0x171416:0x211a20;
  const sword=id==='xiang'||id==='wei',tank=id==='sheng';
  const casting=['chi','qi','xuan','yun'].includes(id);
  const run=/Run|Walk|Turn/.test(state), jump=/Jump|AirAttack/.test(state);
  const guard=state.startsWith('Guard'), hit=/Hit|Launch|GuardBreak/.test(state);
  const down=state==='GetUp'?1-smooth(age/14):state==='Knockdown'||state==='Defeat'||f.hp===0?1:0;
  const phase=(gait??t*5)*1.72;
  const step=run?sin(phase)*(state==='Walk'?.52:.83):0;
  const prep=m?smooth(age/Math.max(m.start,1)):0;
  // The first active frame can be held by hit stop. Reach the target before
  // that pause, then continue through the swing during the remaining frames.
  const snap=state==='HeavyAttack'?4:3;
  const contact=m?smooth((age-m.start+snap)/(snap+1)):0;
  const recover=m?smooth((age-m.activeEnd)/Math.max(1,m.end-m.activeEnd)):0;
  const pulse=m?.windows?.find(([start])=>age<start+5);
  const recoil=pulse&&pulse[0]!==m.start?sin(PI*sat((age-pulse[0]+7)/9))*.87:0;
  const wind=prep*(1-contact)*(1-recover)+recoil, strike=contact*(1-recover)*(1-recoil);
  const reverse=state==='Attack2'||state==='Skill2'?-1:1;
  const follow=m?strike*smooth((age-m.start)/Math.max(1,m.activeEnd-m.start)):0;
  const slash=(wind-strike-.27*follow)*reverse, tumble=state==='Launch'||state==='AirHit'&&f.knock;
  const dodging=state==='Dodge';
  const roll=tumble?-(.45+smooth(age/22)*PI*2):down?-PI/2*down:dodging?PI*2*smooth(age/15):0;
  const tuck=dodging?sin(PI*age/15)**2:0;
  const size=scale*(animalId?1:enemy?Math.min(1.26,f.visualScale||1):id==='hy'?1.18:1);
  const crouch=state==='Landing'?.17*(1-smooth(age/4)):state==='JumpStart'?.17*smooth((age+1)/3):guard?.09:0;
  // Lower the pelvis as the feet spread. The support leg extends to the floor.
  const stride=id==='george'?0:step+.11+strike*.3;
  const hip=animalId?.48-.23*down:.934-.57*down-crouch*.45-.045*wind
    -.77*(1-cos(stride))+.09*tuck;
  if(player&&b.cast?.pose(f,t,x,y,z,yaw,{step,phase,run,wind,strike,slash,guard,jump,hit,down,roll,tuck,crouch,posing,scale,gait,age,follow}))return;
  // Fit the portrait proportions inside the previous standing height.
  // Scale above the feet, rotating the whole silhouette about the pelvis.
  const height=player?1.157:1, width=player?(tank?.895:girl?.711:.784):1;
  b.push(x,y+hip*height*size,z,roll,yaw,0,size);
  if(player)b.stretch(width,height,.779);
  const flinch=hit?(1-smooth(age/12))*(state==='HitHeavy'?1.24:.87):0;
  if(campusHuman(id)){
    campusActor(b,f,t,{step,phase,run,hit,down,stride,wind,strike,flinch,follow,age});
    b.pop();return;
  }
  if(id.startsWith('tc_')){cityCreature(b,f,t,step,strike,wind,flinch);b.pop();return;}
  if(id.startsWith('ml_')){miniature(b,f,t,step,strike,wind,flinch);b.pop();return;}
  if(id.startsWith('ch2_')){
    creature(b,id,t,step,strike,wind,flinch);b.pop();return;
  }
  if(animalId){
    b.push(0,-.48,0);animal(b,animalId[0]==='squirrel',t+(f.slot??0)*.68,phase,run,wind,strike,flinch);b.pop();b.pop();return;
  }
  const part=b.part.bind(b),box=part.bind(null,'trim'),ball=part.bind(null,'round'),rod=part.bind(null,'rod');
  const wear=outfit(b,id);
  const lean=hit?-.36:guard?.13:run?.18:jump?.12: .03+.29*strike-.12*wind+.64*tuck;
  for(const s of sides){
    const flex=run?Math.max(0,-s*cos(phase))*.96:jump?s===1?1:.53:crouch*4+wind*.38+1.45*tuck;
    b.push(s*.155,0,s*.062,-s*stride-.53*flex-.79*tuck,run?0:s*.133,s*.153);
    wear('jogger',tank||id==='xuan'?0x394435:player?0x282634:pants,0,-.2,0,.31,.504,.304);
    box(ink,s*.131,-.172,.016,.069,.163,.186);
    box(tank?0x857542:steel,s*.171,-.136,.016,.021,.063,.182);
    box(gold,s*.184,-.153,.016,.01,.04,.026);
    if(!player)box(steel,0,-.29,0,.252,.075,.25);
    b.push(0,-.407,0,.11+flex);
    part('jogger',ink,0,-.18,0,.231,.423,.253);
    part('knuckle',tank?0xaca58e:player?0x282634:0x26364b,0,-.016,.075,.255,.258,.188);
    box(tank?0xc0bf90:player?0x34303c:steel,0,-.012,.166,.163,.13,.029);
    if(id==='wei'){
      part('gem',c,0,.079,.162,.107,.34,.047,0,0,-.37);
      part('gem',c,.017,-.043,.183,.078,.276,.034,0,0,-.39);
    }
    box(c,0,.011,.185,.118,.017,.017);
    rod(c,0,-.285,0,.226,.07,.228);
    b.push(0,-.33,0,s*stride-.11-.47*flex);
    wear('shoe',girl?white:suit,0,-.033,.071,.259,.249,.425);
    part('shoe',white,0,-.126,.075,.267,.087,.451);
    part('shoe',ink,0,-.164,.075,.264,.038,.459);
    ball(c,0,-.072,.245,.202,.065,.089);
    for(let j=0;j<3;j++)box(white,0,.083-j*.019,.093+j*.039,.149,.018,.016,.16,0,j%2?.09:-.09);
    box(c,s*.12,-.058,.075,.022,.036,.183,.306);
    box(c,0,-.043,-.132,.164,.113,.022);
    b.pop();b.pop();b.pop();
  }
  b.push(0,0,0,lean,slash*.78-step*.29+(posing?.235:0),hit?.14:0);
  const breath=.014*sin(t*3+f.slot);
  ball(player?0x282634:pants,0,.06,0,.63,.35,.42);
  wear('coat',suit,0,.405+breath,0,tank?.78:.672,.725,.47);
  rod(ink,0,.14,0,.677,.099,.48);
  box(gold,0,.14,.236,.115,.076,.038);
  if(!player){
    box(steel,0,.447,.224,.2,.49,.047);
    box(ink,0,.451,.255,.014,.46,.014);
  }
  box(0x323346,0,.14,.26,.072,.036,.012);
  if(id!=='qi')part('hood',tank?0x4e5234:c,0,.683+breath,-.116,.766,.249,.586);
  if(player)uniform(b,id,c);
  fittings(b,id,t,c);

  if(id==='xuan'||id==='min')ball(white,0,.671,-.148,.813,.224,.524);
  part(player?'neck':'rod',skin,0,.799,0,.244,.301,.245);
  for(const s of sides){
    if(!player){
      box(c,s*.159,.468,.213,.093,.52,.062,0,s*.34,-s*.19);
      box(suit,s*.229,.512,.166,.088,.41,.067,0,s*.45,-s*.21);
    }
    box(ink,s*.214,.161,.202,.148,.157,.097,0,s*.53);
    box(steel,s*.214,.188,.239,.134,.052,.061,0,s*.54);
    box(id==='xuan'||id==='min'?white:c,s*.27,.674,.112,.146,.212,.26,-.36,s*.44,-s*.26);
    box(steel,s*.221,.404,-.178,.049,.466,.044,0,0,s*.19);
    box(c,s*.152,.51,-.219,.024,.38,.033,0,0,s*.21);
    box(gold,s*.177,.373,-.21,.068,.04,.053);

    box(white,s*.073,.457,-.228,.043,.268,.033,0,0,-s*.53);
    if(!tank){
      const tail=id==='xiang'||id==='qi'||id==='min'?.661:id==='chi'?.449:.239;
      b.push(s*.206,.22,-.147,.22+Math.abs(step)*.51+.075*sin(t*5+s),0,s*.16);
      part('panel',id==='qi'?0x552572:suit,0,-tail*.465,0,.331,tail*1.167,.106);
      box(c,0,-tail+.03,0,.291,.074,.116);
      box(c,s*.13,-tail*.5,0,.028,tail,.113);
      if(tail>.3){
        box(id==='qi'?gold:white,s*.06,-tail+.123,-.053,.137,.026,.023,0,0,s*.54);
        box(id==='qi'?gold:c,0,-tail+.144,.073,.259,.046,.019,0,0,s*.702);
      }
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
  b.push(0,(player?1.025:1.094)+breath,0);
  if(player)b.stretch(.562/width,.62/height,.566/.779);
  const tilt=player&&!m&&!hit?(id==='yun'||id==='sheng'||id==='qi'?.116:.045):0;
  b.push(0,0,0,-lean*.68-tilt,-slash*.54+step*.22-(posing?.286:0));
  portrait(b,id,hair,c,girl,t,{hurt:hit,down,focus:m||guard,slot:f.slot});
  b.pop();b.pop();
  for(const s of sides){
    const lead=s===(sword?-1:tank?1:-reverse);
    const swing=lead?strike:0;
    const boxing=id==='fu'&&state==='Idle'&&!posing;
    const ready=boxing?.071*sin(t*3+s):0;
    const relaxed=posing&&(s<0||id!=='qi'&&id!=='min'&&!tank);
    const pitch=relaxed?(casting?-.06:.135):guard?-1.06:hit?.68:state==='Victory'?-2.72:run?step*s:boxing?-.32+ready:lead?
      -.22-1.23*swing+(sword?-1.75:.8)*wind:-.36+.68*strike-.53*wind;
    b.push(s*(tank?.42:.35),.632+breath,0,pitch,lead?-slash*.44:0,s*(.16+.4*swing));
    wear('sleeve',tank||cloth===white||id==='xuan'?cloth:id==='fu'||id==='xiang'?suit:c,0,-.096,0,.34,.509,.35,-s);
    if(player){
      const edge=id==='qi'||id==='chi'||id==='xuan'?white:c;
      rod(edge,0,-.193,0,.326,.025,.341);
      rod(id==='sheng'?0x746b36:ink,0,-.177,0,.333,.012,.345);
      box(edge,s*.161,-.004,-.054,.018,.1,.014,.31);
    }
    rod(ink,0,-.22,0,.306,.037,.319);
    rod(white,0,-.265,0,.26,.055,.26);
    part('badge',white,s*.174,-.061,.012,.186,.143,1,0,s*PI/2);
    const elbow=relaxed?(casting?-.541:-.289):guard?-1.62:hit?-.3:run?-1:boxing?-1.78+ready:
      casting&&lead?-1.38+1.15*swing:lead?-.69+.6*swing:-1.03;
    b.push(0,-.33,0,elbow);
    part('sleeve',id==='qi'||id==='sheng'||id==='yun'?skin:id==='fu'||id==='wei'||id==='xiang'?ink:steel,0,-.133,0,.24,.411,.255);
    box(suit,s*.094,-.172,.036,.074,.179,.179);
    box(c,s*.134,-.179,.046,.017,.102,.109);
    rod(c,0,-.267,0,.237,.08,.232);
    b.push(0,-.345,0);
    const fist=id==='fu'?.29:.188;
    part('knuckle',ink,0,0,0,fist,fist,fist);
    if(id==='fu'){
      part('rim',c,s*.154,0,.012,.208,.206,.343,0,PI/2);
      part('rim',gold,s*.166,0,.012,.139,.141,.321,0,PI/2);
    }
    ball(ink,-s*fist*.36,0,fist*.255,.105,.128,.098);
    for(let j=0;j<4;j++){
      const bend=(j-1.5)*.054;
      part('knuckle',id==='fu'?c:steel,s*fist*.402,-.022,(j-1.5)*fist*.214,.076,fist*(.47+.043*j),fist*.202,bend);
      if(!sword&&!tank&&id!=='fu')ball(ink,s*.044,-.084,(j-1.5)*.04,.083,.067,.047,bend);
    }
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
      b.push(0,0,0,(relaxed?1.14:.6)+strike*(rise?.43:1.06),slash*.33+s*strike*.27,-s*.1);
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
      for(const edge of sides){
        box(0x313439,edge*.362,0,.083,.05,1.023,.138);
        box(0x909497,edge*.312,.492,.15,.055,.198,.062,0,0,edge*.415);
        box(0x909497,edge*.312,-.492,.15,.055,.198,.062,0,0,-edge*.415);
      }
      part('badge',0xeeeede,0,.021,.212,.349,.251,1);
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
      }
      b.pop();
    }else if(id==='qi'&&s===1){
      b.push(.068,.056,.072,-pitch-elbow-.55,.35);
      for(const j of sides){
        b.push(.112*j,0,0,0,0,.48*j);
        box(0x572356,0,0,0,.259,.076,.381);
        box(0xffdfa5,0,.048,0,.229,.034,.344);
        box(gold,0,-.03,.19,.208,.029,.014);
        b.pop();
      }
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
    }else if(casting&&lead&&(!posing||id==='xuan')){
      // Keep the palm projection on the outer side of the elbow, not in the forearm.
      b.push(-.088,0,.058,-pitch-elbow,0,.16);
      talisman(b,id,c,t);
      b.pop();
    }
    b.pop();b.pop();b.pop();
  }
  b.pop(); b.pop();
}
