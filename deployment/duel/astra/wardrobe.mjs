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
export function tailored(add){
  const cloth=new T.MeshPhongMaterial({vertexColors:true,specular:0x181926,shininess:15});
  const enamel=new T.MeshPhongMaterial({vertexColors:true,specular:0x484d5c,shininess:36});
  const fold=(i,a)=>[.012*sin(4*a+i),.032*cos(a*2+i*2),.011*cos(3*a+i),.92+.08*sin(5*a+i)];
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
  ],10),96,enamel);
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
  if(['min','chi','qi'].includes(id)){
    box(leather,-.016,.446,.284,.08,.741,.039,0,0,-.817);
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
