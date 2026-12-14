import {outfit} from './fabrics.mjs';
import {styles} from './coiffure.mjs';
import {features,face,faceMesh} from './likeness.mjs';
import {tailored} from './wardrobe.mjs';
import * as T from './build/three.module.min.js';

// Model-space profiles. The neck, sleeve and wrist joints stay on the same
// rig, even where the surface is rounded or swept out beyond the seam.
function profile(pairs,n=16){
  return new T.LatheGeometry(pairs.map(([r,h])=>new T.Vector2(r,h)),n);
}
function lock(){
  const g=profile([[0,-.5],[.17,-.31],[.35,-.1],[.47,.14],[.45,.34],[.28,.45],[0,.5]],9);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const y=p.getY(i);
    p.setZ(i,p.getZ(i)+.2-.82*y*y);
    p.setX(i,p.getX(i)-.48*(.5-y)**2);
  }
  g.computeVertexNormals();
  return g;
}
function bevel(){
  const g=new T.BoxGeometry(1,1,1,3,3,3);
  const {position:p,normal:n}=g.attributes;
  const a=new T.Vector3(),corner=new T.Vector3();
  for(let i=0;i<p.count;i++){
    a.fromBufferAttribute(p,i);
    corner.copy(a).clampScalar(-.364,.364);
    a.sub(corner).normalize();
    n.setXYZ(i,a.x,a.y,a.z);
    corner.addScaledVector(a,.136);
    p.setXYZ(i,corner.x,corner.y,corner.z);
  }
  return g;
}
function professorHead(add){
  // The original HY portrait projected onto the curved front of the head.
  // Keep the nape and ears solid even before the portrait finishes decoding.
  const professor=profile([[0,-.5],[.17,-.465],[.33,-.388],[.47,-.21],[.5,.11],[.42,.37],[0,.5]],36);
  const {position,uv}=professor.attributes;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const nose=Math.exp(-x*x*166-(y+.063)**2*230);
    if(z>0)position.setZ(i,z+nose*.053);
    uv.setXY(i,(127+68*x-5*y)/218,1-(53-92*y)/218);
  }
  professor.computeVertexNormals();
  const material=new T.MeshLambertMaterial({color:0xffcca5});
  add('professor',professor,2,material);
}
export function sculpt(add){
  tailored(add);
  const satin=new T.MeshPhongMaterial({specular:0x373441,shininess:28});
  const soft=new T.MeshLambertMaterial();
  professorHead(add);
  faceMesh(add);
  styles(add);
  const path=[];
  for(let i=0;i<40;i++){
    const a=i*Math.PI/20, power=t=>Math.sign(t)*Math.abs(t)**.5;
    const y=power(Math.sin(a));
    path.push(new T.Vector3(.5*power(Math.cos(a))*(1+.053*y),y*.5,0));
  }
  add('spectacle',new T.TubeGeometry(new T.CatmullRomCurve3(path,true),40,.037,6,true),48,satin);
  add('npcFace',profile([[0,-.5],[.16,-.475],[.33,-.392],[.454,-.25],[.498,-.08],[.5,.14],[.44,.31],[.31,.446],[0,.5]],24),24,soft);
  add('coat',profile([[0,-.5],[.47,-.5],[.48,-.41],[.43,-.27],[.461,.01],[.52,.24],[.5,.36],[.36,.48],[0,.5]]),24,soft);
  const cap=profile([[0,.208],[.467,.214],[.479,.241],[.474,.352],[.449,.364],[.442,.371],
    [.44,.392],[.403,.477],[.326,.561],[.248,.632],[.105,.689],[0,.693]],96);
  const {position,uv}=cap.attributes;
  for(let i=0;i<position.count;i++){
    const r=1+.013*Math.cos(uv.getX(i)*Math.PI*96);
    position.setXYZ(i,r*position.getX(i),position.getY(i),r*position.getZ(i));
  }
  cap.computeVertexNormals();
  add('beanie',cap,16,soft);
  add('lock',lock(),512,satin);
  add('round',new T.SphereGeometry(.5,10,7),768,soft);
  add('trim',bevel(),1024,satin);
  add('rim',new T.TorusGeometry(.5,.042,6,24),96,satin);
  add('smile',new T.TubeGeometry(new T.QuadraticBezierCurve3(
    new T.Vector3(-.5,.04,0),new T.Vector3(0,-.22,.09),new T.Vector3(.5,.16,0)
  ),9,.062,5),24,soft);
}

const ink=0x131222, ivory=0xfff5e6, skin=0xffbb88, sides=[-1,1];
export function portrait(b,id,hair,c,girl,t,pose){
  const {hurt,down,focus,slot}=pose;
  const blink=down>.7||hurt||((t+slot*.63)%4.1>3.98);
  const brow=focus?.385:girl?.095:id==='xiang'?.199:.135;
  const p=b.part.bind(b),round=p.bind(null,'round'),trim=p.bind(null,'trim'),lock=p.bind(null,'lock');
  const glasses=(!girl&&id!=='bike_admin'&&id!=='strange_person')||id==='yun', silver=id==='qi'||id==='yun';
  const frame=id==='qi'?0xd3c9ce:silver?0xaf9483:0x19151a;
  const long=girl&&id!=='tr';
  const player=Object.hasOwn(features,id);
  if(player)face(b,id,hurt||down>.7?3:blink?1:focus?2:0);
  else p('npcFace',skin,0,.018,0,.702,.726,.676);
  round(hair,0,.161,-.081,id==='min'?.739:.788,id==='min'?.642:player?.695:.723,.76);
  if(player)outfit(b,id)('hair_'+id,hair,0,0,0,1,1,1);
  round(hair,0,.036,-.183,id==='min'?.676:.733,.576,.55);
  if(long&&!player){
    round(hair,0,-.201,-.267,.72,1.21,.399,-.14);
    for(let i=-3;i<=3;i++){
      lock(i%2?hair:0x251829,i*.087,-.215,-.34, .207,1.35-.024*i*i,.18,-.17-.05*Math.sin(t*3+i),Math.PI,i*.036);
    }
  }
  for(const s of sides){
    round(skin,s*.344,-.017,0,.124,.193,.118);
    round(0xcd7056,s*.363,-.014,.04,.059,.106,.06);
    if(long&&!player)lock(hair,s*.341,-.156,.045,.157,.93,.153,.08,s*.47,s*.09);
    // Eyes and rims follow the cheek tangent, with a separate nose bridge.
    b.push(s*.135,.013,.304,0,s*.397);
    if(!player){
      round(girl?0xf48f7e:0xf39f7e,0,-.08,.001,.121,.043,.02);
      if(girl&&!blink)round(hair,s*.051,.054,.012,.062,.019,.019,0,0,s*.61);
      if(blink){
        round(ink,0,.009,.023,.127,.021,.02,0,0,hurt?s*.23:0);
      }else{
        round(ink,0,.008,.005,.133,.136,.023);
        round(ivory,0,-.001,.01,.132,.118,.023);
        round(ink,-s*.007,.003,.02,.085,.117,.024);
        round(girl?0x975134:0x535776,-s*.007,-.021,.027,.071,.062,.018);
        round(ink,-s*.007,.008,.03,.058,.083,.02);
        round(0xffffff,-.021,.029,.043,.028,.03,.011);
        round(0xfff2cc,.013,-.031,.039,.015,.015,.009);
      }
      round(hair,0,focus?.104:.124,.002,.169,.032,.031,0,0,s*brow);
    }
    if(glasses){
      if(id==='xiang'||id==='qi'||id==='min'||id==='sheng'){
        p('spectacle',frame,0,.008,.052,.234,id==='min'?.137:id==='sheng'?.161:.148,.153,0,0,s*.039);
      }else p('rim',frame,0,.008,.054,.231,id==='fu'||silver?.191:.158,.144,0,0,s*.057);
    }
    b.pop();
    if(glasses){
      trim(frame,s*.315,.041,.137,.017,.016,.307,0,-s*.341);
      trim(frame,s*.273,.042,.281,.032,.025,.055,0,-s*.342);
      trim(silver?0xffefcc:0xa39576,s*.288,.043,.283,.012,.013,.034,0,-s*.341);
    }
    if(!player)for(let i=0;i<4;i++)lock(hair,s*(.305+.018*i),.116,-.118+i*.079,.137,.5-i*.024,.173,.21,s*.39,s*.27);
  }
  if(!player)round(0xe99567,0,-.06,.33,.049,.053,.048);
  if(glasses)trim(frame,0,.049,.399,.095,.013,.02);
  if(!player){
    if(hurt||focus)round(0x85372a,0,-.144,.313,.104,hurt?.073:.018,.016);
    else p('smile',0x8a372c,0,-.142,.312,.139,.12,.113);
    const streak=id==='ch2_boss_zephyr_x'||id==='george'?0xd4d6e4:0x2b263b;
    for(let i=-4;i<=4;i++){
      const x=i*.078,sweep=i<0?-.57:.4;
      lock(i===2||i===-3?streak:hair,x,.31-.004*i*i,.264-x*x*1.34,.168,.32+.107*Math.cos(i*3),.157,-.41,x*1.59,sweep);
      lock(hair,x,.401-.005*i*i,-.085,.216,.386,.247,2.04,x*1.78,-i*.18+.16);
      lock(i%4?hair:streak,x,.344-.006*i*i,.099,.189,.467,.183,-1.06,x*1.5,sweep);
    }
  }
  if(id==='xuan'){
    p('beanie',0x463959,0,0,-.025,1,1,1.08,-.134,0,.073);
    round(0x342a4b,-.046,.688,-.135,.226,.21,.242);
    b.push(-.167,.35,.454,-.139,-.39,.19);
    trim(0x2b223c,0,0,0,.144,.146,.024);
    for(const s of sides)trim(ivory,s*.028,.008,.018,.014,.106,.012,0,0,s*.566);
    trim(ivory,0,-.033,.018,.113,.014,.012);
    b.pop();
  }
  if(id==='bike_admin'){
    round(0x312948,0,.39,-.01,.896,.55,.855);
    p('rod',0x49405c,0,.31,0,.913,.121,.871);
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16;
      round(0x605679,.44*Math.sin(a),.305,.424*Math.cos(a),.04,.132,.04,0,a);
    }
    round(0x342a4b,0,.695,-.079,.233,.239,.245);
  }
  if(id==='chi'){
    b.push(-.285,.165,.325,0,-.62);
    for(const s of sides){
      b.push(s>0?.028:-.097,s>0?0:-.061,0,0,0,t*.34*s,s>0?1:.67);
      p('rim',0xffcd65,0,0,0,.166,.166,.48);
      p('rim',0x916439,0,0,-.012,.176,.176,.6);
      for(let j=0;j<10;j++){
        const a=j*Math.PI/5;
        trim(c,.093*Math.sin(a),.093*Math.cos(a),0,.028,.047,.028,0,0,-a);
        if(!(j%2))trim(0xffde87,0,0,0,.154,.012,.015,0,0,-a);
      }
      round(0xffed9f,0,0,.018,.059,.059,.037);
      b.pop();
      trim(c,-.068,-.157,.006,.029,.172,.02,0,0,s*.291);
    }
    b.pop();
  }
  if(id==='yun')for(const s of sides){
    trim(0xd0c1b3,s*.394,-.103,.075,.013,.071,.014);
    p('gem',ivory,s*.394,-.143,.075,.052,.073,.041);
  }
  if(id==='wei'){
    for(const s of sides){
      round(0x151527,s*.145,.41,.344,.241,.145,.049,-.72,s*.32);
      p('rim',0xa86e49,s*.145,.41,.347,.249,.146,.32,-.72,s*.32);
      round(ivory,s*.392,-.126,.138,.056,.073,.061);
    }
    trim(0xa86e49,0,.42,.386,.095,.019,.027);
  }
}
