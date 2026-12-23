import {bindFabric,useFabric} from './fabrics.mjs';
import {simpleCuts} from './coiffure.mjs';
import {architecturalParts} from './surfaces.mjs';
import {sculpt} from './sculpt.mjs';
import {ambientTexture} from "./materials.mjs";
import * as T from './build/three.module.min.js';

// Matrix stack for local joint transforms. One draw per material / primitive pair.
const revolve=(path,n)=>new T.LatheGeometry(path.map(([x,y])=>new T.Vector2(x,y)),n);
const transform=new T.Object3D(), color=new T.Color();
export class Batch {
  constructor(scene,animated=false){
    this.stack=Array.from({length:20},()=>new T.Matrix4());
    this.depth=0;
    this.items={};
    const solid=new T.MeshLambertMaterial({flatShading:true}),bright=new T.MeshBasicMaterial();
    const add=(name,geometry,max,material=solid)=>{
      if(animated)material=bindFabric(name,geometry,max,material);
      const m=new T.InstancedMesh(geometry,material,max);
      m.count=0;
      m.userData.original=material;
      m.frustumCulled=false;
      m.castShadow=m.receiveShadow=material===solid||(!animated&&!material.isMeshBasicMaterial);
      if(animated&&!material.isMeshBasicMaterial)m.castShadow=true;
      if(animated)m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      this.items[name]=m;
      scene.add(m);
    };
    if(animated)sculpt(add);else architecturalParts(add);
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
  stretch(x,y,z){
    this.stack[this.depth].scale(transform.scale.set(x,y,z));
  }
  pop(){this.depth--;}
  part(kind,c,x,y,z,w,h,d,rx=0,ry=0,rz=0,tile=-1,mirror=1){
    const mesh=this.items[kind],i=mesh.count;
    if(i>=mesh.instanceMatrix.count)return;
    transform.position.set(x,y,z);
    transform.rotation.set(rx,ry,rz,'YXZ');
    transform.scale.set(w,h,d);
    transform.updateMatrix();
    transform.matrix.premultiply(this.stack[this.depth]);
    mesh.setMatrixAt(i,transform.matrix);
    const a=mesh.geometry.attributes.pattern;
    if(a&&(a.getX(i)!==tile||a.getY(i)!==mirror)){
      a.setXY(i,tile,mirror);a.needsUpdate=true;
    }
    mesh.setColorAt(i,color.set(c));
    mesh.count++;
  }
  lighting(fast){
    for(const m of Object.values(this.items)){
      if(!m.castShadow||useFabric(m))continue;
      if(m.userData.original.userData.lite){
        m.material=fast?m.userData.original.userData.lite:m.userData.original;
        continue;
      }
      if(m.userData.original.map){
        if(fast)m.userData.unlit??=new T.MeshBasicMaterial({map:m.userData.original.map,color:0xe2dfd8});
        m.material=fast?m.userData.unlit:m.userData.original;
        continue;
      }
      m.material=fast||m.userData.original;
    }
    // Preserve each silhouette and all pivots. Reuse low-resolution rings for
    // subpixel seam lines instead of submitting the full garment topology.
    if(!fast&&!this.lightweight)return;
    if(!this.lightweight){
      const bulb=new T.SphereGeometry(.5,7,5);
      this.lightweight=this.items.trim?{
        ...simpleCuts(),round:bulb,trim:this.items.box.geometry,rim:new T.TorusGeometry(.5,.045,4,13),
        knuckle:bulb,jogger:this.items.rod.geometry,sleeve:bulb,
        shoe:bulb,hood:bulb,panel:this.items.box.geometry,
        lock:revolve([[0,-.5],[.42,-.06],[.452,.26],[0,.5]],6),
        coat:revolve([[0,-.5],[.49,-.48],[.433,-.21],[.528,.28],[.36,.48],[0,.5]],10),
      }:{orb:bulb,arch:new T.TorusGeometry(1,.107,4,12,Math.PI),drum:this.items.rod.geometry};
    }
    for(const key in this.lightweight){
      const m=this.items[key];
      if(useFabric(m)&&!this.lightweight[key].attributes.pattern){
        const low=this.lightweight[key].clone();
        bindFabric(key,low,m.instanceMatrix.count,m.userData.original);
        this.lightweight[key]=low;
      }
      m.userData.full??=m.geometry;
      m.geometry=fast?this.lightweight[key]:m.userData.full;
    }
  }
  reset(){this.cast?.reset();for(const mesh of Object.values(this.items))mesh.count=0;}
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
      sun:{value:sun.position},flash:{value:flash.position},flashColor:{value:flash.color},
      density:{value:.027},intensity:{value:0},haze:{value:fog.color}
    },
    vertexShader:`
      uniform vec3 sun, flash, haze, flashColor;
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
        light += flashColor*intensity/(2.+dot(toLight,toLight));
        float mist = 1.-exp(-density*density*view.z*view.z);
        rgb = sqrt(clamp(mix(instanceColor*light,haze,mist),0.,1.));
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader:'varying vec3 rgb; void main(){gl_FragColor=vec4(rgb,1.);}'
  });
}
