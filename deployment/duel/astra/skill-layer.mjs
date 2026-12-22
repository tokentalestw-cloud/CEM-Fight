// Transparent artwork is depth-tested against the level and actors. Quads and
// tapered bands share the same dynamic buffers, one draw per visible atlas.
import * as T from './build/three.module.min.js';
import * as frames from '../training/skill-atlases.mjs';

const atlas={fu:'r01',sheng:'r02',xiang:'r03',qi:'r04',xuan:'r05',chi:'r06',min:'r07',wei:'r07',yun:'r07'};
const {cos,sin}=Math;
const tint=new T.Color();
const point=new T.Vector3();
const white=0xffffff;
// Treat painted atlas pixels as pigment and relief. Resolve gradients in
// screen space after projection so turning a weapon also turns its highlights.
function diorama(texture,scene){
  return new T.ShaderMaterial({
    uniforms:{paint:{value:texture},sky:{value:scene.fog?.color??new T.Color(0xffeed2)},
      key:{value:new T.Vector3()},density:{value:.021}},
    transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
    vertexShader:`attribute vec4 color;
      varying vec4 shade;
      varying vec2 tex;
      varying vec3 eye;
      void main(){
        vec4 pos=modelViewMatrix*vec4(position,1.);
        eye=pos.xyz;tex=uv;shade=color;
        gl_Position=projectionMatrix*pos;
      }`,
    fragmentShader:`uniform sampler2D paint;
      uniform vec3 key,sky;
      uniform float density;
      varying vec4 shade;
      varying vec2 tex;
      varying vec3 eye;
      void main(){
        vec4 pixel=texture2D(paint,tex);
        float value=dot(pixel.rgb,vec3(.24,.64,.12));
        float height=pixel.a*(.32+.68*sqrt(value));
        vec3 n=normalize(cross(dFdx(eye),dFdy(eye))+vec3(0.,0.,.0000001));
        n=normalize(n+vec3(-dFdx(height),-dFdy(height),0.)*.86);
        float alpha=pixel.a*smoothstep(.055,.32,pixel.a)*shade.a;
        if(alpha<.009)discard;
        float diffuse=max(dot(n,key),0.);
        float gloss=pow(max(0.,dot(n,normalize(key-normalize(eye)))),14.);
        vec3 base=mix(pixel.rgb,vec3(value),.115);
        vec3 light=mix(vec3(.64,.68,.76),vec3(1.12,1.03,.9),diffuse);
        vec3 pigment=base*(light*.81+.19*sky)+.035*sky*(1.-value);
        vec3 rgb=mix(pigment,base,smoothstep(.35,.96,value)*.84)+.19*gloss*sqrt(base);
        float fog=1.-exp(-density*density*eye.z*eye.z);
        gl_FragColor=vec4(mix(rgb*shade.rgb,sky,fog),alpha);
        #include <colorspace_fragment>
      }`
  });
}

class Layer{
  constructor(scene,texture,max,order){
    const geometry=new T.BufferGeometry(),indices=[];
    this.max=max;
    this.texture=texture;
    this.n=0;
    for(let i=0;i<max*4;i+=4)indices.push(i,i+1,i+2,i,i+2,i+3);
    geometry.setIndex(indices);
    for(const [key,size] of [['position',3],['uv',2],['color',4]]){
      const a=new T.BufferAttribute(new Float32Array(max*4*size),size);
      geometry.setAttribute(key,a.setUsage(T.DynamicDrawUsage));
    }
    const material=order===2?diorama(texture,scene):new T.MeshBasicMaterial({map:texture,transparent:true,vertexColors:true,
      depthWrite:false,side:T.DoubleSide,forceSinglePass:true,fog:true});
    const mesh=this.mesh=new T.Mesh(geometry,material);
    mesh.renderOrder=order;
    mesh.frustumCulled=false;mesh.visible=false;
    scene.add(mesh);
  }
  vertex(i,x,y,z,u,v,c,a){
    const attrs=this.mesh.geometry.attributes;
    attrs.position.setXYZ(i,x,y,z);
    attrs.uv.setXY(i,u,v);
    tint.setHex(c);
    attrs.color.setXYZW(i,tint.r,tint.g,tint.b,a);
  }
  finish(){
    const g=this.mesh.geometry;
    this.mesh.visible=!!this.n;
    if(!this.n)return 0;
    g.setDrawRange(0,this.n*6);
    for(const a of Object.values(g.attributes)){
      a.clearUpdateRanges();a.addUpdateRange(0,this.n*4*a.itemSize);
      a.needsUpdate=true;
    }
    return 1;
  }
}

// A soft spot for light spilled on the floor and a cross-section with a
// bright silk core for flowing energy. No full-screen blur or extra pass.
function brush(){
  const data=new Uint8Array(128*64*4);
  for(let i=0;i<128*64;i++){
    const x=(i%64-31.5)/32,y=(Math.floor(i/128)-31.5)/32;
    const a=i%128<64?Math.max(0,1-x*x-y*y)**3:
      Math.min(1,.55*Math.exp(-6*y*y)+.67*Math.exp(-150*y*y));
    data.fill(255,i*4,i*4+3);
    data[i*4+3]=Math.round(a*255);
  }
  const texture=new T.DataTexture(data,128,64);
  texture.magFilter=texture.minFilter=T.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

export class SkillLayer{
  constructor(scene){
    this.scene=scene;
    this.layers=new Map();
    this.requests=new Map();
    this.ink=new Layer(scene,brush(),1300,1);
    this.calls=0;
  }
  load(id){
    const code=atlas[id];
    if(!code)return;
    if(!this.requests.has(code)){
      const name=code==='r07'?'r07-r09':code;
      const ready=new T.TextureLoader().loadAsync('/duel/art/vfx/'+name+'-production.webp')
        .then(tex=>{
          tex.colorSpace=T.SRGBColorSpace;
          tex.minFilter=T.LinearMipmapLinearFilter;
          tex.anisotropy=2;
          this.layers.set(code,new Layer(this.scene,tex,128,2));
        }).catch(()=>console.warn('Using 3D fallback for '+name));
      this.requests.set(code,ready);
    }
    return this.requests.get(code);
  }
  ready(id){return this.layers.has(atlas[id]);}
  visibleArt(id){return !!this.layers.get(atlas[id])?.n;}
  begin(camera,side,low,reduced,sun){
    this.right=camera.matrixWorld.elements;
    this.side=side;this.low=low;this.reduced=reduced;
    this.ink.n=0;
    for(const layer of this.layers.values()){
      layer.n=0;
      const u=layer.mesh.material.uniforms;
      u.density.value=this.scene.fog?.density??0;
      if(sun)u.key.value.copy(sun.position);
      else u.key.value.set(18,22,13);
      u.key.value.transformDirection(camera.matrixWorldInverse);
    }
  }
  finish(){
    this.calls=this.ink.finish();
    for(const l of this.layers.values())this.calls+=l.finish();
  }
  // Angle of the actual 3D projectile path projected onto the camera plane.
  heading(vx,vy){
    const a=this.right;
    return Math.atan2(a[4]*vx+a[5]*vy,a[0]*vx+a[1]*vy);
  }
  stamp(id,key,x,y,z,width,alpha=1,angle=0,pivot=.5,base=.5,tailFade=1){
    const code=atlas[id],layer=this.layers.get(code);
    if(!layer||layer.n>=layer.max||alpha<=.01)return;
    const [sx,sy,w,h]=frames[code][key],img=layer.texture.image;
    const matrix=this.right,c=cos(angle),s=sin(angle),offset=4*layer.n++;
    for(let j=0;j<4;j++){
      const u=j===1||j===2?1:0,v=j>=2?1:0;
      const dx=(u-pivot)*width,dy=(base-v)*Math.abs(width)*h/w;
      const a=dx*c-dy*s,b=dy*c+dx*s;
      this.project(layer,offset+j,matrix,x,y,z,a,b,
        (sx+1+(w-2)*u)/img.width,1-(sy+1+(h-2)*v)/img.height,white,Math.min(1,alpha)*(u?1:tailFade));
    }
  }
  // Map a painted region over a surface sampled in world coordinates.
  // Share the atlas batch with the rest of the cast even for curved strips.
  surface(id,key,cols,rows,alpha,position){
    const code=atlas[id],l=this.layers.get(code);
    if(!l||alpha<=.01||l.n+cols*rows>l.max)return;
    const [sx,sy,w,h]=frames[code][key],img=l.texture.image;
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const index=4*l.n++;
      for(let k=0;k<4;k++){
        const u=(i+Number(k===1||k===2))/cols,v=(j+Number(k>=2))/rows;
        position(point,u,v);
        l.vertex(index+k,point.x,point.y,point.z,(sx+2+(w-4)*u)/img.width,
          1-(sy+2+(h-4)*v)/img.height,white,alpha);
      }
    }
  }
  ground(id,key,x,z,r,alpha,a=0){
    this.surface(id,key,1,1,alpha,(p,u,v)=>{
      const dx=(2*u-1)*r,dz=(2*v-1)*r;
      p.set(x+dx*cos(a)-dz*sin(a),.053,z+dx*sin(a)+dz*cos(a));
    });
  }
  project(layer,i,m,x,y,z,a,b,u,v,c,alpha){
    layer.vertex(i,x+a*m[0]+b*m[4],y+a*m[1]+b*m[5],z+a*m[2]+b*m[6],u,v,c,alpha);
  }
  glint(x,y,z,r,c,opacity){
    const l=this.ink,m=this.right;
    if(this.reduced||opacity<.04||l.n+3>l.max)return;
    for(let k=0;k<3;k++){
      const size=k===0?r:k===1?r*1.42:r*.079;
      const height=k===0?r:k===1?r*.087:r*.91;
      const i=4*l.n++;
      for(let j=0;j<4;j++){
        const u=j===1||j===2?1:0,v=j>=2?1:0;
        this.project(l,i+j,m,x,y,z,size*(2*u-1),height*(2*v-1),
          .004+u*.487,v,k?white:c,opacity*(k?1:.54));
      }
    }
  }
  pool(x,z,r,c,opacity){
    const l=this.ink;
    if(l.n>=l.max)return;
    const i=4*l.n++;
    for(let k=0;k<4;k++){
      const u=k===1||k===2?1:0,v=k>=2?1:0;
      l.vertex(i+k,x+r*(2*u-1),.034,z+r*(2*v-1),.004+u*.487,v,c,opacity);
    }
  }
  // Join world-space samples with a camera-facing strip. Adjacent segments
  // reuse the same edge to avoid seams at the tip or on a tight turn.
  path(count,width,color,alpha,sample){
    const l=this.ink,m=this.right;
    if(alpha<=.01||l.n+count>l.max)return;
    let x,y,z,ax=0,ay=0;
    for(let i=0;i<=count;i++){
      const u=i/count;
      sample(point,u);
      if(i){
        const dx=point.x-x,dy=point.y-y,dz=point.z-z;
        const a=dx*m[0]+dy*m[1]+dz*m[2],b=dx*m[4]+dy*m[5]+dz*m[6];
        const r=width*Math.sqrt(Math.max(0,sin(Math.PI*u)))/Math.max(.001,Math.hypot(a,b));
        const bx=-b*r,by=a*r,j=4*l.n++;
        this.project(l,j,m,x,y,z,-ax,-ay,.75,0,color,alpha);
        this.project(l,j+1,m,point.x,point.y,point.z,-bx,-by,.75,0,color,alpha);
        this.project(l,j+2,m,point.x,point.y,point.z,bx,by,.75,1,color,alpha);
        this.project(l,j+3,m,x,y,z,ax,ay,.75,1,color,alpha);
        ax=bx;ay=by;
      }
      x=point.x;y=point.y;z=point.z;
    }
  }
}
