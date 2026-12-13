import {sculpt} from './sculpt.mjs';
import {ambientTexture} from "./materials.mjs";
import * as T from './build/three.module.min.js';

// Matrix stack for local joint transforms. One draw per material / primitive pair.
const transform=new T.Object3D(), color=new T.Color();
export class Batch {
  constructor(scene,animated=false){
    this.stack=Array.from({length:20},()=>new T.Matrix4());
    this.depth=0;
    this.items={};
    const solid=new T.MeshLambertMaterial({flatShading:true}),bright=new T.MeshBasicMaterial();
    const add=(name,geometry,max,material=solid)=>{
      const m=new T.InstancedMesh(geometry,material,max);
      m.count=0;
      m.userData.original=material;
      m.frustumCulled=false;
      m.castShadow=m.receiveShadow=material===solid;
      if(animated&&!material.isMeshBasicMaterial)m.castShadow=true;
      if(animated)m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      this.items[name]=m;
      scene.add(m);
    };
    if(animated)sculpt(add);
    if(typeof document!=='undefined')add('shade',new T.PlaneGeometry(2,2),96,new T.MeshBasicMaterial({map:ambientTexture(),transparent:true,depthWrite:false,opacity:.75}));
    add('box',new T.BoxGeometry(),animated?768:2048);
    add('ball',new T.IcosahedronGeometry(.5,1),512);
    add('gem',new T.OctahedronGeometry(.5),768);
    add('rod',new T.CylinderGeometry(.46,.5,1,10),384);
    add('cone',new T.ConeGeometry(.5,1,7),256);
    add('light',new T.BoxGeometry(),384,bright);
    add('spark',new T.OctahedronGeometry(.5),640,bright);
    add('ring',new T.TorusGeometry(1,.019,5,64),64,bright);
    add('mist',new T.IcosahedronGeometry(.5),96,new T.MeshBasicMaterial({transparent:true,opacity:.12,depthWrite:false}));
    add('contact',new T.CircleGeometry(1,24),48,new T.MeshBasicMaterial({transparent:true,opacity:.19,depthWrite:false}));
  }
  push(x=0,y=0,z=0,rx=0,ry=0,rz=0,size=1){
    transform.position.set(x,y,z);
    transform.scale.setScalar(size);
    transform.rotation.set(rx,ry,rz,'YXZ');
    transform.updateMatrix();
    this.stack[this.depth+1].multiplyMatrices(this.stack[this.depth],transform.matrix);
    this.depth++;
  }
  pop(){this.depth--;}
  part(kind,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const mesh=this.items[kind],i=mesh.count;
    if(i>=mesh.instanceMatrix.count)return;
    transform.position.set(x,y,z);
    transform.rotation.set(rx,ry,rz,'YXZ');
    transform.scale.set(w,h,d);
    transform.updateMatrix();
    transform.matrix.premultiply(this.stack[this.depth]);
    mesh.setMatrixAt(i,transform.matrix);
    mesh.setColorAt(i,color.set(c));
    mesh.count++;
  }
  lighting(fast){
    for(const m of Object.values(this.items)){
      if(!m.castShadow)continue;
      m.material=fast||m.userData.original;
    }
    // At low pixel coverage the bevels and rounded eyelids are sub-pixel.
    if(!this.items.trim)return;
    if(fast&&!this.lightweight){
      this.lightweight={round:new T.SphereGeometry(.5,7,5),trim:this.items.box.geometry,
        rim:new T.TorusGeometry(.5,.045,4,13)};
    }
    for(const key of ['round','trim','rim']){
      const m=this.items[key];
      m.userData.full??=m.geometry;
      m.geometry=fast?this.lightweight[key]:m.userData.full;
    }
  }
  reset(){for(const mesh of Object.values(this.items))mesh.count=0;}
  finish(){
    for(const m of Object.values(this.items)){
      m.visible=m.count>0;
      if(!m.visible)continue;
      for(const attr of [m.instanceMatrix,m.instanceColor]){
        attr.clearUpdateRanges();
        attr.addUpdateRange(0,m.count*attr.itemSize);
        attr.needsUpdate=true;
      }
    }
  }
}

// CPU rasterizers are fill-rate limited. Evaluate the sun, bounce and fog at
// vertices on those devices. Keep full shadow filtering on real WebGL hardware.
export function vertexLighting(sun,flash,fog){
  return new T.ShaderMaterial({
    uniforms:{
      sun:{value:sun.position},flash:{value:flash.position},
      density:{value:.027},intensity:{value:0},haze:{value:fog.color}
    },
    vertexShader:`
      uniform vec3 sun, flash, haze;
      uniform float intensity,density;
      varying vec3 rgb;
      void main(){
        vec4 world = instanceMatrix * vec4(position,1.);
        vec4 view = viewMatrix * world;
        mat3 r = mat3(instanceMatrix);
        vec3 n = normalize(r * (normal / vec3(dot(r[0],r[0]),dot(r[1],r[1]),dot(r[2],r[2]))));
        float diffuse = max(0., dot(n,normalize(sun)));
        vec3 light = vec3(.32,.36,.48) + vec3(.83,.69,.49)*diffuse;
        vec3 toLight = flash-world.xyz;
        light += vec3(1.,.55,.08)*intensity/(2.+dot(toLight,toLight));
        float mist = 1.-exp(-density*density*view.z*view.z);
        rgb = sqrt(clamp(mix(instanceColor*light,haze,mist),0.,1.));
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader:'varying vec3 rgb; void main(){gl_FragColor=vec4(rgb,1.);}'
  });
}
