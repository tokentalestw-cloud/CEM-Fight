import {highPortrait,drawPortrait,pilotFor} from "./depth.mjs";
// Authored square crops in original atlas pixels. Keep glasses, hair and signature accessories.
const crops = {
  fu:[24,0,151,218], sheng:[30,0,155,218], xiang:[29,0,158,218],
  qi:[34,0,151,218], xuan:[25,0,156,206], chi:[21,0,151,206],
  min:[28,0,141,206], wei:[15,0,145,206], yun:[14,0,146,206]
};
export function portraitCrop(id) { return Object.hasOwn(crops,id) ? crops[id] : null; }

export function faceTile(id, color) {
  const frame=document.createElement("span"), image=new Image();
  const [x,y,size,width]=crops[id];
  frame.className="researcher-face";
  frame.style.setProperty("--tone",color);
  image.alt="";
  const hd=highPortrait(id);
  if(hd){
    const upgrade=()=>{
      if(frame.dataset.hd)return;
      const surface=document.createElement("canvas");
      surface.width=surface.height=504;
      if(document.body.classList.contains("solo-campaign")){
        surface.width=408;surface.height=534;
        if(hd.naturalWidth!==2172)return;
        surface.getContext("2d").drawImage(hd,pilotFor(id).x+48,0,408,534,0,0,408,534);
      }else if(!drawPortrait(surface.getContext("2d"),id,0,0,504))return;
      surface.style.cssText="width:100%;height:auto;left:0;top:0";
      frame.dataset.hd=id;
      frame.replaceChildren(surface);
    };
    if(hd.complete)upgrade();
    else hd.addEventListener("load",upgrade,{once:true});
    if(frame.dataset.hd)return frame;
  }
  image.src="/duel/art/"+id+"_portrait.png";
  image.style.cssText=`width:${100*width/size}%;height:auto;left:${-100*x/size}%;top:${-100*y/size}%`;
  image.addEventListener("load",()=>{
    if(frame.dataset.hd)return;
    const canvas=edgeCleanPortrait(image);
    canvas.style.cssText=image.style.cssText;
    frame.append(canvas);
    image.hidden=true;
  },{once:true});
  frame.append(image);
  return frame;
}

// Correct chroma spill only at the alpha boundary. Leave clothing, skin and hair interiors untouched.
const cleaned=new WeakMap();
export function edgeCleanPortrait(image) {
  if (cleaned.has(image)) return cleaned.get(image);
  if (typeof document==="undefined" || !image.naturalWidth) return image;
  const canvas=document.createElement("canvas");
  const w=canvas.width=image.naturalWidth,h=canvas.height=image.naturalHeight;
  const ctx=canvas.getContext("2d");
  ctx.drawImage(image,0,0);
  const pixels=ctx.getImageData(0,0,w,h), data=pixels.data;
  for (let i=0;i<data.length;i+=4) {
    if (!data[i+3] || data[i+1]-Math.max(data[i],data[i+2])<12) continue;
    if (data[i+3]<245 || data[i-1]<180 || data[i+7]<180 ||
        data[i-w*4+3]<180 || data[i+w*4+3]<180) {
      data[i+1]=Math.round((data[i]+data[i+2])/2);
    }
  }
  ctx.putImageData(pixels,0,0);
  cleaned.set(image,canvas);
  return canvas;
}
