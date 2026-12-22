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
  const dock=map==='ch2_stage02'||map==='ch3_stage01', lab=/^ch2_stage0[56]$/.test(map);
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
    }else{
      box(grass,0,.012,1.46,length,.02,2.92);
    }
    for(let i=0;i<n;i++){
      const u=(i+.5)*cell-length/2;
      if(lab){
        const steel=i%3?0x445d78:0x677c93;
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
