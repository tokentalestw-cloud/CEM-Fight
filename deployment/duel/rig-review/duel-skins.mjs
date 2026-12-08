import {SkinManager,readSkinCatalog} from "./skins.mjs";
import {cleanReference,createRigPainter} from "./sandbox.mjs";

export async function setupDuelSkins(camera){
  const image=new Image();
  image.src="/duel/art/xiang_action.png";
  const [catalog]=await Promise.all([readSkinCatalog(),image.decode()]);
  const source=cleanReference(image);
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
      if(fighter.id!=="xiang"||!fighter.cosmetics)continue;
      const selection=Object.fromEntries(Object.entries(catalog).map(([kind,ids])=>{
        const id=fighter.cosmetics[kind];
        return [kind,ids.includes(id)?id:ids[0]];
      }));
      const key=Object.values(selection).join("/");
      if(slots.get(fighter.slot)?.key===key)continue;
      const wardrobe=new SkinManager({approved:source});
      const entry={key,painter:createRigPainter(source,wardrobe,{network:true}),ready:false};
      slots.set(fighter.slot,entry);
      wardrobe.select(selection).then(ok=>{entry.ready=ok;}).catch(()=>{});
    }
  };
}
