import {bounds} from '../training/arena.mjs';

// All scenery starts outside the last reachable foot position. Use low planting
// at both ends so neither player's tracking camera can disappear behind it.
export const yard={
  left:(bounds.minX-480)/48,right:(bounds.maxX-480)/48,
  far:(bounds.minY-370)/48,near:(bounds.maxY-370)/48
};
export const setback=2.65;
export const gateZ=-8.5-setback, islandScale=1.64;

export function landscaping(b,map){
  const {left,right,far,near}=yard;
  const dock=map==='ch2_stage02'||map==='ch3_stage01', lab=map==='materials'||map==='delta'||/^ch2_stage0[56]$/.test(map);
  const blossom=map==='plum', grove=map==='ch2_stage04';
  const stone=blossom?0xc2a49a:grove?0x807f6c:0xc9bb9e;
  const grass=grove?0x395d49:blossom?0x79905a:0x789448;
  const flower=map==='ch3_stage06'?0xfff9ef:map==='ch3_stage03'?0xff4844:blossom?0xffb2cb:grove?0x91dcbb:map==='delta'?0xc5b6ff:0xffce63;
  const part=b.part.bind(b),box=part.bind(null,'box');
  function strip(x,z,rotation,length,n){
    b.push(x,0,z,0,rotation);
    const cell=length/n;
    // Terrain changes instead of painted boundary lines. Individual beds,
    // benches, moorings or vents convey the scale of the surrounding space.
    if(lab){
      box(0x23364b,0,.012,1.44,length,.019,2.88);
    }else if(dock){
      part('water',0x7ad5da,0,.018,2.35,length,.021,4.7);
    }else if(blossom||map==="lawn"){
      box(grass,0,.012,1.46,length,.02,2.92);
    }
    for(let i=0;i<n;i++){
      const u=(i+.5)*cell-length/2;
      if(verge(b,map,u,cell,i))continue;
      if(lab){
        const steel=map==='materials'?0x588784:map==='delta'?0x31445c:map.endsWith('6')?0x594773:i%3?0x445d78:0x677c93;
        box(steel,u,.23,.62,cell-.12,.45,1.18);
        box(0x182b3c,u,.48,.67,cell-.33,.06,.77);
        for(let j=-2;j<=2;j++)box(steel,u+j*.37,.53,.68,.14,.04,.68);
        part('light',map.endsWith('6')?0xff9254:0x8cdfe8,u,.32,.02,.68,.065,.05);
      }else if(dock){
        part('wood',0x986741,u,.103,.45,cell-.035,.18,.9);
        part('rod',0x324760,u,.38,.48,.43,.79,.43);
        part('rod',0xe9c590,u,.63,.48,.455,.095,.455);
        part('rod',0x354558,u,.79,.48,.64,.12,.64);
      }else if((i+n)%4===1){
        for(const sign of [-1,1])box(0x514f46,u+sign*.77,.208,.52,.17,.416,.67);
        for(let j=0;j<3;j++)part('wood',j===1?0xdca675:0xffd59b,u,.45,.28+j*.235,2.17,.103,.207);
        for(let j=0;j<2;j++)part('wood',0xe9b37e,u,.65+j*.18,.86+j*.023,2.17,.15,.115,-.12);
        for(const sign of [-1,1])box(0x403f39,u+sign*.77,.555,.936,.069,.65,.073,-.12);
      }else{
        const d=.55+.09*Math.sin(i*8);
        box(stone,u,.105,d,cell-.06,.21,2*d);
        box(0x655339,u,.22,d,cell-.23,.04,2*d-.15);
        for(let j=-1;j<=1;j++){
          const dx=u+j*cell*.27, high=.42+.13*Math.sin(i*5+j*7);
          part('ball',j?grass:0x3f6b3f,dx,high,d,cell*.48,.53+high*.48,.9);
          if(j||i%2)for(let k=0;k<3;k++){
            const a=i*9+j*5+k*2;
            part('gem',k===2?0xfff1cb:flower,dx+.18*Math.cos(a),high+.32+.035*k,
              d-.13+.14*Math.sin(a),.15,.135,.17,.2,a);
          }
        }
      }
    }
    b.pop();
  }
  const pad=.38;
  const x=(left+right)/2,z=(far+near)/2;
  strip(x,near+pad,0,right-left+2*pad,12);
  strip(x,far-pad,Math.PI,right-left+2*pad,12);
  strip(right+pad,z,Math.PI/2,near-far+2*pad,4);
  strip(left-pad,z,-Math.PI/2,near-far+2*pad,4);
}

// Size the low props to the edge segments, keeping the walking lanes clear.
function verge(b,map,u,w,i){
  const p=b.part.bind(b),box=p.bind(null,'box'),wood=p.bind(null,'wood');
  const steel=0x3c4a51,brass=0xe5ad57;
  b.push(u,0,1.0);
  if(map==='ch3_stage05'||map==='ch4_stage01'){
    const station=map==='ch4_stage01';
    box(station?0x905034:0x5e4d43,0,.13,0,w-.02,.28,1.87);
    for(let j=-3;j<=3;j++)box(station?brass:0x9d7049,j*w/7,.29,0,.22,.07,1.67);
    for(const s of [-1,1])box(steel,0,.35,s*.58,w,.13,.12);
    if(i%3===1){wood(0xb47845,0,.71,0,1.04,.74,1.07);for(const s of [-1,1])box(steel,s*.34,.72,0,.072,.77,1.1)}
  }else if(map==='ch3_stage03'||map==='ch4_stage04'){
    const berry=map==='ch3_stage03';
    box(0x785037,0,.18,0,w,.38,1.8);
    for(let j=-2;j<=2;j++){
      const x=j*w/5;
      p('ball',j%2?0x567f31:0x61943b,x,.52,0,w*.32,.72,1.7);
      for(let k=0;k<3;k++){
        const c=berry?0xd72d37:[0xc1528f,0xeeb332,0xfff3de,0xcd6ac1][i%4];
        p('gem',c,x+.1*cos(i+k),berry?.53:.88,berry?-.76:.46*(k-1),berry?.22:.42,berry?.3:.25,.31);
      }
    }
  }else if(map==='ch3_stage06'||map==='ch2_stage01'){
    const gate=map==='ch2_stage01';
    p('brick',gate?0x918474:0xac5038,0,.18,0,w-.02,.39,1.48);
    for(const s of [-1,1]){
      p('brick',gate?0xbfae90:0x964629,s*.24*w,.42,0,.46*w,gate?.19:.29+.18*sin(i*5+s),1.04);
      if(!gate)p('ball',0x598148,s*.23*w,.53,-.46,.64,.58,.69);
    }
    if(gate&&i%2===0){p('rod',steel,0,.68,0,.49,.52,.49);p('light',brass,0,.92,0,.38,.14,.38)}
  }else if(map==='ch3_stage02'||map==='ch2_stage03'||map==='cafeteria'||map==='ch4_stage02'){
    const night=map==='ch4_stage02', alley=map==='ch3_stage02';
    box(night?0x303146:0x896451,0,.09,0,w,.21,1.94);
    if(alley)p('water',0x83d3d1,0,.21,-.51,w,.057,.83);
    if(i%3!==0){
      wood(night?steel:0xb47545,0,.44,.34,w*.89,.48,.89);
      box(night?0xe44151:0xe5c492,0,.72,.34,w*.94,.09,.97);
      for(let j=-2;j<=2;j++)p('rod',night?0xffc887:alley?0xd98535:map==='cafeteria'?0xded3bb:0xa44235,j*w*.17,.86,.29,.26,.26,.26);
    }else for(const s of [-1,1])p('rod',night?0xd95645:0x79412b,s*.5,.41,.12,.65,.47,.65);
  }else if(map==='ch3_stage04'||map==='ch2_stage04'){
    const wild=map==='ch2_stage04';
    box(wild?0x52653c:0x957050,0,.05,0,w,.1,2);
    for(let j=-1;j<=1;j++){
      const h=.49+.25*sin(i*5+j*4);
      p('rod',wild?0x684731:0x974e27,j*.71,h/2,0,.73,h,.73);
      p('rod',0xebaf6c,j*.71,h,0,.63,.062,.63);
      if(wild)p('ball',0x63823a,j*.7,.29,-.51,.76,.51,.73);
    }
  }else if(map==='ch4_stage06'){
    box(0xa74026,0,.16,0,w,.32,1.62);
    p('rod',0x9e211e,0,.59,0,.95,.62,.95);p('rod',0xf9cf87,0,.93,0,.96,.08,.96);
    for(const s of [-1,1])box(brass,s*w*.4,.37,0,.19,.23,1.55);
  }else if(map==='ch4_stage03'||map==='ch4_stage05'){
    p('water',map==='ch4_stage03'?0xaee1db:0x84bdca,0,.035,.44,w,.05,2.8);
    if(map==='ch4_stage03')for(let j=0;j<7;j++)p('gem',j%2?0x919647:0x69804d,sin(i+j*5)*.83,.25,-.17,.16,.72,.13,0,0,sin(j)*.38);
    else box(0xb9c7c5,0,.14,-.73,w-.025,.32,.39);
  }else if(map==='library'){
    box(0x887768,0,.15,0,w,.31,1.64);
    for(let j=-2;j<=2;j++)box([0xb79868,0x7f4537,0x496663][(j+2+i)%3],j*w*.16,.42,0,w*.14,.44,1.04);
    box(0xe4cfac,0,.7,0,w-.11,.14,1.27);
  }else{b.pop();return false}
  b.pop();return true;
}
const {sin,cos}=Math;
