// Transfer the approved likeness in local coordinates. No pose snapshots or
// flattened character renders: Blender receives actual indexed head geometry.
import * as T from '../../deployment/duel/astra/build/three.module.min.js';
import {Batch} from '../../deployment/duel/astra/batch.mjs';
import {features} from '../../deployment/duel/astra/likeness.mjs';
import {portrait} from '../../deployment/duel/astra/sculpt.mjs';
import {tone} from '../../deployment/duel/astra/actors.mjs';
import {writeFileSync} from 'node:fs';

import {patterns} from '../../deployment/duel/astra/reference.mjs';
const b=new Batch(new T.Scene(),true);
const models={};
const hair=[0x21191d,0x39231e,0x211d2a,0x1c1721,0x3f2825,0x442725,0x171419,0x3d231f,0x271e25];
for(const [slot,id] of Object.keys(features).entries()){
  b.reset();
  portrait(b,id,hair[slot],tone(id),slot>=4&&id!=='min',0,{down:0,slot});
  const parts=models[id]=[];
  for(const [name,mesh] of Object.entries(b.items)){
    if(!mesh.count)continue;
    const g=mesh.geometry,points=g.attributes.position;
    const mat=new T.Matrix4(),color=new T.Color(),v=new T.Vector3(),shade=new T.Color();
    for(let k=0;k<mesh.count;k++){
      mesh.getMatrixAt(k,mat);mesh.getColorAt(k,color);
      const vertices=[],triangles=[];
      for(let i=0;i<points.count;i++){
        v.fromBufferAttribute(points,i).applyMatrix4(mat);
        shade.copy(color);
        if(g.attributes.color)shade.multiply(new T.Color().fromBufferAttribute(g.attributes.color,i));
        vertices.push([...v.toArray(),...shade.toArray(),...(name==='face'?[g.attributes.uv.getX(i),g.attributes.uv.getY(i)]:[])]);
      }
      const index=g.index?.array??Array.from({length:points.count},(_,i)=>i);
      for(let i=0;i<index.length;i+=3)triangles.push([index[i],index[i+1],index[i+2]]);
      parts.push({name,vertices,triangles});
    }
  }
}
writeFileSync(process.argv[2],JSON.stringify({models,patterns},(_,v)=>typeof v==='number'?Math.round(v*100000)/100000:v));
