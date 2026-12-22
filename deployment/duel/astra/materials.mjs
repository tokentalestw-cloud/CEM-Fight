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
  map.repeat.set(6.21,3.1);
  const mesh=new T.Mesh(new T.PlaneGeometry(48,24),new T.MeshLambertMaterial({map}));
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

// One world-space light map for the outdoor courtyards. Bake soft penumbrae
// once, including on phones where directional shadow maps are disabled.
export function canopyShade(scene){
  const c=document.createElement('canvas');c.width=1024;c.height=512;
  const g=c.getContext('2d'),rand=randomStream(9877);
  g.scale(c.width/48,c.height/24);g.translate(24,12);
  function shade(x,z,w,h,density){
    g.save();g.translate(x,z);g.scale(w,h);
    const grad=g.createRadialGradient(0,0,0,0,0,1);
    grad.addColorStop(0,'#172039');grad.addColorStop(1,'#17203900');
    g.globalAlpha=density;g.fillStyle=grad;g.fillRect(-1,-1,2,2);
    g.restore();
  }
  for(const s of [-1,1]){
    for(let i=-16;i<=16;i+=2){
      shade(i,.5+s*5.96,2.6,.78,.36);
      if(i%6)continue;
      const x=i+rand()*2,z=.5+s*(4+rand()*1.6);
      shade(x,z,4.5,3.8,.17);
      for(let k=0;k<22;k++){
        const a=rand()*6.28,r=Math.sqrt(rand())*2.5;
        const u=x+1.25*r*Math.cos(a),v=z+r*Math.sin(a);
        shade(u,v,.94,.75,.092);
        g.fillStyle='#17203911';
        for(let j=0;j<26;j++){
          g.beginPath();
          g.ellipse(u+rand()*1.6-.8,v+rand()*1.2-.6,.08+rand()*.21,.06+rand()*.08,rand()*3,0,7);
          g.fill();
        }
      }
    }
    for(let j=-5;j<=6;j+=2)shade(s*16.52,j,1.12,2.6,.32);
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(48,24),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  mesh.rotation.x=-Math.PI/2;mesh.position.y=.004;mesh.renderOrder=-4;
  scene.add(mesh);
  return mesh;
}
