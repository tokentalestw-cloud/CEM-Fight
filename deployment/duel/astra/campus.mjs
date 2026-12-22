import {miaoliTown} from './miaoli-town.mjs';
import {landscaping,setback} from './grounds.mjs';
import {precinct} from './precincts.mjs';
import {gateDetail} from "./east-gate.mjs";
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
  label.visible=!zone&&n!==3;
  const signs=[[4.78,-9.63],[4.16,-11.6],[4.67,-7.18],[4,-10],[8.19,-13.4],[3.8,-7.86]];
  label.position.set(0,...(signs[n]??signs[0]));
  label.position.z-=setback;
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
  scene.fog.color.set(lab?0x596a8d:0xffeed2);
  landscaping(b,map);
  if(map.startsWith("ch3_")){label.visible=false;miaoliTown(b,scene,map);return;}
  if(zone===1){
    gateDetail(b);
    scene.background.set(0xb5d5e4);scene.fog.color.set(0xcfd9d4);
    return;
  }
  box(zone===2?0x26778c:lab?0x253344:0x74924c,0,-.33,0,142,.31,142);
  box(0x817974,0,-.098,0,48,.16,24.1);
  for(const side of [-1,1]){
    box(0xb3a391,side*8,-.015,-11,4,.05,10);
  }
  if(!zone&&index!==3)for(const r of [2.25,2.38])part('ring',0xffeba6,0,.008,0,r,r,.12,-Math.PI/2);
  if(!zone&&index!==3)for(let i=0;i<3;i++){
    b.push(0,0,0,0,i*2*Math.PI/3);
    box(0xa59680,0,.006,-.78,2.78,.01,.17);
    b.pop();
  }
  // Extend the campus avenue past the old apron. Keep all vertical
  // landscaping behind the play lanes and away from the tracking camera.
  if(!zone)for(const side of [-1,1]){
    for(let i=0;i<6;i++){
      const x=side*(19.8+3.64*i);
      box(stone,x,.16,-6.6,3.42,.36,1.61);
      for(let j=-1;j<=1;j++)part('ball',j===0?0x506c32:0x728847,x+1.05*j,.79,-6.64,1.79,1.19,1.69);
      part('rod',roof,x,1.83,-7.6,.19,3.66,.19);
      part('light',0xffe0a9,x,3.68,-7.6,.39,.64,.39);
      box(roof,x,4.04,-7.6,.59,.11,.59);
      box(wall,x,3.5,-23,3.61,7,5);
      for(let j=0;j<3;j++)box(glass,x,1.5+j*2,-20.45,3.05,1.32,.15);
    }
  }
  // Both approaches are visible from the fixed team cameras. Leave the
  // central lane clear all the way to the ends of the fighting area.
  if(!zone){
    box(0x83a558,0,.018,11.4,50,.06,6.2);
    for(let i=-7;i<=7;i++){
      const x=i*3.25;
      box(0xdfceb0,x,.105,8.32,3.19,.22,.32);
      for(let j=-1;j<=1;j++){
        part('ball',j===0?0x627f3c:0x7f9954,x+j*1.05,.54,9.25,1.84,1.12,1.81);
      }
    }
    // Open timber walks and stepped approaches close the long sightlines.
    // Keep the roofs beyond the farthest close-combat camera position.
    for(const side of [-1,1]){
      b.push(side*25,0,.5,0,-side*Math.PI/2);
      for(let j=0;j<3;j++)box(stone,0,.05+.12*j,2.15-.47*j,6.4-.34*j,.12,.54);
      box(stone,0,.164,-.45,12,.36,3.3);
      for(let j=-2;j<=2;j++){
        const x=j*2.85;
        for(const z of [-1.63,.91]){
          box(roof,x,.53,z,.49,.42,.49);
          part('wood',0xd39663,x,1.73,z,.25,2.3,.25);
          box(roof,x,2.79,z,.65,.18,.46);
        }
        if(j===0)continue;
        part('light',0xffda91,x-.56,2.61,.68,.18,.47,.18);
        part('brick',wall,x,1.17,-1.63,2.7,1.67,.16);
        box(stone,x,2.02,-1.63,2.82,.14,.28);
      }
      for(const s of [-1,1]){
        part('wood',0x955e45,0,2.91,s*1.27-.36,12.6,.24,.27);
        part('tile',index===3?0x536579:0xba6440,0,3.26,s*1.03-.36,12.9,.14,2.24,s*.31);
      }
      box(roof,0,3.64,-.36,13,.16,.21);
      b.pop();
    }
  }
  b.push(0,0,-setback);
  if(zone)landmarks(b,zone);
  else precinct(b,index,wall);
  b.pop();
  if(zone===2||zone===3||zone===4||n===3){
    // Side ground cover prevents hard edges beyond the battle apron.
    for(const s of [-1,1])for(let i=0;i<17;i++){
      const x=s*(18.84+rand()*3),z=-11+i*.997;
      if(zone===2){
        part('rod',roof,x,.54,z,.53,1.24,.53);
        part('wood',0xb5865d,s*19.44,.024,z,4.075,.149,1.02);
      }else{
        part('ball',i%2?0x54722f:0x6c873b,x,.325,z,2.49,1.47,2.09);
        if(i%3===0)part('ball',index===3?0xfab39c:0xd0bf69,x-.32,.907,z,.72,.47,.65);
      }
    }
  }
  if(n===3||zone)return;
  for(let i=0;i<180;i++)part('gem',colors[i%5],rand()*26-13,.013,rand()*10-5,.15,.018,.082,0,rand()*6);

}
