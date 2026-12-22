import {gateZ,islandScale,setback} from './grounds.mjs';
import * as T from './build/three.module.min.js';
import {randomStream} from './materials.mjs';

// Crossed sprays of small branches around a shaded solid core. All trees share
// the same alpha-tested foliage map, including the autumn and plum variants.
function spray(){
  const c=document.createElement('canvas');c.width=c.height=256;
  const g=c.getContext('2d'),rand=randomStream(84);
  for(let j=0;j<320;j++){
    const a=rand()*Math.PI*2, r=Math.sqrt(rand())*111;
    const x=128+r*Math.cos(a),y=128+r*Math.sin(a);
    const light=Math.round(185+rand()*70-y*.24);
    g.fillStyle='rgb('+light+','+light+','+light+')';
    g.beginPath();g.ellipse(x,y,6+rand()*12,4+rand()*5,a+rand(),0,7);g.fill();
  }
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  return tex;
}
export class Grove{
  constructor(scene){
    const mat=new T.MeshBasicMaterial({map:spray(),alphaTest:.46,side:T.DoubleSide});
    this.foliage=new T.InstancedMesh(new T.PlaneGeometry(),mat,2700);
    this.foliage.frustumCulled=false;
    scene.add(this.foliage);
  }
  plant(b,map,lean){
    const rand=randomStream(893), m=this.foliage, v=new T.Object3D(), color=new T.Color();
    const gate=map==='ch2_stage01',pink=map==='plum',green=gate||map==='ch2_stage04'||map==='lawn';
    const autumn=[0xe27827,0xc34617,0xffbd45,0xd4781e],spring=[0x698435,0x8ba342,0x406434,0x567936];
    m.count=0;
    if(map?.startsWith('ch2')&&!gate&&map!=='ch2_stage04')return;
    const n=gate?50:19;
    for(let i=0;i<n;i++){
      const inside=gate&&i>=38;
      const a=inside?Math.PI+(i-43.5)*.196:i*2*Math.PI/38,r=inside?13.25:24.2*islandScale;
      const clear={library:8,lawn:7,plum:6,delta:12,materials:9,cafeteria:11,ch2_stage04:5}[map]??5;
      const x=gate?r*Math.sin(a):(i%2?1:-1)*(clear+rand()*(19-clear));
      const z=gate?r*Math.cos(a)+gateZ:pink?-9.81-rand()*10:-7.3-rand()*1.93;
      const h=inside?1.89+rand()*.52:gate?3+rand()*.97:3.48+rand()*1.66;
      const scale=inside?.72:gate?.98:1.18;
      const tint=pink?[0xe391a6,0xef738f,0xffbdc8][i%3]:green?spring[i%4]:autumn[i%4];
      b.part('rod',0x5e4431,x,h*.45,z,.26,h*.92,.28);
      b.part('shade',0x101e11,x,inside?.19:.023,z,1.36,1.28,1,-Math.PI/2);
      for(let j=-1;j<=1;j++){
        b.part('rod',0x644735,x+j*.32,h*.74,z,.13,h*.43,.14,0,0,-j*.55);
        b.part('ball',0x2a4426,x+j*.6*scale,h,z,1.92*scale,1.64*scale,1.75*scale);
      }
      const k=lean?12:gate?53:88;
      for(let j=0;j<k;j++){
        const phi=j*2.39996,uy=2*(j+.5)/k-1,rad=Math.sqrt(1-uy*uy);
        const ux=rad*Math.cos(phi),uz=rad*Math.sin(phi);
        v.position.set(x+ux*(1.34+rand()*.44)*scale,h+(uy+rand()*.33)*scale,z+uz*1.38*scale);
        v.rotation.set(rand()*2-1,phi,rand()*Math.PI);
        v.scale.setScalar((.77+rand()*.75)*scale);
        v.updateMatrix();
        m.setMatrixAt(m.count,v.matrix);
        const sun=Math.max(0,-ux*.54+uy*.74+uz*.4);
        color.set(tint).multiplyScalar((.44+1.58*sun)*(.7+rand()*.53));
        m.setColorAt(m.count++,color);
      }
    }
    if(map==='ch2_stage04'){
      // Crown above the buttress roots, kept inside the shared instance budget.
      const limit=lean?112:880;
      for(let i=0;i<limit;i++){
        const a=i*2.399963, r=4.65+rand()*1.68;
        const x=r*Math.sin(a),z=r*Math.cos(a),y=9.17+1.87*Math.sin(a*5)+rand()*1.95;
        v.position.set(x,y,z-12.91-setback);v.rotation.set(rand()*.96,a,a*2.391);
        v.scale.setScalar(1.4+rand()*1.45);v.updateMatrix();
        m.setMatrixAt(m.count,v.matrix);
        color.set(spring[i%4]).multiplyScalar(.45+rand()*.64+Math.max(0,x*.091+z*.086));
        m.setColorAt(m.count++,color);
      }
    }
    m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;
  }
}
