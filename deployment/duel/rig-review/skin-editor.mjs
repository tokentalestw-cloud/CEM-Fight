import {SkinManager,readSkinCatalog,validateDefinition} from "./skins.mjs";

const required=["head","torso","frontUpper","frontLower","frontBoot","backUpper",
  "backLower","backBoot","armUpper","armLower","hand","backArmUpper","backArmLower"];
const textureBudget=6*1024*1024;
const $=id=>document.getElementById("import-"+id);

async function decodePNG(file){
  const header=new DataView(await file.slice(0,33).arrayBuffer());
  if(header.byteLength!==33||header.getUint32(0)!==0x89504e47||
    header.getUint32(4)!==0x0d0a1a0a||header.getUint32(12)!==0x49484452||
    header.getUint8(25)!==6)throw new Error(file.name+" 必須使用 RGBA PNG");
  const w=header.getUint32(16),h=header.getUint32(20);
  if(!w||!h||w*h*4>textureBudget)throw new Error(file.name+" 超出貼圖預算");
  return createImageBitmap(file);
}

class PreviewWardrobe extends SkinManager {
  constructor(approved,manifest,pictures,character){
    super({approved,character});
    this.manifest=manifest;
    this.pictures=pictures;
  }
  async definition(id){
    return id===this.manifest.id?this.manifest:super.definition(id);
  }
  async image(path){
    return this.pictures.get(path)??super.image(path);
  }
}

export function setupSkinEditor({source,actions,character="xiang",drawPreview,onPreview}){
  $("batch").textContent=Object.keys(actions).length+" 狀態預覽";
  const canvas=$("pivot"),ctx=canvas.getContext("2d",{willReadFrequently:true});
  const status=$("status");
  let manifest, pictures, manager, version=0, dragging=false;
  const layer=()=>manifest?.layers.find(item=>item.id===$("layer").value);

  function drawPivot(){
    ctx.clearRect(0,0,canvas.width,canvas.height);
    const item=layer();
    if(!item)return null;
    const [x,y,w,h]=item.crop;
    const scale=Math.min((canvas.width-20)/w,(canvas.height-20)/h);
    const left=(canvas.width-w*scale)/2,top=(canvas.height-h*scale)/2;
    ctx.drawImage(pictures.get(manifest.sources[item.source]),x,y,w,h,left,top,w*scale,h*scale);
    ctx.fillStyle="#ffe996";
    ctx.beginPath();
    ctx.arc(left+item.pivot[0]*scale,top+item.pivot[1]*scale,5,0,Math.PI*2);
    ctx.fill();
    return {left,top,scale,w,h};
  }

  function showLayer(){
    const item=layer();
    if(!item)return;
    [$("x").value,$("y").value]=item.scale??[1,1];
    $("order").value=item.order;
    drawPivot();
  }

  async function preview(def,images){
    const slots=new Set(def.layers.map(item=>item.slot));
    const missing=required.filter(slot=>!slots.has(slot));
    if(missing.length)throw new Error("缺少必要圖層 "+missing.join("、"));
    const sizes=Object.fromEntries(Object.entries(def.sources).map(([alias,path])=>{
      const image=images.get(path);
      return [alias,[image.width,image.height]];
    }));
    validateDefinition(def,sizes);
    const orders=new Set();
    const warnings=[];
    for(const item of def.layers){
      const [, ,w,h]=item.crop;
      if(item.pivot.some((point,i)=>point<0||point>[w,h][i]))warnings.push(item.id+" 錨點在切片外");
      if(orders.has(item.order))warnings.push(item.id+" 與其他圖層使用相同順序");
      orders.add(item.order);
    }
    const candidate=new PreviewWardrobe(source,structuredClone(def),images,character);
    await candidate.select({skin:def.id,weapon:(await readSkinCatalog(character)).weapon[0]});
    return {candidate,warnings};
  }

  function install(result){
    manager=result.candidate;
    onPreview(manager);
    $("results").replaceChildren();
    status.textContent="已試穿 "+manager.manifest.label+(result.warnings.length?"。"+result.warnings.join("；"):"");
  }

  $("preview").onclick=async()=>{
    const request=++version, loaded=new Map();
    try{
      const file=$("manifest").files[0];
      if(!file||file.size>65536)throw new Error("請選擇 64 KiB 以下的 JSON 設定");
      const def=validateDefinition(JSON.parse(await file.text()));
      const catalog=await readSkinCatalog(character);
      if(def.kind!=="skin"||Object.values(catalog).flat().includes(def.id))
        throw new Error("請使用新的服裝 ID");
      const files=[...$("pngs").files];
      let bytes=0;
      for(const path of new Set(Object.values(def.sources))){
        const matches=files.filter(png=>png.name===path.split("/").at(-1));
        if(matches.length!==1)throw new Error("找不到唯一的 PNG 圖層 "+path);
        const image=await decodePNG(matches[0]);
        loaded.set(path,image);
        bytes+=image.width*image.height*4;
        if(bytes>textureBudget)throw new Error("匯入貼圖超出預算");
      }
      if([...loaded.values()].some(image=>{
        const probe=document.createElement("canvas");
        probe.width=image.width;probe.height=image.height;
        const pixels=probe.getContext("2d");
        pixels.drawImage(image,0,0);
        let visible=false,transparent=false;
        const data=pixels.getImageData(0,0,image.width,image.height).data;
        for(let i=3;i<data.length;i+=4){visible||=data[i]>0;transparent||=data[i]===0;}
        return !visible||!transparent;
      }))throw new Error("PNG 必須包含可見像素與透明背景");
      const result=await preview(def,loaded);
      if(request!==version)return;
      for(const image of pictures?.values()??[])image.close();
      manifest=def;pictures=loaded;
      $("layer").replaceChildren(...def.layers.map(item=>new Option(item.id,item.id)));
      showLayer();
      install(result);
    }catch(error){if(request===version)status.textContent=error.message;}
    finally{if(pictures!==loaded)for(const image of loaded.values())image.close();}
  };

  $("layer").onchange=showLayer;
  canvas.onpointerdown=event=>{
    if(!layer())return;
    dragging=true;
    canvas.setPointerCapture(event.pointerId);
  };
  canvas.onpointermove=event=>{
    if(!dragging)return;
    const {left,top,scale,w,h}=drawPivot();
    const rect=canvas.getBoundingClientRect();
    layer().pivot=[
      Math.round(Math.max(0,Math.min(w,((event.clientX-rect.left)*canvas.width/rect.width-left)/scale))),
      Math.round(Math.max(0,Math.min(h,((event.clientY-rect.top)*canvas.height/rect.height-top)/scale)))
    ];
    drawPivot();
  };
  canvas.onlostpointercapture=()=>{dragging=false;};
  $("apply").onclick=async()=>{
    if(!layer())return;
    const request=++version;
    layer().scale=[$("x").valueAsNumber,$("y").valueAsNumber];
    layer().order=$("order").valueAsNumber;
    try{
      const result=await preview(manifest,pictures);
      if(request===version)install(result);
    }catch(error){if(request===version)status.textContent=error.message;}
  };
  $("clear").onclick=()=>{
    version++;
    onPreview(null);
    $("results").replaceChildren();
    status.textContent="已回到目錄服裝";
  };
  $("export").onclick=()=>{
    if(!manager)return;
    const saved=manager.manifest;
    const url=URL.createObjectURL(new Blob([JSON.stringify(saved,null,2)+"\n"],{type:"application/json"}));
    const link=document.createElement("a");
    link.href=url;link.download=saved.id+".json";link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  $("batch").onclick=()=>{
    if(!manager)return;
    $("results").replaceChildren(...Object.entries(actions).map(([state,clip])=>{
      const tile=document.createElement("figure");
      const label=document.createElement("figcaption");
      label.textContent=clip.name+" · 起／中／收";
      const sheet=document.createElement("canvas");
      sheet.width=594;sheet.height=106;
      const cell=sheet.getContext("2d");
      for(const age of [0,Math.floor(clip.ticks/2),clip.ticks-1]){
        drawPreview(cell,state,age,manager);
        cell.translate(198,0);
      }
      tile.append(label,sheet);
      return tile;
    }));
  };
}
