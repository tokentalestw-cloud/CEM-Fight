import * as T from './build/three.module.min.js';

// Measurements are in a 256-unit face tile. Each expression uses the same
// landmarks so the iris, glasses and eyebrows stay registered when turning.
// iris, hairline ink, eye spacing, half width, opening, canthus lift,
// brow angle, smile width, open smile, chin width
export const features={
  fu:    ['#6b4232','#20191d',47,24,11,2,4,27,0,1.015],
  sheng: ['#75422c','#392426',48,24,10,1,1,39,17,1.056],
  xiang: ['#694135','#251d22',47,23,10,3,3,39,18,1.00],
  qi:    ['#582e31','#261c22',46,24,11,3,4,33,14,1.035],
  xuan:  ['#604233','#392122',47,24,8,3,1,32,12,.975],
  chi:   ['#633721','#462824',47,25,12,5,2,31,10,.975],
  min:   ['#5a3828','#292025',47,23,10,2,1,29,8,1.055],
  wei:   ['#5b3329','#3b2222',46,26,12,6,3,28,8,.985],
  yun:   ['#653c2f','#2a1b21',48,25,14,3,1,23,0,.992]
};
const ids=Object.keys(features);
const states=4, columns=6, tile=256;
const skins=['#ffcead','#ffc3a2','#ffd1b6','#e6aa92','#ffdcc1','#ffd0b4','#f5b692','#fbc3a6','#f9c4ac'];

function paint(ctx,id,mode,mapped){
  const [iris,hair,spacing,width,h,lift,brow,smile,open]=features[id];
  const girl=ids.indexOf(id)>3&&id!=='min';
  const closed=mode===1||mode===3||(mode===0&&id==='xuan'), hurt=mode===3, fierce=mode===2;
  const oval=(x,y,w,d,color)=>{
    ctx.beginPath();ctx.ellipse(x,y,w,d,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
  };
  const line=(path,color,weight=0)=>{
    const p=new Path2D(path);
    if(weight){ctx.lineWidth=weight;ctx.strokeStyle=color;ctx.stroke(p)}
    else{ctx.fillStyle=color;ctx.fill(p)}
  };
  const blush=(x,y,r,color)=>{
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,'#de543900');
    oval(x,y,r,r,g);
  };
  const base=skins[ids.indexOf(id)], grad=ctx.createLinearGradient(0,0,0,256);
  for(const [p,c] of [[0,'#a86349'],[.29,'#da8e68'],[.44,base],[.69,base],[1,'#e39c77']])grad.addColorStop(p,c);
  ctx.fillStyle=grad;ctx.fillRect(0,0,256,256);
  ctx.lineCap='round';ctx.lineJoin='round';
  for(const s of [-1,1]){
    ctx.save();ctx.translate(128+spacing*s,125);ctx.scale(s,1);
    ctx.save();ctx.scale(1,.68);blush(12,43,43,girl?'#f46e5d62':'#d85a4644');ctx.restore();
    ctx.translate(0,fierce?4:0);
    const angle=(fierce?17:hurt?-11:brow)*-.016;
    ctx.save();ctx.translate(0,fierce?-16:-23);ctx.rotate(angle);
    line('M-27 1 Q-1 -15 31 -4 Q12 -5 -17 5 Q-28 7 -27 1',hair);
    ctx.restore();
    ctx.rotate(-lift*.023-(fierce?.13:0));
    if(closed){
      line(hurt?'M19 -10 L-20 1 L19 9':'M-21 3 Q-2 -10 24 1',hair,3.5);
      if(girl)line('M10 -3 Q20 -3 27 -7 L22 2',hair);
    }else if(!mapped){
      ctx.scale(width/28,h/20*(fierce?.78:1));
      const outline='M-26 5 C-21 -20 3 -28 26 -12 Q27 17 3 19 Q-15 19 -26 5';
      ctx.save();ctx.clip(new Path2D(outline));
      const sclera=ctx.createLinearGradient(0,-20,0,12);
      sclera.addColorStop(0,'#9d8894');sclera.addColorStop(.6,'#fffaf4');
      ctx.fillStyle=sclera;ctx.fillRect(-32,-30,66,57);
      oval(-2,-2,15.8,25,'#231827');
      const dye=ctx.createLinearGradient(0,-10,0,19);
      dye.addColorStop(0,'#221a2a');dye.addColorStop(.73,iris);dye.addColorStop(1,'#ffc782');
      oval(-2,-1,14.6,23,dye);
      oval(-2,-4,9,19,'#160f20');
      oval(-2-s*7,-9,3.3,5.3,'#fffdf7');
      oval(-2+s*9,8,2.7,2.8,'#fff8e4');
      line('M-10 12 Q-6 16 2 15','#fffff196',1.7);
      ctx.restore();
      line('M-26 5 C-24 -16 -2 -32 27 -14 L32 -17 Q31 -10 25 -5 C6 -24 -19 -19 -26 5',hair);
      line('M9 19 Q24 15 26 5','#683f42',1.7);
      if(girl)line('M18 -15 Q27 -15 34 -23 Q32 -14 24 -11',hair);
      line('M-17 -18 Q-2 -29 16 -23','#b76e5c88',1.4);
    }
    ctx.restore();
  }
  blush(128,155,16,'#e86e4c68');
  line('M119 153 Q128 158 137 153','#b05848',1.5);
  line('M126 146 L126 149','#fff0d6',2.4);
  for(const s of [-1,1])oval(128+s*7,154,2,1,'#954f43');
  if(id==='fu')oval(68,168,1.7,1.7,'#784b3c');
  if(id==='qi')oval(155,175,1.6,1.6,'#633a35');
  ctx.save();ctx.translate(128,181);ctx.scale(smile/22,1.22);
  if(hurt)oval(0,0,10,8,'#732f32');
  else if(fierce)line('M-15 2 Q-2 -3 17 1','#6d3436',3);
  else if(!mapped){
    if(girl)line('M-21 -4 Q-4 -10 20 -5 Q2 13 -21 -4','#d77165');
    if(open){
      line('M-24 -5 Q0 -1 24 -6 C12 10 -9 14 -24 -5','#6f3030');
      line('M-21 -4 Q0 1 21 -5 Q0 '+open+' -21 -4','#fffcf0');
    }
    line('M-23 -5 Q-3 '+(open?1:id==='yun'?-4:4)+' 23 -6','#853f39',open?1.6:2.9);
    line('M-7 10 Q-1 12 5 10','#fff1d1bf',2);
  }
  ctx.restore();
}

let sheet;
export function baseAtlas(mapped){
  const surface=document.createElement('canvas');
  surface.width=surface.height=columns*tile;
  const ctx=surface.getContext('2d');
  ids.forEach((id,i)=>{
    for(let mode=0;mode<states;mode++){
      const cell=i*states+mode;
      ctx.save();ctx.translate(cell%columns*tile,Math.floor(cell/columns)*tile);
      paint(ctx,id,mode,mapped);ctx.restore();
    }
  });
  return surface;
}
function atlas(){
  if(sheet)return sheet;
  sheet=new T.CanvasTexture(baseAtlas(false));
  const original=new Image();
  original.onload=()=>{sheet.image=original;sheet.needsUpdate=true};
  original.src='/duel/art/astra-skin.webp';
  sheet.colorSpace=T.SRGBColorSpace;
  sheet.anisotropy=2;
  return sheet;
}

// Project the artwork onto the front of a solid sculpt. Sculpt the bridge,
// cheekbones and jaw in local space, including a recessed orbital plane.
export function faceMesh(add){
  const g=new T.SphereGeometry(.5,40,32);
  const {position:p,uv}=g.attributes;
  const bell=(x,y,w,h)=>Math.exp(-(x*x/(w*w)+y*y/(h*h)));
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const side=Math.abs(x),front=Math.max(0,z*2);
    const jaw=Math.min(1,Math.max(0,(-y-.16)*3.4));
    const cheek=bell(side-.235,y+.124,.18,.11);
    const nose=.101*bell(x,y+.091,.067,.073)+.044*bell(x,y+.014,.053,.151);
    const lips=.027*bell(x,y+.21,.124,.096);
    const eyes=.022*bell(side-.19,y-.016,.12,.077);
    p.setXYZ(i,x*(1-jaw*.193),y,z+front*(nose+lips-eyes+cheek*.023)+.248*jaw);
    // Wrap back toward the same-side ear. Jumping from right to
    // left UVs at the temple would repeat the eyes across a thin seam.
    uv.setXY(i,z<0?(x<0?.014:.986):.5+x*.97,.5+y*.97);
  }
  g.computeVertexNormals();
  g.setAttribute('cell',new T.InstancedBufferAttribute(new Float32Array(24),1).setUsage(T.DynamicDrawUsage));
  const tex=typeof document!=='undefined'?atlas():null;
  const mat=new T.MeshLambertMaterial({map:tex,emissiveMap:tex,emissive:0x765648});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float cell;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      #ifdef USE_MAP
        vMapUv=(vMapUv+vec2(mod(cell,6.),5.-floor(cell/6.)))/6.;
      #endif
      #ifdef USE_EMISSIVEMAP
        vEmissiveMapUv=vMapUv;
      #endif`);
  };
  const lite=new T.MeshBasicMaterial({map:mat.map,color:0xfff2e6});
  lite.onBeforeCompile=mat.onBeforeCompile;
  mat.userData.lite=lite;
  add('face',g,24,mat);
}

export function face(b,id,mode){
  const mesh=b.items.face;
  const cell=mesh.geometry.attributes.cell, value=ids.indexOf(id)*states+mode;
  if(cell.getX(mesh.count)!==value){
    cell.setX(mesh.count,value);cell.needsUpdate=true;
  }
  b.part('face',0xffffff,0,.018,0,.702*features[id][9],.784,.678);
}
