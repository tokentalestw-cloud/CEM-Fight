import {readFile} from "node:fs/promises";
import {validateDefinition} from "../deployment/duel/rig-review/skins.mjs";

const directory=new URL("../deployment/duel/rig-review/skins/",import.meta.url);
const assets=new URL("../assets/",import.meta.url);
const json=async url=>JSON.parse(await readFile(url,"utf8"));
const catalogs=await Promise.all(["catalog.json","fu-catalog.json","sheng-catalog.json","qi-catalog.json","xuan-catalog.json","chi-catalog.json","min-catalog.json","wei-catalog.json","yun-catalog.json"].map(name=>json(new URL(name,directory))));
const signature=Buffer.from([137,80,78,71,13,10,26,10]);
const validated=new Set();
for(const catalog of catalogs)for(const [kind,ids] of Object.entries(catalog)){
  for(const id of ids){
    const def=validateDefinition(await json(new URL(id+".json",directory)));
    if(def.id!==id||def.kind!==kind)throw new Error("Catalog mismatch: "+id);
    const sizes={};
    for(const [alias,path] of Object.entries(def.sources)){
      const png=await readFile(new URL(path,assets));
      if(!png.subarray(0,8).equals(signature)||png.byteLength<33||
         png.toString("ascii",12,16)!=="IHDR"||png[25]!==6)throw new Error("Expected an RGBA PNG: "+path);
      sizes[alias]=[png.readUInt32BE(16),png.readUInt32BE(20)];
    }
    validateDefinition(def,sizes);
    if(validated.has(id))continue;
    validated.add(id);
    console.log(id,def.layers.length+" attachments",Object.values(sizes));
  }
}
