// Sidecars have no textures or animation tracks. Validate the entire set before
// switching indices so a stale download never produces a half-updated rig.
export function combatIndices(buffer,geometries){
  if(!buffer)return false;
  const bytes=new DataView(buffer);
  let offset=0;
  const replacements=[];
  for(const geometry of geometries){
    if(offset+12>bytes.byteLength)return false;
    const full=bytes.getUint32(offset,true),n=bytes.getUint32(offset+4,true);
    const count=bytes.getUint32(offset+8,true);
    offset+=12;
    if(full!==geometry.index.count || n!==geometry.attributes.position.count ||
       count>full || !count || count%3 || offset+count*2>bytes.byteLength)return false;
    const array=new Uint16Array(buffer,offset,count);
    for(let i=0;i<count;i++)if(array[i]>=n)return false;
    replacements.push(array);
    offset+=count*2;
  }
  if(offset!==bytes.byteLength)return false;
  for(let i=0;i<geometries.length;i++){
    const geom=geometries[i];
    if(geom.index.count!==replacements[i].length)
      geom.setIndex(new geom.index.constructor(replacements[i],1));
  }
  return true;
}
