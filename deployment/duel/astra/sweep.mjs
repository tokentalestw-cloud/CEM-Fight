import * as T from './build/three.module.min.js';

// Each sample is a pair of points on the actual weapon or glove. Keep the
// strip in world space so that it follows both wrist rotation and lunges.
const samples=8;
// Rig-local start/end of a stroke. Gear +Y follows the grip axis, +Z
// runs across the shield. Keep a small book/page glint for the casters.
const strokes={
  xiang:['Gear_R',.29,1.04,0x62cfff],
  wei:['Gear_R',.29,.76,0xffea63],
  fu:['Hand_R',-.082,.18,0xffb45c],
  sheng:['Gear_L',.245,.245,0xb6d050,.29],
  qi:['Gear_L',.12,.34,0xda8aff],
  min:['Gear_L',.09,.34,0x48f5ec],
  xuan:['Gear_L',.12,.33,0x9ef457],
  yun:['Gear_L',.09,.31,0xff7395],
  chi:['Gear_L',.03,.25,0xffca68]
};
export class Sweep {
  constructor(scene){
    const geometry=new T.BufferGeometry(),indices=[],colors=[];
    const positions=this.positions=new T.BufferAttribute(new Float32Array(samples*6),3);
    positions.setUsage(T.DynamicDrawUsage);
    for(let i=0;i<samples;i++){
      const k=2*i, fade=(1-i/samples)**1.7;
      colors.push(.04*fade,.12*fade,.24*fade,.78*fade,fade,fade);
      if(i)indices.push(k-2,k-1,k,k,k-1,k+1);
    }
    geometry.setAttribute('position',positions);
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.setIndex(indices);
    const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,forceSinglePass:true});
    const mesh=this.mesh=new T.Mesh(geometry,mat);
    mesh.frustumCulled=false;
    scene.add(mesh);
    this.end=new T.Vector3();
    this.reset();
  }
  reset(){this.mesh.visible=false;this.count=0;this.lastAge=-1;}
  update(f,rig,age,offhand=false){
    const boxer=f.id==='fu';
    const stroke=strokes[f.id];
    if(!rig||!f.move||!stroke||
       age<f.move.start-3||age>f.move.activeEnd+4||f.moveKey==='awaken'){
      this.reset();return;
    }
    if(this.state!==f.state||age<this.lastAge||this.id!==f.id)this.reset();
    this.state=f.state;this.id=f.id;
    // Don't consume the visual history while the simulation is holding a hit.
    if(age===this.lastAge){this.mesh.visible=this.count>1;return;}
    this.lastAge=age;
    const joint=offhand?'Gear_L':boxer&&f.state==='Attack2'?'Hand_L':stroke[0];
    const bone=rig.joints[joint].bone;
    bone.updateWorldMatrix(true,false);
    const attr=this.positions;
    attr.array.copyWithin(6,0,attr.array.length-6);
    const reach=stroke[4]??0;
    const edge=f.id==='chi'?.29:0;
    const point=this.end.set(edge,stroke[1],-reach).applyMatrix4(bone.matrixWorld);
    attr.setXYZ(0,point.x,point.y,point.z);
    point.set(edge,stroke[2],reach).applyMatrix4(bone.matrixWorld);
    attr.setXYZ(1,point.x,point.y,point.z);
    attr.needsUpdate=true;
    this.count=Math.min(samples,this.count+1);
    this.mesh.geometry.setDrawRange(0,6*(this.count-1));
    this.mesh.material.color.set(stroke[3]);
    this.mesh.material.opacity=.72*Math.min(1,(f.move.activeEnd+4-age)/5);
    this.mesh.visible=this.count>1;
  }
}
