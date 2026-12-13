import {SkinManager,readSkinCatalog,wardrobePreferenceKey} from "./skins.mjs";
import {cleanReference,createRigPainter} from "./sandbox.mjs";

export async function setupDuelSkins(camera){
  const resources=new Map();
  const load=character=>{
    if(!resources.has(character)){
      const image=new Image();
      image.src="/duel/art/"+character+"_action.png";
      resources.set(character,Promise.all([readSkinCatalog(character),image.decode()])
        .then(([catalog])=>({catalog,source:cleanReference(image)}))
        .catch(error=>{resources.delete(character);throw error}));
    }
    return resources.get(character);
  };
  const slots=new Map();
  camera.reviewSprite=(fighter,...args)=>{
    const entry=slots.get(fighter.slot);
    return fighter.cosmetics&&entry?.character===fighter.id&&entry.ready?entry.painter.sprite(fighter,...args):null;
  };
  camera.reviewRigResources=()=>[...slots.values()].map(({wardrobe,painter})=>({
    decodedBytes:wardrobe?.memoryBytes??0,
    workingBytes:painter?painter.width*painter.height*4:0
  }));
  return fighters=>{
    const requests=[];
    for(const [slot,entry] of slots){
      if(!fighters.some(fighter=>fighter.slot===slot&&fighter.cosmetics))slots.delete(slot);
    }
    for(const fighter of fighters){
      if(!wardrobePreferenceKey(fighter.id)||!fighter.cosmetics)continue;
      const key=JSON.stringify(fighter.cosmetics);
      let entry=slots.get(fighter.slot);
      if(entry?.character!==fighter.id){
        entry={character:fighter.id,key:null,ready:false};
        slots.set(fighter.slot,entry);
      }
      if(entry.key===key){
        if(entry.pending)requests.push(entry.pending);
        continue;
      }
      entry.key=key;
      const current=entry;
      const task=load(fighter.id).then(async({catalog,source})=>{
        if(slots.get(fighter.slot)!==current||current.key!==key)return;
        const selection=Object.fromEntries(Object.entries(catalog).map(([kind,ids])=>{
          const id=fighter.cosmetics[kind];
          return [kind,ids.includes(id)?id:ids[0]];
        }));
        current.wardrobe??=new SkinManager({approved:source,character:fighter.id});
        current.painter??=createRigPainter(source,current.wardrobe,{network:true,character:fighter.id});
        if(await current.wardrobe.select(selection))current.ready=true;
      }).catch(()=>{
        // Retry on a fresh match after transient failures. Atlas remains available.
        if(current.pending===task)current.key=null;
      }).finally(()=>{if(current.pending===task)current.pending=null;});
      current.pending=task;
      requests.push(task);
    }
    return Promise.all(requests);
  };
}
