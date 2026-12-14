import * as T from './build/three.module.min.js';
import {features} from './likeness.mjs';

const V=T.Vector3, {PI,sin,cos}=Math;
// Swept sections follow cubic guides. Bake the narrow ridges and dark roots
// into one indexed surface per style, sharing the geometry across renders.
function cut(id,lean){
  const xyz=[],rgb=[],tri=[],uv=[];
  const steps=lean?5:10, sides=lean?5:9;
  function sweep(a,b,c,d,width,depth,out,tint=1,soft=false){
    const curve=new T.CubicBezierCurve3(...[a,b,c,d].map(p=>new V(...p)));
    const n=new V(...out),offset=xyz.length/3;
    for(let i=0;i<=steps;i++){
      const t=i/steps,center=curve.getPoint(t),along=curve.getTangent(t);
      const side=new V().crossVectors(n,along).normalize();
      const normal=new V().crossVectors(along,side).normalize();
      const shape=Math.max(.009,Math.pow(sin(t*PI),soft?.43:.64)*(soft?1:1.29-.69*t));
      for(let j=0;j<sides;j++){
        const u=2*PI*j/sides;
        const v=center.clone().addScaledVector(side,width*shape*cos(u))
          .addScaledVector(normal,depth*shape*sin(u)*(j===2?1.09:1));
        // Pin hair under the folded beanie band, while leaving the lower strands free.
        if(id==='xuan'&&v.y>.138){
          const f=Math.max(.74,1-1.59*(v.y-.138));
          v.x*=f;v.z*=f;
        }
        if(slick){
          v.x*=.933;v.y*=.934;
          if(v.z>.1)v.y+=.096*Math.max(0,1-2.9*Math.abs(v.x));
        }
        if(mid||id==='xiang'){v.x*=.96;v.z*=.95;}
        if(id==='chi'&&v.y<0)v.x+=.046*sin(v.y*14)*Math.sign(v.x);
        xyz.push(v.x,v.y,v.z);uv.push(j/sides,t);
        const ridge=(j===2?.64:j===3?.05:0)+.68*Math.max(0,sin(u));
        const shine=1+Math.exp(-(((t-.38+.047*cos(u))/.101)**2))*.8;
        const light=(.54+ridge)*(.65+.39*sin(t*PI))*tint*shine;
        rgb.push(light,light,light*(1+.096*ridge));
        if(i){
          const k=offset+i*sides+j,next=offset+i*sides+(j+1)%sides;
          tri.push(k-sides,next-sides,k,next-sides,next,k);
        }
      }
    }
  }
  const front=[0,0,1],back=[0,0,-1];
  const long=['chi','wei','xuan','yun'].includes(id),mid=id==='sheng',slick=id==='min';
  // Crown into the nape. The forward fringe and temple sections overlap it.
  for(let j=-5;j<=5;j++){
    const x=j*.064, edge=Math.abs(j/5);
    sweep([x*.62,.395-edge*.1,.141],[x*1.06,.657-edge*.192,-.16],
      [x*1.36,.24,-.55+edge*.13],[x,-.242+.09*edge,-.246+edge*.05],
      .114,.099,[0,.36,-1],j%3?1.14:1.56,true);
    if(long){
      sweep([x,.29,-.22],[x*1.54,.04,-.548],[x*1.03,-.52,-.372],
        [x*1.37+.041*sin(j),-.85+.08*cos(j)+.087*edge,-.45-.076*cos(j)],
        .132,.107,back,j%3?1.32:1.73,true);
    }
  }
  for(const s of [-1,1]){
    for(let j=0;j<4;j++){
      const z=.188-.111*j;
      sweep([.088*s,.46,z*.29],[.382*s,.45,z],[.436*s,.174,z+.044],
        [(.328+j*.018)*s,-.084+.022*j,z-.071],.114,.074,[s,0,.18],j===1?1.79:1.11);
    }
    if(long)for(let k=0;k<3;k++){
      const wave=id==='chi'?.126:id==='wei'?.079:.026;
      const part=id==='yun'?.135:id==='wei'?.113:0;
      sweep([s*.309,.29,.101],[s*(.421+wave),.098,.166-k*.086],
        [s*(.31-wave),-.366,.153-k*.18-part],[s*(.36+wave),-.524-k*.098,.218-k*.151-part*2.7],
        .08,.076,[s,.02,.8],k===1?1.91:1.23,true);
    }
  }
  if(id==='yun'||id==='wei'){
    // The exposed forehead is framed by two continuous side sweeps.
    const part=id==='yun'?.126:-.073;
    for(const s of [-1,1])for(let k=0;k<6;k++){
      const v=k/5;
      sweep([part,.431,.091-v*.23],[s*.24,.518,.405-v*.16],
        [s*(.35+v*.12),.117,.294-v*.196],[s*.38,-.33-v*.41,.041-v*.219],
        .079,.051,[s*.69,.23,.92],k%2?1.39:1.77,true);
    }
  }else if(slick){
    for(let i=-4;i<=4;i++){
      const x=i*.072;
      sweep([x,.221-.003*i*i,.266-x*x],[x-.146,.486,.284-x*x],
        [x-.064,.651,-.069],[x+.076,.267,-.318],.093,.085,[0,.91,.7],i%3?1.3:2.2);
    }
  }else{
    // Part, part height, frequency and swept ends assigned per researcher.
    const [part,length,drift,peak]={
      fu:[.185,.149,-.246,.573],sheng:[.025,.167,.213,.546],
      xiang:[-.115,.119,.047,.55],qi:[-.241,.092,.116,.502],
      xuan:[.01,.114,.012,.47],chi:[.162,.136,-.223,.526]
    }[id];
    for(let j=-5;j<=5;j++){
      const u=j/5,x=u*.338, sign=x<part?-1:1;
      const wisp=sin(j*1.821+part*8);
      const offset=mid?sign*Math.abs(drift):drift;
      const tip=x+offset*(.62-.42*u*u)+wisp*(id==='qi'?.012:.035);
      const y=length-.061*u*u+.044*sin(4.8*j+part*8)+(mid?.074*(1-Math.abs(u)):0);
      const side=long&&id!=='xuan'&&sign===Math.sign(offset);
      sweep([x*.47+part*.51,.409,.011],
        [x*.86+part*.21-offset*.52,peak-.113*u*u,.216],
        [x-offset*.76,.311+.042*cos(j),.432-.142*u*u+.034*wisp],
        [tip,side?y+.07:y,.348-.167*(tip/.36)**2],
        id==='xuan'?.046:.076+.018*wisp,.057,front,j%3===0?1.76:1.21);
    }
    if(!long&&id!=='qi'&&!mid)for(let j=-2;j<=2;j++){
      const x=j*.103;
      sweep([x,.377,-.091],[x+.06,.513,.038],[x+drift,.49,.147],
        [x+drift*1.14,.484+.054*sin(j*3.87),.109],.047,.027,[0,.88,.46],1.76);
    }
  }
  if(!lean){
    for(let i=-6;i<=6;i++){
      const x=i*.051,slip=.034*sin(i*1.35);
      if(long&&id!=='xuan'){
        const s=i<0?-1:1;
        sweep([s*.089,.438,.062],[s*.33,.445,.274+slip],
          [s*(.462+slip),.025,.182+x*.29],[s*(.422-slip),-.615+.204*cos(i*3.44),.167-x*.55],
          .013,.01,[s,.13,.62],1.93);
      }else if(id!=='xuan'){
        sweep([.081,.415,.067],[x*.5,.573,.056+slip],[x,.547-.127*Math.abs(i/6),.212+slip],
          [x*1.216,.42+slip-.162*Math.abs(i/6),.18-x*x],.016,.013,front,2.4);
      }
    }
  }
  if(!lean&&(id==='fu'||id==='xiang')){
    for(const s of [-1,1])for(let i=0;i<7;i++){
      const y=.24+.046*i;
      sweep([s*.094,.354,-.098],[s*.231,y+.017,-.087],
        [s*.337,y,.058],[s*(.471-.033*i),y-.023+.064*sin(i*3.7),.103],
        .042,.034,[s,.48,.83],i%2?1.36:1.82);
    }
  }
  if(!lean&&!['xuan','wei','yun','min'].includes(id)){
    // Secondary flyaways follow the direction of the part.
    const rake=slick?-.09:id==='fu'||id==='chi'?-.163:.106;
    for(const i of [-3,-1,0,2,3]){
      const x=i*.072;
      sweep([x*.8,.425,.092],[x-rake,.523,.199],
        [x+.015,.413,.453-x*x],[x+rake,.23+.058*sin(i*4),.324-x*x],
        .018,.014,front,2.13);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setIndex(tri);g.computeVertexNormals();
  return g;
}

export function styles(add){
  const silk=new T.MeshPhongMaterial({vertexColors:true,shininess:22,specular:0x211b26});
  for(const id of Object.keys(features))add('hair_'+id,cut(id,false),16,silk);
}
export function simpleCuts(){
  return Object.fromEntries(Object.keys(features).map(id=>['hair_'+id,cut(id,true)]));
}
