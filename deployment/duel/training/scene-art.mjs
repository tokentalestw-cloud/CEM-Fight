// Render-only material treatment. Never modifies authored simulation data or telegraphs.
const contexts=new WeakMap(), cache=new WeakMap();
const clamp=(v,min=0,max=255)=>Math.max(min,Math.min(max,v));
const rgb=(hex)=>/^#[0-9a-f]{6}$/i.test(hex??"")?[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)):[210,210,210];
export function setSceneMaterial(ctx,materials){contexts.set(ctx,materials??null);}
export function sceneColor(hex,materials,strength=.18){
 if(!materials||!/^#[0-9a-f]{6}$/i.test(hex??""))return hex;
 const light=rgb(materials.light), shade=rgb(materials.shade);
 const input=rgb(hex), lum=(input[0]*.2126+input[1]*.7152+input[2]*.0722)/255;
 return "#"+input.map((v,i)=>Math.round(clamp(v*(1-strength)+v*(.82+light[i]/255*.18)*strength+(shade[i]-60)*(1-lum)*strength*.20)).toString(16).padStart(2,"0")).join("");
}
// Remove white matte ONLY at a transparent boundary with nearby colored artwork.
// Preserve opaque interior highlights, transparent pixels, and real white subjects.
export function cleanArtPixels(data,w,h,{plant=false,materials=null,enemy=false}={}){
 const source=new Uint8ClampedArray(data);
 const light=rgb(materials?.light), shade=rgb(materials?.shade);
 let cleaned=0;
 const maxRadius=plant?7:3, edgeRadius=plant?3:2;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=(y*w+x)*4,a=source[i+3];if(!a)continue;
   let r=source[i],g=source[i+1],b=source[i+2];
   const hi=Math.max(r,g,b),lo=Math.min(r,g,b);
   // R05 source plates contain a wide neutral translucent matte, not only edge pixels.
   // Remove that diffuse backing, preserve chromatic foliage/wood and opaque painted highlights.
   if(plant&&a<246&&lo>=82&&hi-lo<=Math.max(28,hi*.27)){
     const neutrality=clamp(1-(hi-lo)/Math.max(29,hi*.28),0,1);
     const fade=clamp((246-a)/76,0,1);
     const keep=1-Math.min(.98,fade*(.80+.20*neutrality));
     data[i+3]=Math.round(a*keep);
     if(data[i+3]<5)data[i+3]=0;
     if(data[i+3]!==a)cleaned++;
   }
   if(lo>=(plant?164:209)&&hi-lo<(plant?78:32)){
     let edge=false,best=-1,bestDist=Infinity;
     // Check the local silhouette first; do not scan white interior highlights.
     for(let dy=-edgeRadius;dy<=edgeRadius&&!edge;dy++)for(let dx=-edgeRadius;dx<=edgeRadius;dx++){
       if(dx*dx+dy*dy>edgeRadius*edgeRadius)continue;
       const xx=x+dx,yy=y+dy;
       if(xx<0||xx>=w||yy<0||yy>=h||source[(yy*w+xx)*4+3]<45){edge=true;break;}
     }
     if(edge)for(let dy=-maxRadius;dy<=maxRadius;dy++)for(let dx=-maxRadius;dx<=maxRadius;dx++){
       const dist=dx*dx+dy*dy;if(!dist||dist>maxRadius*maxRadius)continue;
       const xx=x+dx,yy=y+dy;
       if(xx<0||xx>=w||yy<0||yy>=h){if(dist<=4)edge=true;continue;}
       const j=(yy*w+xx)*4,na=source[j+3];
       if(na<45&&dist<=4)edge=true;
       const nr=source[j],ng=source[j+1],nb=source[j+2];
       if(na>180&&Math.max(nr,ng,nb)-Math.min(nr,ng,nb)>35&&Math.min(nr,ng,nb)<190&&dist<bestDist){
         best=j;bestDist=dist;
       }
     }
     if(edge&&best>=0&&lo>Math.min(source[best],source[best+1],source[best+2])+32){
       const t=plant?.88:.72;
       r=r*(1-t)+source[best]*t;g=g*(1-t)+source[best+1]*t;b=b*(1-t)+source[best+2]*t;
       data[i+3]=Math.round(data[i+3]*(plant?.78:.90));cleaned++;
     }
   }
   if(materials){
     const lum=(r*.2126+g*.7152+b*.0722)/255;
     // Shadows inherit the environment; highlights retain their local hue.
     // Material art is reflective, not an emissive white sticker.
     const strength=enemy?.26:plant?.52:.36;
     const grade=(v,k)=>clamp(v*(1-strength)+
       (v*(.64+.36*light[k]/255)*(1-.12*(1-lum))+shade[k]*(1-lum)*.13)*strength);
     r=grade(r,0);g=grade(g,1);b=grade(b,2);
   }
   data[i]=r;data[i+1]=g;data[i+2]=b;
 }
 return cleaned;
}
export function sceneArt(ctx,image,kind="effect"){
 if(!image?.complete||!image.naturalWidth||!image.naturalHeight||typeof document==="undefined")return image;
 const materials=contexts.get(ctx);
 const key=kind+"|"+(materials?.light??"")+"|"+(materials?.shade??"");
 let entries=cache.get(image);if(entries?.has(key))return entries.get(key);
 const w=image.naturalWidth,h=image.naturalHeight;
 // Keep memory and readback bounded; original image is the safe fallback.
 if(w*h>4194304)return image;
 try{
   const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
   const paint=canvas.getContext("2d",{willReadFrequently:true});
   paint.drawImage(image,0,0);
   const pixels=paint.getImageData(0,0,w,h);
   cleanArtPixels(pixels.data,w,h,{plant:kind==="plant",enemy:kind==="enemy",materials});
   paint.putImageData(pixels,0,0);
   // The existing WebGL and Canvas sprite paths share an image-like source contract.
   Object.defineProperties(canvas,{complete:{value:true},naturalWidth:{value:w},naturalHeight:{value:h}});
   if(!entries){entries=new Map();cache.set(image,entries);}
   if(entries.size>=2)entries.delete(entries.keys().next().value);
   entries.set(key,canvas);
   return canvas;
 }catch{return image;}
}
export function drawSceneArt(ctx,image,kind,...args){ctx.drawImage(sceneArt(ctx,image,kind),...args);}

export function projectileBehindActor(p,players){
 if(!Number.isFinite(p?.x)||!Number.isFinite(p?.y)||!Number.isFinite(p?.z))return false;
 return players.some(f=>f.hp>0&&f.slot!==p.owner?.slot&&p.y<f.y-5&&
   Math.abs(p.x-f.x)<(f.bodyHeight??120)*.40+(p.radius??12)&&
   p.y-p.z>f.y-f.z-(f.bodyHeight??120)*1.12&&p.y-p.z<f.y-f.z+12);
}
export function sceneDepthOpacity(y){return .82+.18*clamp((y-250)/235,0,1);}
