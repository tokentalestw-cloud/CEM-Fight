import {landmarks} from "./districts.mjs";
// Hsinchu campus dioramas share the same playable footprint.
const districts=['lawn','cafeteria','library','plum','materials','delta'];
const names=['風之草坪','校園餐廳','圖書館','梅園','材料系館','台達館'];
const walls=[0xb45840,0xb4724b,0x966045,0xa74741,0x536579,0x356682];
const stone=0xffe4ba, roof=0x31445c, glass=0x245374;
const colors=[0xd88a27,0xc64920,0xf2bd44,0x68904b,0x53783e];
export function campus(b,scene,map,label){
  let seed=9747;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const n=districts.indexOf(map);
  const zone=map?.startsWith('ch2')?Number(map.slice(-1)):0;
  const lab=zone>=5;
  label.visible=!zone;
  const index=n>=0?n:lab?4+Number(map.slice(-1))%2:0;
  const wall=walls[index];
  const part=b.part.bind(b), box=part.bind(null,'box');
  const sign=label.material.map.image,ctx=sign.getContext('2d');
  ctx.fillStyle='#142943';ctx.fillRect(0,0,sign.width,sign.height);
  ctx.fillStyle='#ffe5ae';ctx.textAlign='center';ctx.font='bold 52px sans-serif';
  ctx.fillText(lab?'CEM   /   FAB   '+map.slice(-2):'新竹  ·  '+names[index],256,71);
  label.material.map.needsUpdate=true;
  b.reset();
  scene.background.set(lab?0x345278:zone===4?0x88b9ad:index===3?0xffd1a9:0x95d9fa);
  scene.fog.color.set(lab?0xc7d6ef:0xffeed2);
  box(0x84a162,0,-.2,0,110,.26,90);
  for(let i=0;i<19;i++)part('cone',0x75929c,-70+i*8,4,-40-rand()*15,32,10+rand()*23,35);
  box(0x817974,0,-.098,0,29,.16,18);
  const tiles=lab?[0x697785,0x76858f,0x6a7887]:[0xd8cabc,0xd9cbb4,0xc9bdad,0xcebea8];
  for(let i=-11;i<=11;i++)for(let j=-7;j<=7;j++){
    box(tiles[Math.floor(rand()*tiles.length)],i*1.22+(j%2)*.61,-.035,j*1.05,1.207,.07,1.04);
  }
  for(const side of [-1,1]){
    for(const k of [0,.14]){
      box(k?stone:roof,0,.003,side*(2.95+k),19.6,.005,k?.045:.18);
      box(k?stone:roof,side*(9.7+k),.003,0,k?.045:.18,.005,6);
    }
    box(0xb3a391,side*8,-.015,-11,4,.05,10);
  }
  for(const r of [2.25,2.38])part('ring',0xffeba6,0,.008,0,r,r,.12,-Math.PI/2);
  for(let i=0;i<3;i++){
    b.push(0,0,0,0,i*2*Math.PI/3);
    box(0xa59680,0,.006,-.78,2.78,.01,.17);
    b.pop();
  }
  // Colonnades, clerestory windows and a clock tower
  function wing(x,z,a,count){
    b.push(x,0,z,0,a);
    const length=count*2.4, stories=2+(index%3);
    box(wall,0,stories*1.32,0,length,stories*2.64,4);
    for(let i=0;i<stories;i++){
      box(stone,0,i*2.64+.18,2,length+.2,.28,.48);
      for(let j=0;j<count;j++){
        const wx=(j-(count-1)/2)*2.4,wy=i*2.64+1.5;
        box(glass,wx,wy,2.02,1.67,1.91,.12);
        box(0x70adc5,wx,wy+.62,2.1,1.56,.42,.07);
        box(stone,wx,wy,2.12,.076,1.95,.09);
        box(stone,wx-1.16,wy-.24,2.25,.22,2.65,.37);
        box(stone,wx,wy+.35,2.12,1.7,.08,.09);
      }
    }
    box(roof,0,stories*2.64,0,length+.9,.42,5.3);
    box(stone,0,stories*2.64-.27,0,length+.45,.18,4.8);
    b.pop();
  }
  if(zone)landmarks(b,zone);
  else {
  wing(0,-16,0,16);
  for(const s of [-1,1])wing(22*s,-5,-s*Math.PI/2,12);
  box(wall,0,4.6,-12,5,9.25,4);
  box(glass,0,1.9,-9.94,3.7,3.8,.2);
  for(let j=-2;j<=2;j++)box(stone,j*.87,1.9,-9.79,.09,3.8,.1);
  for(const y of [3.9,5.3,9.3])box(stone,0,y,-12,5.65,.32,4.94);
  for(const s of [-1,1])box(stone,s*2.15,2,-9.63,.41,4,.6);
  part('rod',roof,0,7.34,-9.85,3.26,.28,3.26,Math.PI/2);
  part('rod',stone,0,7.34,-9.68,2.9,.17,2.9,Math.PI/2);
  for(let i=0;i<12;i++){
    b.push(0,7.34,-9.55,0,0,i*Math.PI/6);
    box(roof,0,1.15,0,.1,.23,.05);
    if(i===2||i===10)box(roof,0,.45,0,.12,i===2?.9:1.32,.07);
    b.pop();
  }
  part('cone',roof,0,10.8,-12,7.3,2.9,7.3,0,.35);
  part('rod',0xffbd38,0,12.6,-12,.14,2,.14);
  }
  if(index===1&&!zone){
    for(let i=-15;i<=15;i++)box(i%2?0xa43623:stone,i*.85,3,-12,.85,.24,3,.28);
  }
  if(index===2&&!zone)for(let i=-6;i<=6;i++){
    if(Math.abs(i)>1)part('rod',stone,i*1.9,3.3,-10,.74,6.6,.74);
  }
  if(!zone||zone===4)for(let i=0;i<30;i++){
    const s=i%2?1:-1,x=s*(4+rand()*15),z=-8-rand()*4;
    b.push(x,0,z,0,rand()*6,0,.63+rand()*.65);
    part('rod',0x603e31,0,2.2,0,.48,4.5,.48);
    for(let j=-1;j<=1;j++){
      part('rod',0x694534,j*.65,3.15,0,.26,2.35,.26,0,0,-j*.7);
      const c=index===3?[0xee87a0,0xffc6cc,0xd05768][j+1]:colors[(i+j+6)%5];
      part('ball',c,j*1.1,5+rand()-.9*Math.abs(j),0,3.9,3.4,3.8);
    }
    b.pop();
  }
  if(!lab)for(const s of [-1,1])for(let i=0;i<4;i++){
    const x=s*(3.7+i*3.9);
    box(stone,x,.22,-5.5,3.45,.44,1);
    for(let j=-1;j<2;j++)part('ball',j===0?0x648f47:0x487339,x+1.1*j,.67,-5.5,1.6,.9,1.3);
    part('rod',roof,x+1.8*s,1.55,-5.5,.11,3.1,.11);
    part('light',0xffecab,x+1.8*s,3.22,-5.5,.32,.52,.32);
    box(roof,x+1.8*s,3.55,-5.5,.5,.15,.5);
  }
  for(let i=0;i<180;i++)part('gem',colors[i%5],rand()*26-13,.013,rand()*10-5,.15,.018,.082,0,rand()*6);
  b.finish();
}
