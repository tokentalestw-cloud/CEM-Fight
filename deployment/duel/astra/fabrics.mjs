import * as T from './build/three.module.min.js';
import {features} from './likeness.mjs';

const ids=Object.keys(features);
let cloth;
// Each researcher has a 512px tile. Insets keep filtering inside the panels.
const panels={coat:[5,5,366,286],sleeve:[382,4,126,288],
  jogger:[8,304,154,203],shoe:[190,307,148,197],hair:[361,305,141,195]};

function fabric(){
  if(cloth)return cloth;
  const ready={value:false};
  const texture=new T.TextureLoader().load('/duel/art/astra-cloth.webp',()=>{ready.value=true});
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=3;
  cloth=new T.MeshLambertMaterial({map:texture});
  cloth.onBeforeCompile=shader=>{
    shader.uniforms.inked=ready;
    shader.vertexShader='attribute vec2 pattern; varying float textile;\n'+
      shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        float tile=floor(pattern.x+.5);
        vMapUv=(vec2(mod(tile,3.),2.-floor(tile/3.))+vec2(pattern.y<0.?backU:uv.x,uv.y))/3.;
        textile=tile<0.?0.:uvMask;
      `);
    shader.vertexShader='attribute float uvMask; attribute float backU;\n'+shader.vertexShader;
    shader.fragmentShader='varying float textile; uniform bool inked;\n'+shader.fragmentShader
      .replace('#include <map_fragment>','')
      .replace('#include <opaque_fragment>',`
        float silhouette=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        outgoingLight=outgoingLight*(1.-.38*silhouette)+vec3(.28,.188,.105)*silhouette*max(normal.y,0.);
        #include <opaque_fragment>
      `)
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        if(inked && textile>.001){
          vec3 dye=texture2D(map,vMapUv).rgb;
          diffuseColor.rgb=mix(diffuseColor.rgb,dye*1.15,textile);
        }
      `);
  };
  return cloth;
}

// Remap the front and outer surfaces in local garment space. The inward side
// fades back to the shell colour. Both sleeves retain readable insignia.
export function bindFabric(name,geometry,capacity,original){
  const kind=name.startsWith('hair_')?'hair':name;
  if(!panels[kind]||typeof document==='undefined')return original;
  const [u0,v0,w,h]=panels[kind];
  const p=geometry.attributes.position;
  const uv=[],other=[],alpha=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    let u=.5+x,v=.5-y,mask=Math.min(1,Math.max(0,z*6+.23));
    if(kind==='coat'){
      v=(.44-y)*1.267;
      u=.5+x*.93;
    }else if(kind==='sleeve'){
      u=.5+z;
      mask=Math.min(1,Math.abs(x)*3.4+.15);
    }else if(kind==='shoe'){
      v=.5+z*.85-y*.36;mask=Math.max(0,Math.min(1,1+z*2));
    }else if(kind==='hair'){
      u=geometry.attributes.uv.getX(i);
      v=geometry.attributes.uv.getY(i);
      mask=.39+.18*Math.sin(2*Math.PI*u);
    }else{
      u=.5+x;mask=Math.min(1,Math.max(0,.83+z));
    }
    u=Math.max(0,Math.min(1,u));v=Math.max(0,Math.min(1,v));
    uv.push((u0+w*u)/512,1-(v0+h*v)/512);
    other.push((u0+w*(1-u))/512);
    alpha.push(mask);
  }
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute('backU',new T.Float32BufferAttribute(other,1));
  geometry.setAttribute('uvMask',new T.Float32BufferAttribute(alpha,1));
  geometry.setAttribute('pattern',new T.InstancedBufferAttribute(new Float32Array(capacity*2).fill(-1),2).setUsage(T.DynamicDrawUsage));
  return fabric();
}

export function outfit(b,id){
  const slot=ids.indexOf(id);
  return (name,c,x,y,z,w,h,d,mirror=1)=>{
    b.part(name,c,x,y,z,w,h,d,0,0,0,slot,mirror);
  };
}

export function useFabric(mesh){
  return mesh.userData.original===cloth;
}
