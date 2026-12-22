// Repeating surfaces are authored at one architectural bay per tile. Instance
// colours tint them, while the masonry and glazing stay at a fixed texel scale.
import * as T from './build/three.module.min.js';
import {randomStream} from './materials.mjs';

function paint(kind){
  const rand=randomStream(157);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const g=canvas.getContext('2d');
  const rect=(color,x,y,w,h)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
  const grad=(a,b)=>{
    const f=g.createLinearGradient(0,0,0,512);
    f.addColorStop(0,a);f.addColorStop(1,b);return f;
  };
  rect('#86796b',0,0,512,512);
  if(kind==='glass'){
    rect(grad('#5b88ae','#0d243a'),0,0,512,512);
    for(let x=0;x<512;x+=32)rect('#11283c7d',x,202+rand()*90,32,240);
    for(let y=0;y<3;y++)for(let x=0;x<5;x++){
      const u=x*106-8,v=y*85+279;
      rect(rand()>.38?'#152232':'#ffc98388',u,v,91,63);
      rect('#fdd894aa',u+5,v+3,81,5);
    }
    g.save(); g.transform(1,0,-.43,1,0,0);
    for(const [x,w] of [[194,135],[350,14],[530,71]])rect('#d0f2ff35',x,0,w,512);
    g.restore();
    for(let x=0;x<=512;x+=128)rect('#152530',x-4,0,8,512);
    for(const y of [0,159,512])rect('#1d303c',0,y-6,512,12);
  }else if(kind==='water'){
    rect(grad('#318794','#318794'),0,0,512,512);
    for(let j=0;j<3800;j++){
      const x=rand()*512,y=rand()*512,l=rand()*63;
      rect(j%2?'#85e7d935':'#13527822',x,y,l,2+rand()*6);
      if(x+l>512)rect('#85e7d935',x-512,y,l,3);
    }
  }else if(kind==='tech'){
    rect('#182239',0,0,512,512);
    for(let x=0;x<512;x+=256)for(let y=0;y<512;y+=256){
      rect('#697a87',x+2,y+2,250,250);
      rect('#9da9b3',x+2,y+2,247,3);
      rect('#394962',x+39,y+37,176,34);
      for(let j=0;j<12;j++)rect('#1c2b39',x+43+j*14,y+41,7,26);
      for(const a of [14,239])for(const b of [14,239])rect('#27384a',x+a,y+b,6,6);
      rect('#c6fffb',x+42,y+78,58,5);
      rect('#ebad44',x+112,y+78,9,5);
      rect('#51606c',x+39,y+139,176,2);
    }
  }else{
    const tile=kind==='tile',wood=kind==='wood',w=wood?256:tile?43:84,h=wood?64:tile?128:36;
    for(let j=0;j<512/h;j++)for(let x=tile?0:-w*(j%2)/2;x<512;x+=w){
      const y=j*h,v=164+Math.floor(rand()*68);
      rect('rgb('+v+','+(v-6)+','+(v-13)+')',x+1,y+1,w-2,h-2);
      if(tile){
        const shade=g.createLinearGradient(x,0,x+w,0);
        for(const [a,c] of [[0,'#381f10ba'],[.25,'#ffffff52'],[.67,'#30180677'],[1,'#120c0440']])shade.addColorStop(a,c);
        rect(shade,x,y,w,h);
      }
      rect('#ffffff55',x,y+1,w,3);
      rect('#130f092a',x,y+h-5,w,4);
      if(wood)for(let i=0;i<37;i++)rect('#3c1b091a',x+rand()*w,y+rand()*h,rand()*w,1);
    }
  }
  const data=g.getImageData(0,0,512,512);
  for(let i=0;i<data.data.length;i+=4){
    const noise=(rand()-.5)*23;
    for(let k=0;k<3;k++)data.data[i+k]+=noise;
  }
  g.putImageData(data,0,0);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=2;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  return texture;
}

export function architecturalParts(add){
  const mat=kind=>new T.MeshLambertMaterial({map:typeof document==='undefined'?null:paint(kind)});
  for(const kind of ['brick','glass','wood','tile','tech','water']){
    const material=mat(kind);
    if(kind==='glass'){material.emissiveMap=material.map;material.emissive.set(0x555555)}
    add(kind,new T.BoxGeometry(),512,material);
  }
  // Rounded lamps, glazed domes and load-bearing arches use actual curved silhouettes.
  add('arch',new T.TorusGeometry(1,.107,6,24,Math.PI),128);
  add('orb',new T.SphereGeometry(.5,14,9),260,new T.MeshPhongMaterial({shininess:32}));
  add('drum',new T.CylinderGeometry(.5,.5,1,28),128,new T.MeshPhongMaterial({shininess:29}));
}

// Irregular overlapping foothills, below the skyline of the campus.
export function hills(scene){
  const xyz=[],tints=[],tri=[],rand=randomStream(571);
  for(let row=0;row<3;row++){
    let rough=0;
    for(let j=0;j<=96;j++){
      const a=Math.PI*2*j/96, r=42+row*8;
      rough=rough*.72+(rand()-.5)*1.5;
      const y=5.4+row*2.24+1.68*Math.sin(7*a+row)+1.37*Math.cos(11*a)+rough;
      const index=xyz.length/3;
      for(const k of [0,1]){
        xyz.push(Math.sin(a)*r,k?y:-1,Math.cos(a)*r);
        const c=new T.Color([0x50786e,0x638793,0x7da1b7][row]).multiplyScalar(k?1:.56);
        tints.push(c.r,c.g,c.b);
      }
      if(j)tri.push(index-2,index-1,index,index-1,index+1,index);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(tints,3));g.setIndex(tri);
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  scene.add(mesh);
  return mesh;
}

export function pavingPalette(surface){
  const stone=surface.material.map;
  const cache={stone};
  return map=>{
    const kind=map==='ch2_stage02'||map==='ch3_stage01'?'wood':/^ch2_stage0[56]$/.test(map)?'tech':'stone';
    if(!cache[kind]){
      cache[kind]=paint(kind);
      cache[kind].repeat.set(kind==='tech'?12:8,kind==='tech'?6:4);
    }
    surface.material.map=cache[kind];
  };
}
