import * as T from './build/three.module.min.js';
const {sin,cos,PI}=Math,tau=PI*2;
const navy=0x142034,brass=0xffbe4f,ivory=0xffeed4,leather=0x6c4028,slate=0x495672,pair=[-1,1];

// An elliptical cross-section per pattern line. Each ring has independent
// centre, depth, radius and occlusion. Reused by every pose of the rig.
function pattern(lines,segments,cut){
  const coords=[],rgb=[],uv=[],index=[];
  for(const [i,[y,w,d,z,luma]] of lines.entries()){
    for(let j=0;j<=segments;j++){
      const a=j/segments*tau;
      const [dx,dy,dz,shade]=cut?.(i,a)??[0,0,0,1];
      const k=coords.length/3;
      coords.push(sin(a)*w+dx,y+dy,z+d*cos(a)+dz);
      uv.push(j/segments,i/(lines.length-1));
      const light=luma*shade;
      rgb.push(light,light,light);
      if(i&&j)index.push(k-segments-2,k-segments-1,k,k-segments-2,k,k-1);
    }
  }
  const g=new T.BufferGeometry();
  for(const [key,data,n] of [['position',coords,3],['color',rgb,3],['uv',uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(data,n));
  g.setIndex(index);g.computeVertexNormals();
  // Weld normals at the seam down the middle of the garment.
  const v=new T.Vector3(),r=new T.Vector3(),attr=g.attributes.normal;
  for(let i=0;i<lines.length;i++){
    const start=i*(segments+1),end=start+segments;
    v.fromBufferAttribute(attr,start).add(r.fromBufferAttribute(attr,end)).normalize();
    attr.setXYZ(start,v.x,v.y,v.z);attr.setXYZ(end,v.x,v.y,v.z);
  }
  return g;
}
// Two nested triangles and the lab mark are drawn once into a sleeve decal.
function patch(){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=192;
  const g=canvas.getContext('2d');
  g.fillStyle='#f4e7d4';g.strokeStyle='#2c2833';g.lineJoin='round';
  const emblem=new Path2D('M96 7 L186 171 Q192 182 181 182 L11 182 Q1 182 6 171 Z');
  g.lineWidth=7;g.fill(emblem);g.stroke(emblem);
  g.fillStyle='#242634';g.fill(new Path2D('M96 34 L150 132 L42 132 Z M68 117 L124 117 L96 65 Z'));
  g.fill(new Path2D('M74 97 L117 97 L108 109 L84 109 Z'));
  g.font='bold italic 25px sans-serif';g.textAlign='center';
  g.fillText('CEM LAB',96,163);
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  return tex;
}
export function tailored(add){
  const badge=new T.MeshLambertMaterial({map:patch(),alphaTest:.45});
  badge.userData.lite=new T.MeshBasicMaterial({map:badge.map,alphaTest:.45});
  add('badge',new T.PlaneGeometry(),48,badge);
  const cloth=new T.MeshPhongMaterial({vertexColors:true,specular:0x181926,shininess:15});
  const enamel=new T.MeshPhongMaterial({vertexColors:true,specular:0x484d5c,shininess:36});
  const fold=(i,a)=>[.012*sin(4*a+i),.032*cos(a*2+i*2),.011*cos(3*a+i),.92+.08*sin(5*a+i)];
  add('neck',pattern([
    [-.54,0,0,0,.45],[-.47,.79,.727,-.023,.74],[-.24,.535,.501,0,.89],
    [.011,.458,.45,0,.917],[.244,.49,.5,0,.61],[.5,.54,.53,0,.42],[.5,0,0,0,.36]
  ],16),24,cloth);
  add('jogger',pattern([
    [-.5,0,0,0,.3],[-.47,.34,.39,.08,.6],[-.37,.433,.43,.061,.93],
    [-.29,.399,.41,.044,.66],[-.201,.484,.48,.033,1],[-.105,.423,.422,0,.64],
    [.09,.486,.49,0,.94],[.34,.51,.49,0,.72],[.46,.377,.42,0,.53],[.5,0,0,0,.33]
  ],12,fold),48,cloth);
  add('sleeve',pattern([
    [-.5,0,0,0,.3],[-.47,.369,.38,0,.55],[-.37,.39,.405,0,.84],
    [-.31,.34,.382,0,.58],[-.17,.413,.403,0,.93],[.05,.479,.455,0,.99],
    [.215,.506,.501,0,1],[.367,.42,.423,0,1],[.46,.309,.311,0,.82],[.5,0,0,0,.81]
  ],12,fold),48,cloth);
  add('shoe',pattern([
    [-.47,0,0,0,.45],[-.44,.44,.423,.019,.57],[-.28,.5,.489,.008,.98],
    [-.04,.493,.49,.01,1],[.149,.453,.396,-.065,.93],[.37,.417,.306,-.167,.8],
    [.5,.352,.28,-.198,.74],[.5,0,0,-.2,.51]
  ],16),64,enamel);
  add('hood',pattern([
    [-.5,0,0,0,.37],[-.42,.318,.319,0,.56],[-.13,.44,.42,0,.79],
    [.178,.501,.49,0,.89],[.377,.48,.498,0,1],[.476,.425,.394,0,1],
    [.31,.341,.355,0,.59],[.05,.307,.305,0,.33],[-.25,0,0,0,.1]
  ],24,(i,a)=>[0,-.18*cos(a),.013*cos(6*a),.94+.06*sin(7*a)]),24,cloth);
  add('panel',pattern([
    [-.5,0,0,0,.65],[-.475,.48,.38,.04,1],[-.381,.483,.4,0,.93],[-.062,.449,.49,0,1],
    [.213,.42,.461,0,.8],[.41,.336,.429,0,.52],[.5,0,0,0,.45]
  ],12,(i,a)=>[0,.049*sin(a),.081*sin(a*3),.88+.12*cos(4*a)]),64,cloth);
  add('knuckle',pattern([
    [-.5,0,0,0,.4],[-.41,.36,.371,0,.7],[-.233,.493,.47,.03,1],[.197,.481,.5,0,1],
    [.39,.417,.393,0,.89],[.5,0,0,0,.6]
  ],10),192,enamel);
}

// Stationary fittings use body coordinates. Carried effects live at the hand,
// so the ability and the ornament share a pivot without sharing collision data.
export function fittings(b,id,t,c){
  const p=b.part.bind(b),box=p.bind(null,'trim'),orb=p.bind(null,'round');
  if(id==='fu'||id==='xiang'||id==='wei'||id==='yun'){
    for(const s of pair){
      box(0x161d2b,s*.233,.455,.192,.081,.472,.056,0,s*.459,-s*.242);
      box(0x96abb7,s*.238,.483,.233,.095,.083,.035,0,s*.382,-s*.24);
      box(navy,s*.24,.482,.25,.065,.043,.02,0,s*.382,-s*.24);
      box(ivory,s*.109,.612,.267,.014,.186,.013,0,0,s*.09);
      orb(brass,s*.118,.526,.27,.018,.051,.02);
    }
  }
  if(['min','chi'].includes(id)){
    box(leather,-.016,.446,.284,.057,.741,.034,0,0,-.817);
    box(brass,-.08,.383,.314,.101,.117,.026,0,0,-.817);
    box(leather,-.08,.383,.336,.071,.083,.022,0,0,-.817);
    const x=.175;
    p('rim',brass,x,.607,.267,.206,.206,.451);
    if(id==='chi')for(let i=0;i<6;i++)box(brass,x,.607,.267,.246,.027,.017,0,0,i*PI/6);
    p('gem',id==='chi'?0xffcb58:c,x,.607,.282,.132,.193,.076);
  }
  if(id==='xuan'){
    for(let i=0;i<13;i++){
      const a=tau*i/13;
      orb(i%2?ivory:0xe9d8ac,.355*sin(a),.735-.081*cos(a),.255*cos(a)-.089,.182,.16,.19);
    }
    for(const s of pair){
      box(leather,s*.243,.451,.197,.073,.517,.069,0,s*.51,-s*.121);
      box(brass,s*.243,.411,.233,.087,.087,.044,0,s*.51);
      orb(c,s*.063,.537,.279,.073,.194,.036,0,0,-s*.61);
    }
    box(0x354523,0,.393,-.282,.632,.59,.282);
    box(c,0,.476,-.412,.536,.249,.094);
    box(brass,0,.383,-.483,.081,.139,.02);
  }
  if(id==='yun'){
    // Linked molecular brooch and side specimen vials.
    for(let j=0;j<5;j++){
      const a=tau*j/5;
      orb(j===0?c:ivory,.156+.081*sin(a),.544+.081*cos(a),.293,.039,.039,.041);
      box(ivory,.156+.064*sin(a+.628),.544+.064*cos(a+.628),.284,.091,.012,.014,0,0,-a-.628);
    }
  }
  for(const s of pair){
    if(['yun','min','chi','xuan'].includes(id)){
      const x=s*.314;
      p('rod',0xafc4d2,x,.133,.147,.099,.293,.099,0,0,s*.133);
      p('rod',c,x,.09,.148,.104,.166,.105,0,0,s*.133);
      p('rod',brass,x-s*.018,.264,.141,.11,.049,.112);
      box(ivory,x,.113,.201,.015,.118,.015,0,0,s*.133);
    }
  }
}
export function talisman(b,id,c,t){
  const p=b.part.bind(b),a=t*1.82,y=.401+.036*sin(a*2);
  if(id==='xuan'){
    p('trim',0x273919,0,.18,.089,.373,.089,.312,.24);
    p('trim',ivory,0,.205,.091,.351,.052,.283,.24);
    for(let i=0;i<6;i++){
      const theta=i*tau/6+a;
      p('round',i%2?0x93da42:0x4aaa43,.085*cos(theta),y+.024*i,.085*sin(theta),.064,.229,.042,.65,theta,-.76);
    }
    p('light',0xfff391,0,y+.163,0,.049,.062,.047);
  }else if(id==='yun'){
    for(let j=0;j<6;j++){
      const k=j*PI/3;
      b.push(0,y,0,.22,a,k);
      p('round',j%3?c:ivory,0,.165,0,.086,.086,.086);
      p('light',0xf899bb,.072,.125,0,.163,.013,.016,0,0,-.524);
      b.pop();
    }
  }else if(id==='qi'){
    p('gem',c,0,y,0,.215,.441,.211,.091,a);
    for(const s of pair)p('rim',s>0?brass:0xd192ff,0,y,0,.373,.376,.126,1.11,a+s*.78);
  }else{
    for(let j=0;j<5;j++){
      b.push(0,y,0,.6,a+j*tau/5,.53);
      p('gem',j%2?brass:0xffeca0,.151,0,0,.094,.28,.052,.58);
      b.pop();
    }
    p('rim',c,0,y,0,.366,.366,.108,.6,a);
  }
}

// Distinctive reference details, attached to the collar and the belt rather
// than the head. The headphone cups stay against the chest during a turn.
export function uniform(b,id,c){
  const p=b.part.bind(b),box=p.bind(null,'trim');
  if(id==='xiang'){
    p('rim',navy,0,.762,.019,.641,.531,1.32,Math.PI/2);
    for(const s of pair){
      b.push(s*.154,.723,.216,-.34,s*.601,-s*.18,.806);
      p('rod',0x13111b,0,0,0,.308,.138,.308,Math.PI/2);
      p('rod',0x536c88,0,0,.073,.269,.047,.269,Math.PI/2);
      p('rod',0x101624,0,0,.103,.241,.039,.241,Math.PI/2);
      p('rim',0x16b4f8,0,0,.123,.205,.207,.245);
      for(const k of pair)box(0x69efff,k*.024,.003,.129,.011,.096,.012,0,0,k*.501);
      box(0x69efff,0,-.029,.129,.086,.011,.013);
      b.pop();
    }
  }
  if(id==='qi'){
    box(0x292038,0,.561,.272,.083,.23,.019,0,0,.13);
    p('gem',navy,0,.683,.29,.13,.158,.06);
  }
  if(id==='sheng'){
    p('panel',0x51462a,0,.427,-.292,.723,.68,.335);
    box(0x6b7140,0,.464,-.446,.59,.318,.096);
    box(0x94814a,0,.737,-.326,.44,.071,.174);
  }
  if(id==='min'){
    for(const s of pair)box(0x14747e,s*.161,.746,.132,.168,.229,.077,-.281,s*.33,-s*.463);
    p('gem',0x89fbff,0,.513,.327,.105,.246,.08);
    p('rim',brass,0,.514,.313,.118,.257,.26);
  }
  for(const s of pair){
    if(id==='xiang'||id==='qi'||id==='min'||id==='chi'){
      const trim=id==='xiang'?0x48bfff:id==='qi'?0xefa94b:brass;
      const base=id==='xiang'?0x182b55:id==='qi'?0x652584:id==='chi'?0x372421:0x1c283c;
      b.push(s*.294,.147,.06,.074,s*.425,s*.17);
      p('panel',base,0,-.33,0,.211,.83,.084,0,0,-s*.142);
      box(trim,s*.068,-.323,.047,.016,.789,.012,0,0,-s*.083);
      for(const k of pair)box(trim,k*.034,-.605,.051,.015,.143,.018,0,0,k*.431);
      box(trim,0,-.706,.049,.169,.041,.016,0,0,s*.417);
      b.pop();
    }
    if(id==='qi'||id==='min'||id==='chi'){
      box(id==='qi'?ivory:navy,s*.083,.685,.201,.168,.174,.088,.28,s*.17,-s*.637);
      box(id==='qi'?0x69298f:id==='chi'?0x8a5b36:ivory,s*.179,.5,.221,.131,.493,.063,0,s*.37,-s*.42);
      box(brass,s*.136,.473,.266,.015,.454,.02,0,s*.3,-s*.42);
    }
    if(id==='fu'||id==='wei'||id==='yun'||id==='sheng'){
      box(id==='sheng'?0x4e5234:navy,s*.137,.737,.131,.142,.183,.096,-.39,s*.33,-s*.362);

      box(id==='fu'?0x302c2d:navy,s*.113,.665,.197,.182,.199,.117,.21,s*.34,-s*.336);
      box(c,s*.206,.644,.168,.108,.209,.139,.133,s*.27,-s*.469);
      box(0xb9b5a8,s*.137,.741,.173,.022,.023,.013);
      box(id==='wei'?0x413427:0x192030,s*.198,.64,.239,.029,.195,.016,.05,s*.27,-s*.424);
    }
    if(id==='sheng'||id==='chi'||id==='min'){
      box(leather,s*.259,.488,.195,.098,.509,.097,0,s*.33,-s*.15);
      box(brass,s*.276,.579,.253,.106,.087,.036,0,s*.33,-s*.15);
      box(leather,s*.276,.578,.266,.064,.054,.033,0,s*.33,-s*.15);
    }
    if(id==='fu'||id==='chi'||id==='wei'||id==='xuan'){
      box(c,.315*s,.037,.069,.047,.303,.044,0,0,.092*s);
      box(0x353643,.318*s,.096,.092,.065,.053,.047);
    }
  }
}
