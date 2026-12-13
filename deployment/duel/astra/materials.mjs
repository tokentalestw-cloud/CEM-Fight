import * as T from './build/three.module.min.js';

export function randomStream(seed){
  return ()=>((seed=seed*16807%2147483647)/2147483647);
}

// Seamless masonry laid in staggered courses. Noise and bevels are baked once,
// so the materials do not require per-pixel procedural noise on phones.
function masonry(stone){
  const random=randomStream(stone?19:748);
  const n=512,c=document.createElement('canvas');
  c.width=c.height=n;
  const g=c.getContext('2d');
  g.fillStyle=stone?'#534e43':'#7d7972';g.fillRect(0,0,n,n);
  const w=stone?64:128,h=stone?32:64;
  for(let y=0;y<n;y+=h){
    for(let x=-(y/h%2)*w*.5;x<n;x+=w){
      const v=(stone?151:203)+(random()-.5)*(stone?49:16);
      const grad=g.createLinearGradient(x,y,x+w,y+h);
      grad.addColorStop(0,'rgb('+(v+7)+','+(v+3)+','+(v-8)+')');
      grad.addColorStop(1,'rgb('+(v-5)+','+(v-10)+','+(v-18)+')');
      g.fillStyle=grad;g.fillRect(x+1,y+1,w-1,h-1);
      g.fillStyle='#fffbe655';g.fillRect(x+1,y+1,w-2,1);g.fillRect(x+1,y+1,1,h-2);
      g.fillStyle='#231d142d';g.fillRect(x+w-1,y,1,h);g.fillRect(x,y+h-1,w,1);
    }
  }
  const data=g.getImageData(0,0,n,n);
  for(let i=0;i<data.data.length;i+=4){
    const x=i/4%n,y=Math.floor(i/(4*n));
    const noise=(random()-.5)*(stone?47:23)+(stone?7:3)*Math.sin(x*.25+Math.cos(y*.22))*Math.sin(y*.39+x*.43);
    for(let k=0;k<3;k++)data.data[i+k]+=noise;
  }
  g.putImageData(data,0,0);
  const map=new T.CanvasTexture(c);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=2;map.colorSpace=T.SRGBColorSpace;
  return map;
}

export function ground(scene){
  const map=masonry(false);
  map.repeat.set(3.75,2.2);
  const mesh=new T.Mesh(new T.PlaneGeometry(29,17),new T.MeshLambertMaterial({map}));
  mesh.rotation.x=-Math.PI/2;
  mesh.receiveShadow=true;scene.add(mesh);
  return mesh;
}

export function ambientTexture(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [p,v] of [[0,.86],[.35,.61],[.68,.25],[1,0]])grad.addColorStop(p,'rgba(255,255,255,'+v+')');
  ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
  return new T.CanvasTexture(c);
}

export function citySurface(stone){
  return new T.MeshLambertMaterial({map:masonry(stone),side:T.DoubleSide,vertexColors:true});
}
