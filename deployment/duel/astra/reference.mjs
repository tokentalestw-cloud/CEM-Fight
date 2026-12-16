// Landmarks on the approved *_idle.png illustrations. Coordinates in the
// 3:1 drafting grid with its origin 50 source pixels from the left edge.
// Near eye, nose, mouth, then skew of the portrait and mouth width.
const points={
  fu:   [282,219,336,285,316,318,.162,75],
  sheng:[304,188,366,237,354,280,-.043,99],
  xiang:[258,199,314,257,295,296,.094,92],
  qi:   [277,192,332,256,308,293,.242,93],
  xuan: [222,247,295,281,290,318,-.242,84],
  chi:  [231,204,298,245,292,281,-.204,78],
  min:  [206,195,263,248,259,287,-.132,87],
  wei:  [274,201,335,246,333,281,-.194,78],
  yun:  [181,167,249,209,248,250,-.151,75]
};
// For each pattern: top and bottom seams, left and right edges at the two seams.
// Only the near side is fully visible. Mirror it at the zipper, then fit the
// shoulder and boot independently so that none of the art crosses joints.
export const patterns={
  fu:[[157,354,97,174,82,186],[171,315,52,90,13,63],[438,677,155,213,145,208],[742,815,31,74,16,80]],
  sheng:[[172,334,138,194,100,191],[157,265,66,110,39,90],[436,549,115,158,100,134],[730,810,44,86,20,91]],
  xiang:[[176,345,105,171,78,188],[163,328,71,111,23,74],[438,691,168,216,143,201],[740,814,24,62,11,67]],
  qi:[[155,306,85,150,93,167],[163,306,44,77,6,55],[429,682,164,213,161,218],[740,816,47,84,32,83]],
  xuan:[[182,352,122,170,111,181],[175,341,81,119,26,89],[441,683,143,194,121,176],[734,815,37,76,15,81]],
  chi:[[171,311,123,170,100,160],[169,304,74,106,26,91],[459,683,149,196,125,187],[730,812,49,86,23,84]],
  min:[[164,335,106,162,133,181],[167,266,55,90,25,76],[488,685,151,193,126,177],[732,810,47,84,30,83]],
  wei:[[181,311,138,190,122,195],[171,288,106,137,54,113],[438,664,117,155,67,115],[732,810,59,92,34,99]],
  yun:[[165,300,102,157,93,157],[163,296,60,89,31,87],[439,677,127,177,112,165],[732,813,39,77,17,82]]
};
const line=(a,b,t)=>a+(b-a)*t;
function project(g,img,[top,bottom,left,right,l2,r2],height,width){
  for(let row=0;row<height;row++){
    const t=row/height, x=line(left,l2,t);
    g.drawImage(img,x,line(top,bottom,t),line(right,r2,t)-x,1,0,row,width,1);
  }
}

function tailor(g,img,id,index){
  g.save();g.translate(index%3*512,Math.floor(index/3)*512);
  const [coat,sleeve,leg,boot]=patterns[id];
  g.fillStyle='#352d34';g.fillRect(0,0,512,512);
  for(const s of [-1,1]){
    g.save();g.translate(188,0);g.scale(s,1);g.translate(-188,0);
    project(g,img,coat,298,188);
    g.restore();
  }
  g.save();g.translate(378,0);
  // Keep the rectangular sleeve sample below the badge. The crest is a
  // separate conforming patch on the upper arm.
  const [a,b,l,r,l2,r2]=sleeve;
  const seam=id==='xuan'?.37:id==='min'?.58:.51;
  project(g,img,[line(a,b,seam),b,line(l,l2,seam),line(r,r2,seam),l2,r2],298,134);
  g.restore();
  g.translate(0,300);project(g,img,leg,212,180);
  g.translate(182,0);project(g,img,boot,212,170);
  g.translate(172,0);
  const hair={fu:[107,21],sheng:[105,27],xiang:[108,22],qi:[108,28],xuan:[81,75],
    chi:[97,27],min:[89,25],wei:[103,44],yun:[80,27]}[id];
  g.drawImage(img,...hair,21,19,0,0,158,212);
  g.restore();
}

// Use individually projected landmarks rather than flattening an oblique head
// onto a sphere. Feather the boundary into the underlying skin, leaving room
// for the independent glasses mesh and the eyelids in the reaction poses.
function details(g,img,id,mode){
  const [ex,ey,nx,ny,mx,my,roll,mw]=points[id];
  const patch=document.createElement('canvas');patch.width=128;patch.height=80;
  const ctx=patch.getContext('2d');
  const apply=(sx,sy,sw,sh,x,y,w,h,mirror=1,twist=0)=>{
    ctx.clearRect(0,0,128,80);ctx.save();
    ctx.translate(64,40);ctx.scale(128/sw,80/sh);ctx.rotate(-roll);
    ctx.drawImage(img,-150-sx,-sy,img.width*3,img.height*3);
    ctx.restore();
    ctx.save();ctx.scale(1,.625);
    ctx.globalCompositeOperation='destination-in';
    const mask=ctx.createRadialGradient(64,64,28,64,64,64);
    mask.addColorStop(0,'white');mask.addColorStop(.48,'#ffffffd5');mask.addColorStop(1,'#ffffff00');
    ctx.fillStyle=mask;ctx.fillRect(0,0,128,128);ctx.restore();
    g.save();g.translate(x,y);g.scale(mirror,1);g.rotate(twist);
    g.drawImage(patch,-w/2,-h/2,w,h);g.restore();
  };
  if(mode===0||mode===2){
    const framed=['xiang','fu','min','sheng','qi','yun'].includes(id);
    for(const s of [-1,1]){
      apply(ex,ey,framed?58:71,framed?32:40,128+s*47,mode===0?125:128,
        framed?65:74,mode===0?38:31,-s,mode===0?0:.16);
    }
  }
  apply(nx,ny,79,48,128,155,58,35);
  if(mode<2)apply(mx,my,mw*1.34,56,128,184,mw*1.32,51);
}

// Atlas builder invoked by tools/astra/bake.cjs in a browser at build time.
// No per-frame image decoding, face extraction or texture uploads in combat.
export async function bake(){
  const {baseAtlas}=await import('./likeness.mjs');
  const skin=baseAtlas(true), cloth=document.createElement('canvas');
  cloth.width=cloth.height=1536;
  const g=skin.getContext('2d');
  for(const [i,id] of Object.keys(points).entries()){
    const img=new Image();img.src='/duel/art/'+id+'_idle.png';await img.decode();
    tailor(cloth.getContext('2d'),img,id,i);
    for(let j=0;j<4;j++){
      const cell=i*4+j;
      g.save();g.translate(cell%6*256,Math.floor(cell/6)*256);
      details(g,img,id,j);g.restore();
    }
  }
  return [skin,cloth].map(canvas=>canvas.toDataURL('image/webp',.97).split(',')[1]);
}
