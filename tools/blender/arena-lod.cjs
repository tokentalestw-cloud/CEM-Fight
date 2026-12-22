// Offline only. npm install --no-save meshoptimizer@0.24.0
// Keep all original vertex data, skin weights, UVs, expression targets and bind poses.
// Emit only replacement triangle indices, so the portrait GLBs remain the source of truth.
const {MeshoptSimplifier:mesh}=require('meshoptimizer');
const fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'../../assets/researchers');
(async()=>{
  await mesh.ready;
  for(const file of fs.readdirSync(dir).filter(n=>n.endsWith('.glb'))){
    const bytes=fs.readFileSync(path.join(dir,file));
    const end=20+bytes.readUInt32LE(12);
    const doc=JSON.parse(bytes.subarray(20,end));
    function array(id,Type,n){
      const a=doc.accessors[id],v=doc.bufferViews[a.bufferView];
      if(v.byteStride || a.sparse || (Type===Uint16Array?a.componentType!==5123:a.componentType!==5126))throw Error(file);
      return new Type(bytes.buffer,bytes.byteOffset+end+8+(v.byteOffset||0)+(a.byteOffset||0),a.count*n);
    }
    const buffers=[];
    for(const p of doc.meshes[0].primitives){
      const pos=array(p.attributes.POSITION,Float32Array,3);
      const index=array(p.indices,Uint16Array,1);
      const original=Buffer.from(index.buffer,index.byteOffset,index.byteLength);
      // Keep small face and garment panels intact; simplify the high density sculpt.
      // Cap the new hair ribbons and costume details to the same per-actor
      // combat budget as R03. Preserve the standalone art and close-ups.
      const ratio=file==='xiang.glb'?(p.material===2?.16:index.length>50000?.37:1)
        :p.material===2?.235:p.material===0?.31:1;
      const reduced=ratio===1?index:mesh.simplify(new Uint32Array(index),pos,3,Math.floor(index.length*ratio/3)*3,.005)[0];
      const header=Buffer.alloc(12);
      header.writeUInt32LE(index.length);
      header.writeUInt32LE(pos.length/3,4);
      header.writeUInt32LE(reduced.length,8);
      buffers.push(header,ratio===1?original:Buffer.from(Uint16Array.from(reduced).buffer));
      console.log(file,index.length/3,'->',reduced.length/3);
    }
    fs.writeFileSync(path.join(dir,file.replace('.glb','.lod.bin')),Buffer.concat(buffers));
  }
})().catch(e=>{console.error(e);process.exitCode=1});
