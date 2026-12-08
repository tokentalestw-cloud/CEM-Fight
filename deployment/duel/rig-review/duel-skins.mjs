import {SkinManager,readSkinCatalog} from "./skins.mjs";
import {cleanReference,createRigPainter} from "./sandbox.mjs";

export async function setupDuelSkins(camera){
  const resources=new Map();
  const load=character=>{
    if(!resources.has(character)){
      const image=new Image();
      image.src="/duel/art/"+character+"_action.png";
      resources.set(character,Promise.all([readSkinCatalog(character),image.decode()])
        .then(([catalog])=>({catalog,source:cleanReference(image)})));
    }
    return resources.get(character);
  };
  const slots=new Map();
  camera.reviewSprite=(fighter,...args)=>{
    const entry=slots.get(fighter.slot);
    return fighter.cosmetics&&entry?.ready?entry.painter.sprite(fighter,...args):null;
  };
  return fighters=>{
    for(const [slot,entry] of slots){
      if(!fighters.some(fighter=>fighter.slot===slot&&fighter.cosmetics))slots.delete(slot);
    }
    for(const fighter of fighters){
      if(!["xiang","fu"].includes(fighter.id)||!fighter.cosmetics)continue;
      const key=JSON.stringify([fighter.id,fighter.cosmetics]);
      if(slots.get(fighter.slot)?.key===key)continue;
      const entry={key,ready:false};
      slots.set(fighter.slot,entry);
      load(fighter.id).then(async({catalog,source})=>{
        const selection=Object.fromEntries(Object.entries(catalog).map(([kind,ids])=>{
          const id=fighter.cosmetics[kind];
          return [kind,ids.includes(id)?id:ids[0]];
        }));
        const wardrobe=new SkinManager({approved:source,character:fighter.id});
        entry.painter=createRigPainter(source,wardrobe,{network:true,character:fighter.id});
        entry.ready=await wardrobe.select(selection);
      }).catch(()=>{});
    }
  };
}
