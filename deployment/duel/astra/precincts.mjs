// The courtyard is common to all fighters. Everything vertical stays behind
// the combat apron. Local +Z faces the courtyard.
const {sin,cos,PI}=Math, tau=PI*2;
const cream=0xefd9b2,iron=0x1d343c,copper=0x347674,oak=0x884426,gold=0xe6a140;
const pair=[-1,1];
export function precinct(b,n,wall){
  const p=b.part.bind(b),box=p.bind(null,'box'),rod=p.bind(null,'rod'),light=p.bind(null,'light');
  const drum=p.bind(null,'drum'),orb=p.bind(null,'orb');
  function bay(x,y,z,w,h,tint){
    p('brick',tint,x,y,z,w,h,3.4);
    p('glass',0xffffff,x,y,z+1.71,w*.81,h*.68,.09);
    box(cream,x,y-h*.36,z+1.8,w*.86,.097,.32);
    box(cream,x-w*.46,y,z+1.74,.17,h,.27);
    box(iron,x,y+h*.39,z+1.87,w,.11,.65);
    light(0xffdd97,x,y+h*.36,z+1.97,w*.48,.053,.031);
  }
  function wing(x,z,angle,count,levels,tint){
    b.push(x,0,z,0,angle);
    const width=count*2.75,top=levels*2.88;
    for(let i=0;i<levels;i++){
      for(let j=0;j<count;j++)bay((j-(count-1)/2)*2.75,1.44+i*2.88,0,2.75,2.88,tint);
      box(cream,0,i*2.88+.13,1.74,width,.23,.48);
    }
    box(iron,0,top,0,width+.71,.33,4.57);
    box(cream,0,top+.21,0,width+.47,.11,4.3);
    for(let i=0;i<count;i++)p('tile',n<4?0x864c3b:0x5f869a,(i-(count-1)/2)*2.75,top+.42,.12,2.76,.2,4.25,.14);
    for(let j=1;j<count;j+=3){
      p('tech',0xb0b5ad,(j-count*.5)*2.75,top+.79,-1,1.72,.92,1.16);
    }
    b.pop();
  }
  function steps(x,z,w){
    for(let i=0;i<4;i++)box(i%2?cream:0xbfaa8e,x,.092*(4-i),z+i*.38,w+i*.36,.184,1.04);
  }
  function lantern(x,y,z){
    rod(iron,x,y+.44,z,.043,.81,.043);
    orb(0xdc4320,x,y,z,.48,.64,.48);
    for(const s of pair)rod(gold,x,y+s*.28,z,.28,.078,.28);
    rod(0xff9a28,x,y-.42,z,.059,.26,.059);
  }
  function parasol(x,z,color){
    drum(oak,x,1.36,z,.08,2.72,.08);
    drum(0xd79a5a,x,.94,z,1.54,.109,1.54);
    drum(iron,x,.09,z,.73,.17,.73);
    p('cone',color,x,2.57,z,3.29,.94,3.29);
    for(let i=0;i<6;i++){
      const a=i*tau/6,dx=x+1.06*sin(a),dz=z+1.06*cos(a);
      rod(iron,dx,.28,dz,.095,.56,.095);rod(cream,dx,.56,dz,.49,.11,.49);
      b.push(x,2.54,z,0,a);
      box(cream,0,0,.68,.049,.046,1.52,.52);
      b.pop();
    }
  }
  if(n!==3){
    for(const s of pair){
      wing(s*14,-16.5,0,6,n===1?2:n>=4?4:3,wall);
      wing(s*22,-5,-s*PI/2,8,2+n%2,wall);
    }
  }
  if(n===0){
    // A brick bell tower with a lantern, colonnade and four clock faces.
    wing(0,-16.5,0,5,2,wall);
    p('brick',wall,0,4.65,-12.7,5.25,9.3,5.32);
    for(const h of [.38,4.03,5.62,9.41]){
      box(cream,0,h,-12.7,5.73,.27,5.88);
      box(iron,0,h+.174,-12.7,5.53,.092,5.62);
    }
    for(let i=0;i<4;i++){
      b.push(0,0,-12.7,0,i*PI/2);
      box(cream,2.43,4.92,2.52,.34,9.2,.347);
      drum(iron,0,7.49,2.72,3.13,.22,3.13,PI/2);
      drum(0xffedc5,0,7.49,2.85,2.79,.1,2.79,PI/2);
      for(let j=0;j<12;j++){
        b.push(0,7.49,2.923,0,0,j*PI/6);
        box(iron,0,1.164,0,.078,.237,.057);
        if(j===10||j===2)box(iron,0,j===10?.54:.38,.024,.089,j===10?1.122:.84,.055);
        b.pop();
      }
      b.pop();
    }
    for(let i=0;i<7;i++)box(i%2?copper:0x305b5b,0,9.79+i*.274,-12.7,6.7-i*.71,.29,6.7-i*.71);
    for(const s of pair)for(const k of pair)rod(cream,s*.72,12.05,-12.7+k*.72,.157,1.34,.157);
    orb(gold,0,12,-12.7,.72,.95,.72);
    p('cone',iron,0,13.35,-12.7,3.11,1.72,3.11);
    rod(gold,0,14.28,-12.7,.098,1.16,.098);
    p('glass',0xcbeeff,0,2.23,-10.01,3.52,3.41,.14);
    steps(0,-9.84,4.42);
    for(const s of pair)for(let i=0;i<5;i++){
      const x=s*(4.32+3.13*i);
      p('arch',cream,x,2.89,-11.24,1.56,1.73,3.78);
      box(cream,x+s*1.55,1.48,-11.24,.41,3,.81);
      box(iron,x,4.92,-12.6,3.18,.26,3.97);
      light(0xffcb84,x,3.44,-12,.26,.52,.26);
    }
  }else if(n===1){
    wing(0,-14.1,0,5,2,0xd07349);
    for(let i=-3;i<=3;i++){
      b.push(i*2.67,0,-11.7);
      const color=i%2?0xb33822:0x156366;
      box(iron,0,1.69,0,2.65,2.9,.4);
      box(oak,0,.55,.61,2.61,1.11,1.24);
      box(cream,0,1.16,.66,2.67,.144,1.39);
      for(let j=-2;j<=2;j++){
        const x=j*.531;
        box(j%2?cream:color,x,3.26,.76,.534,.15,2.16,.34);
        box(j%2?cream:color,x,2.737,1.77,.534,.38,.074);
        orb([0xef7527,0xd74725,0x86ae3b][(j+3)%3],x,1.34,.96,.38,.35,.43);
      }
      lantern(.99,2.22,1.69);
      for(const s of pair)rod(oak,1.29*s,1.53,1.6,.108,2.95,.107);
      light(0xffd293,0,2.45,.28,2.18,.08,.11);
      b.pop();
    }
    for(const s of pair)for(let i=0;i<3;i++)parasol(s*(3.46+i*4.22),-6.64,i%2?0x328e89:0xffaa36);
  }else if(n===2){
    // Reading room with a ribbed copper dome, clerestory and portico.
    drum(0x9f4b38,0,4,-14.65,13.6,8,13.6);
    for(const y of [.51,4.58,7.91,8.28])drum(cream,0,y,-14.65,14.41,.31,14.41);
    for(let j=-7;j<=7;j++){
      b.push(0,0,-14.65,0,j*.215);
      p('glass',0xffffff,0,6.28,6.81,1.31,2.5,.112);
      p('glass',0xffd9a2,0,2.52,6.8,1.3,3.61,.122);
      rod(cream,.68,2.56,7.02,.319,4.04,.32);
      for(const y of [.7,4.38])rod(0xd4b980,.68,y,7.02,.49,.25,.48);
      b.pop();
    }
    orb(copper,0,8.27,-14.65,13.9,6.81,13.9);
    for(let i=0;i<16;i++)p('arch',0x26515a,0,8.31,-14.65,6.39,3.14,.64,0,i*PI/16);
    drum(cream,0,11.73,-14.65,2.69,.58,2.69);
    orb(gold,0,12.08,-14.65,2.5,1.12,2.5);
    steps(0,-7.14,7);
  }else if(n===3){
    // Plum garden: bridge with staggered steps, pond and open timber pavilion.
    p('water',0x8ddec9,0,-.036,-14.9,53,.031,18.22);
    for(let i=0;i<12;i++){
      const x=(i-5.5)*4.6;
      p('brick',0xbaa789,x,1.35,-22,4.63,2.74,1);
      p('tile',iron,x,2.82,-22,4.6,.156,1.44,.17);
      box(oak,x-2.29,1.37,-21.43,.22,2.75,.26);
      p('ring',0x43322b,x,1.47,-21.41,.89,.89,1.43);
      for(let j=-2;j<=2;j++)box(oak,x+j*.241,1.47,-21.37,.061,1.6-j*j*.073,.075);
    }
    for(let i=0;i<13;i++){
      const z=-6.35-i*.466,h=.15+.67*sin(i*PI/12);
      p('wood',oak,0,h,z,3.41,.18,.463);
      for(const s of pair){
        rod(0xa82d1d,s*1.56,h+.47,z,.15,1.06,.15);
        box(0xba3a22,s*1.56,h+.88,z,.157,.14,.56,.38*cos(i*PI/12));
        orb(gold,s*1.56,h+1,z,.18,.18,.18);
      }
    }
    drum(cream,0,.39,-15.72,9.55,.9,9.55);
    for(let i=0;i<8;i++){
      b.push(0,0,-15.72,0,i*PI/4+PI/8);
      rod(0x9f2e21,0,3.09,3.46,.424,4.77,.424);
      rod(iron,0,.98,3.46,.623,.43,.623);
      for(let k=0;k<4;k++)box(k%2?gold:0x275957,0,4.68+k*.19,3.46,.79+.41*k,.18,.853+.27*k);
      lantern(0,4.24,3.87);
      b.pop();
    }
    for(let i=0;i<10;i++){
      const d=12-i*.93;
      p('rod',i%2?0x174e51:0x285456,0,5.42+i*.224,-15.72,d,.292,d);
    }
    for(let j=0;j<16;j++){
      b.push(0,0,-15.72,0,tau*j/16);
      box(0x446862,0,6.51,3.278,.083,.092,5.238,.459);
      box(0x542416,0,5.25,5.089,1.92,.151,.33,0,.012);
      if(j%2)box(gold,0,5.22,5.27,.29,.128,.113);
      b.pop();
    }
    orb(gold,0,7.89,-15.72,.71,1.02,.71);
    for(let i=0;i<46;i++){
      const x=(i%2?1:-1)*(3.04+i*.96%12),z=-6.7-i*2.41%10;
      rod(0x448245,x,.027,z,.87,.038,.78);
      if(i%3===0)orb(0xffb7c5,x,.13,z,.375,.21,.365);
    }
  }else if(n===4){
    wing(0,-15.6,0,5,3,0xa1afae);
    // Walkable plaza in front of a suspended crystal lattice sculpture.
    for(const s of pair){
      drum(iron,s*4.4,.65,-9,2.31,1.3,2.31);
      for(let k=0;k<10;k++)rod(k%3?cream:0x1196bf,s*4.4,1.47+k*.48,-9,1.327,.419,1.33);
    }
    for(let i=0;i<3;i++)p('ring',i===1?0xffb43a:0x55d9ea,0,4.77,-9.76,3.39,3.39,3.39,.73,i*PI/3,.19);
    for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){
      orb(y===1?gold:0x23badd,1.48*x,4.77+y*1.48,z*1.48-9.76,.749,.749,.749);
      rod(iron,x*1.48,4.77,z*1.48-9.76,.146,3,.146);
      rod(iron,0,4.77+y*1.48,z*1.48-9.76,.146,3,.146,0,0,PI/2);
      rod(iron,x*1.48,4.77+y*1.48,-9.76,.146,3,.146,PI/2);
    }
    p('gem',0x76edf4,0,4.77,-9.76,2.36,3.69,2.36);
    drum(iron,0,.36,-9.76,6.36,.72,6.36);
    drum(0x3ec1c8,0,.76,-9.76,5.19,.14,5.19);
  }else{
    // Two stepped glass research wings connected by a solar sky bridge.
    for(const s of pair){
      for(let i=0;i<5;i++){
        b.push(s*(6.51+i*.51),i*2.16,-11.34,0,s*i*.09);
        for(let j=-1;j<=1;j++)p('glass',0xa6edff,j*2.32,1.22,0,2.33,2.38,5.6);
        box(cream,0,2.22,0,7.79,.27,6.12);
        for(let j=-4;j<=4;j++)box(iron,j*.77,1.07,2.96,.147,2.12,.627,0,-.56*s);
        b.pop();
      }
    }
    for(let i=-2;i<=2;i++)p('glass',0xffffff,i*2.132,5.01,-10,2.12,2.25,3.3);
    for(const y of [3.74,6.34])box(iron,0,y,-10,11.79,.354,4.1);
    for(let i=-5;i<=5;i++)box(cream,i*.875,5,-8.14,.15,2.71,.229,0,0,i%2?.382:-.382);
    for(let i=-4;i<=4;i++)p('tech',0x4780ac,i*1.4,6.79,-9.98,1.39,.092,3.62,.217);
    steps(0,-10.78,7.49);
  }
}
