import {headFactor,depthPreview,largeHeads} from "../training/depth.mjs";
import {attachmentTransforms,originalOrder,drawSeamPatches} from "./rig.mjs";

export const defaults=Object.freeze({skin:"original",weapon:"energy",accessory:"default"});
const kinds=Object.keys(defaults);
const builtInSlots=new Set([...originalOrder,"backHand"]);
const pair=v=>Array.isArray(v)&&v.length===2&&v.every(Number.isFinite);
const pngPath=/^(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.png$/i;
const safeId=/^[a-z][a-z0-9_-]*$/i;
const fail=message=>{throw new Error(message);};
const bounds=(r,w,h)=>Array.isArray(r)&&r.length===4&&r.every(Number.isInteger)&&
  r[0]>=0&&r[1]>=0&&r[2]>0&&r[3]>0&&r[0]+r[2]<=w&&r[1]+r[3]<=h;

export function validateDefinition(def,sizes={}){
  if(!def||!safeId.test(def.id??"")||!kinds.includes(def.kind)||typeof def.label!=="string"||
      !def.sources||typeof def.sources!=="object"||Array.isArray(def.sources)||!Array.isArray(def.layers))fail("Invalid skin definition");
  if(Object.values(def.sources).some(path=>typeof path!=="string"||!pngPath.test(path)))fail("Invalid PNG path");
  const available=new Set(builtInSlots);
  for(const bone of def.bones??[]){
    if(!safeId.test(bone.id??"")||available.has(bone.id)||!available.has(bone.parent)||
      !pair(bone.offset)||!Number.isFinite(bone.factor)||!Number.isFinite(bone.limit)||bone.limit<0||bone.limit>90)fail("Invalid clothing bone");
    available.add(bone.id);
  }
  const ids=new Set();
  for(const layer of def.layers){
    const [w,h]=sizes[layer.source]??[4096,4096];
    if(!safeId.test(layer.id??"")||ids.has(layer.id)||!available.has(layer.slot)||
        !Object.hasOwn(def.sources,layer.source)||!bounds(layer.crop,w,h)||!pair(layer.pivot)||
        !Number.isInteger(layer.order)||Math.abs(layer.order)>10000)fail("Invalid attachment: "+layer.id);
    const [, ,cw,ch]=layer.crop;
    if(layer.clip&&!bounds(layer.clip,cw,ch))fail("Invalid attachment clip: "+layer.id);
    if(layer.mask&&(!Array.isArray(layer.mask)||layer.mask.length<3||!layer.mask.every(p=>
      pair(p)&&p[0]>=0&&p[1]>=0&&p[0]<=cw&&p[1]<=ch)))fail("Invalid attachment mask: "+layer.id);
    if(layer.scale&&(!pair(layer.scale)||layer.scale.some(v=>v<=0||v>3)))fail("Invalid attachment scale: "+layer.id);
    if(layer.offset&&!pair(layer.offset))fail("Invalid attachment offset: "+layer.id);
    if(layer.rotation!==undefined&&(!Number.isFinite(layer.rotation)||Math.abs(layer.rotation)>360))fail("Invalid attachment rotation");
    ids.add(layer.id);
  }
  return def;
}

const readJSON=async url=>{
  const response=await fetch(url);
  if(!response.ok)fail("Unable to load "+url);
  return response.json();
};

const pilotCodes={fu:"r01",sheng:"r02",xiang:"r03",qi:"r04",xuan:"r05",chi:"r06",min:"r07",wei:"r08",yun:"r09"};

export async function readSkinCatalog(character="xiang"){
  const id=Object.hasOwn(pilotCodes,character)&&character!=="xiang"?character+"-catalog":"catalog";
  return readJSON(new URL("./skins/"+id+".json",import.meta.url));
}

export function wardrobePreferenceKey(character){
  return Object.hasOwn(pilotCodes,character)?"cem."+pilotCodes[character]+".wardrobe.v1":null;
}

// Native coordinates in yun_action.png. Keep the full hair silhouette and exclude the baked molecule.
const yunDetail={
 "head": {
  "crop": [0,0,169,245],
  "pivot": [142,142],
  "mask": [
   [0,0],
   [169,0],
   [169,121],
   [153,141],
   [128,142],
   [102,132],
   [69,140],
   [58,194],
   [89,241],
   [0,245]
  ]
 },
 "hand": {
  "crop": [156,101,61,72],
  "pivot": [59,62],
  "mask": [
   [0,50],
   [33,1],
   [59,1],
   [61,40],
   [28,51],
   [15,69]
  ]
 },
 "blade": {
  "crop": [186,118,126,102],
  "pivot": [29,45],
  "mask": [
   [0,84],
   [51,8],
   [123,0],
   [125,11],
   [64,84],
   [40,100],
   [25,87]
  ]
 }
};

// Full crown and collar outlines in each original sheet. Pivot stays at the neck.
const headShapes={
  chi:[[148,142],[0,0],[190,0],[184,131],[165,141],[103,119],[74,152],[98,223],[0,223]],
  xuan:[[152,135],[0,0],[207,0],[193,103],[219,152],[167,118],[111,117],[80,157],[88,210],[0,210]],
  min:[[152,137],[63,0],[172,0],[170,96],[177,112],[159,153],[144,162],[111,138],[87,129],[63,139]],
  wei:[[234,130],[70,0],[257,0],[258,83],[246,113],[233,127],[200,98],[158,105],[149,145],[102,176],[70,176]]
};
function fitHead(def,id){
  const layer=def.layers.find(l=>l.id==="head" && l.source==="approved");
  if(!layer || !Object.hasOwn(headShapes,id))return;
  const [pivot,...mask]=headShapes[id];
  layer.crop=[0,0,Math.max(...mask.map(p=>p[0])),Math.max(...mask.map(p=>p[1]))];
  layer.pivot=pivot;
  layer.mask=mask;
}

// Only the trailing ends of long hair, in source pixels. Do not rotate
// glasses, cheeks, the cap or the collar independently of the head.
const locks={xuan:69,chi:61,wei:133,yun:45};
export class SkinManager {
  constructor({approved,character="xiang", budget=6*1024*1024}={}){
    this.approved=approved;
    this.character=character;
    this.budget=budget;
    this.images=new Map();
    this.token=0;
    this.active=null;
    this.revision=0;
  }
  async definition(id){
    if(!safeId.test(id??""))fail("Invalid definition ID");
    const def=await readJSON(new URL("./skins/"+id+".json",import.meta.url));
    if(depthPreview && this.character==="yun" && ["yun-field","yun-alt","yun-equipment"].includes(id)){
      for(const layer of def.layers)if(Object.hasOwn(yunDetail,layer.id))Object.assign(layer,yunDetail[layer.id]);
    }
    if(largeHeads)fitHead(def,this.character);
    if(largeHeads && id==="xuan-equipment"){
      // Keep the book cover, spine and supporting fingers, excluding baked leaves.
      Object.assign(def.layers.find(l=>l.slot==="blade"),{
        crop:[215,87,133,111],pivot:[23,96],
        mask:[[0,77],[39,8],[91,17],[126,4],[91,72],[49,110],[34,96],[36,87]]
      });
    }
    return validateDefinition(def);
  }
  async image(path){
    if(path===this.character+"_action.png"&&this.approved)return this.approved;
    const cached=this.images.get(path);
    if(cached){
      this.images.delete(path);this.images.set(path,cached);
      return cached;
    }
    const image=new Image();
    image.src="/duel/art/"+path;
    await image.decode();
    return image;
  }
  async select(selection){
    const token=++this.token;
    const definitions=await Promise.all(kinds.map(kind=>this.definition(selection[kind]??defaults[kind])));
    if(definitions.some((def,index)=>def.kind!==kinds[index]))fail("Incorrect manifest kind");
    const paths=[...new Set(definitions.flatMap(def=>Object.values(def.sources)))];
    const pictures=new Map(await Promise.all(paths.map(async path=>[path,await this.image(path)])));
    if(token!==this.token)return false;
    const layers=definitions.flatMap(def=>{
      const sizes=Object.fromEntries(Object.entries(def.sources).map(([alias,path])=>{
        const img=pictures.get(path);return [alias,[img.width,img.height]];
      }));
      validateDefinition(def,sizes);
      return def.layers.map(layer=>({...layer,image:pictures.get(def.sources[layer.source])}));
    }).sort((a,b)=>a.order-b.order);
    const activeBytes=[...pictures.values()].reduce((n,image)=>n+image.width*image.height*4,0);
    if(activeBytes>this.budget)fail("Outfit exceeds image budget");
    for(const [path,img] of pictures){
      if(img!==this.approved){this.images.delete(path);this.images.set(path,img);}
    }
    for(const path of this.images.keys()){
      if(this.memoryBytes<=this.budget)break;
      if(!pictures.has(path))this.images.delete(path);
    }
    this.active={layers,definitions,activeBytes};
    this.revision++;
    return true;
  }
  get memoryBytes(){
    const pinned=this.approved?this.approved.width*this.approved.height*4:0;
    return pinned+[...this.images.values()].reduce((n,image)=>n+image.width*image.height*4,0);
  }
  draw(ctx,pose,{repaired=true}={}){
    if(!this.active)return false;
    const [skin]=this.active.definitions;
    if(skin.patches&&repaired&&this.approved)drawSeamPatches(ctx,this.approved,pose);
    const transforms=attachmentTransforms(pose);
    for(const def of this.active.definitions)for(const bone of def.bones??[]){
      const parent=transforms[bone.parent];
      const [x,y]=bone.offset,s=Math.sin(parent.rotation),c=Math.cos(parent.rotation);
      const limit=bone.limit*Math.PI/180;
      const swing=Math.max(-limit,Math.min(limit,(pose.coat-pose.turn)*bone.factor));
      transforms[bone.id]={point:[parent.point[0]+x*c-y*s,parent.point[1]+x*s+y*c],rotation:parent.rotation+swing};
    }
    for(const layer of this.active.layers){
      const {point,rotation}=transforms[layer.slot];
      const [x,y,w,h]=layer.crop;
      ctx.save();ctx.translate(...point);ctx.rotate(rotation+(layer.rotation??0)*Math.PI/180);
      // Hair and face share the same neck-space pivot, including on mirrored poses.
      if(layer.slot==="head"){
        const factor=headFactor(this.character);
        if(factor!==1)ctx.scale(factor,factor);
      }
      ctx.translate(...(layer.offset??[0,0]));ctx.scale(...(layer.scale??[1,1]));
      ctx.translate(-layer.pivot[0],-layer.pivot[1]);
      if(layer.mask){
        ctx.beginPath();
        layer.mask.forEach((p,index)=>index===0?ctx.moveTo(...p):ctx.lineTo(...p));
        ctx.closePath();ctx.clip();
      }
      if(layer.clip){ctx.beginPath();ctx.rect(...layer.clip);ctx.clip();}
      const lock=pose.hairLag && layer.id==="head" && locks[this.character];
      if(lock){
        const u=lock;
        ctx.save();
        // The join stays fixed along its entire length. Only the ends lag.
        const slope=Math.tan(pose.hairLag);
        ctx.transform(1,slope,0,1,0,-u*slope);
        ctx.drawImage(layer.image,x,y,u+1,h,0,0,u+1,h);
        ctx.restore();
        ctx.drawImage(layer.image,x+u,y,w-u,h,u,0,w-u,h);
      }else ctx.drawImage(layer.image,x,y,w,h,0,0,w,h);
      ctx.restore();
    }
    return true;
  }
}

export async function connectSkinControls(manager,controls,onChange=()=>{}){
  const catalog=await readSkinCatalog(manager.character);
  const initial=Object.fromEntries(kinds.map(kind=>[kind,catalog[kind][0]]));
  const preferenceKey=wardrobePreferenceKey(manager.character);
  let preference=null;
  try{preference=JSON.parse(localStorage.getItem(preferenceKey));}catch{}
  const selection=()=>Object.fromEntries(kinds.map(kind=>[kind,controls[kind].value]));
  let selectionVersion=0;
  const apply=async()=>{
    const version=++selectionVersion;
    controls.status.textContent="載入中…";
    try{
      const changed=await manager.select(selection());
      if(changed){
        controls.status.textContent=manager.active.definitions.map(def=>def.label).join(" · ");
        try{localStorage.setItem(preferenceKey,JSON.stringify(selection()));}catch{}
        onChange();
      }
    }catch(error){if(version===selectionVersion)controls.status.textContent=error.message;}
  };
  for(const kind of kinds){
    const labels=await Promise.all(catalog[kind].map(id=>manager.definition(id)));
    for(const def of labels)controls[kind].add(new Option(def.label,def.id));
    controls[kind].value=catalog[kind].includes(preference?.[kind])?preference[kind]:initial[kind];
    controls[kind].onchange=apply;
  }
  await apply();
}
