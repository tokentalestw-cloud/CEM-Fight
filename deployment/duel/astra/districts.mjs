import {setback} from './grounds.mjs';
// Landmarks sit behind the shared combat boundary. No scenery participates in hit tests.
export function landmarks(b,n){
  const box=b.part.bind(b,'box'), rod=b.part.bind(b,'rod'),part=b.part.bind(b);
  const roof=0x18324c, red=0xb42f1f, cream=0xffe6ae;
  const {sin,cos,PI}=Math, tau=PI*2;
  const drum=part.bind(null,'drum'),orb=part.bind(null,'orb'),light=part.bind(null,'light');
  const pair=[-1,1];
  if(n===2){ // harbor
    for(let i=-4;i<=4;i++)for(let j=0;j<4;j++)
      part('water',0xf2ffff,i*13,-.014,-13-j*13,13.01,.05,13.02);
    for(let i=-7;i<=7;i++){
      part('wood',0xb47751,i*2.78,.064,-6.88,2.784,.139,2.76);
      const x=i*4.13,h=2.5+(i*i+43)%4;
      part('brick',i%2?cream:0xff9766,x,h/2,-31,4,h,4);
      part('glass',0xffffff,x,h*.52,-28.96,3.5,h*.76,.119);
      part('tile',roof,x,h,-31,4.21,.24,4.4,.17);
    }
    for(const s of pair){
      for(let i=0;i<2;i++){
        const x=s*(11.62+i*2.26);
        part('wood',0xb27247,x,.77,-5.31,1.46,1.51,1.51);
        for(const a of pair)box(roof,x+a*.53,.76,-5.31,.106,1.56,1.55);
      }
      for(let i=0;i<3;i++){
        const x=s*(1.8+i*2.83);
        rod(roof,x,.493,-5.79,.429,.954,.429);
        rod(cream,x,.702,-5.79,.453,.172,.453);
        part('ring',0xff7020,x,.52,-5.47,.347,.347,4.41);
      }
    }
    drum(0x706f63,7,.44,-11,4.13,.91,4.13);
    drum(roof,7,9.99,-11,3.17,.26,3.17);
    for(let i=0;i<16;i++){
      const a=i*tau/16;
      rod(roof,7+1.45*sin(a),10.48,-11+1.45*cos(a),.065,1,.065);
      if(i%2===0)rod(roof,7+.859*sin(a),10.89,-11+.859*cos(a),.088,1.71,.088);
      b.push(7,10.93,-11,0,a);box(roof,0,0,1.45,.591,.064,.066);b.pop();
    }
    for(let i=0;i<6;i++)box(roof,7,1.59+i*1.43,-9.79-i*.092,.451,.695,.225);
    drum(red,7,11.67,-11,2.56,.18,2.56);
    for(let i=-19;i<=19;i++){
      box(i%2?0x98624a:0xa9724d,i*.92,.16,-8.82,.898,.33,2.38);
      if(i%2)continue;
      rod(roof,i*.92,.69,-8.09,.196,1.16,.196);
      rod(cream,i*.92,1.23,-8.09,.229,.12,.229);
      for(const k of [-1,1])box(cream,i*.92+.92+k*.46,.91,-8.09,.967,.062,.062,0,0,k*.27);
    }
    for(let i=-7;i<=7;i++){
      const x=i*4.6,z=-16-Math.abs(i%3)*3;
      orb(roof,x,.387,z,3.53,1.14,1.47);
      for(const side of pair){
        box(red,x,.643,z+side*.648,2.23,.084,.087);
        box(cream,x-side*.389,2.595,z,.038,4.29,.04,0,0,-side*.197);
      }
      box(cream,x,1.024,z,2.78,.103,1.29);
      box(0x427484,x-.47,1.228,z,.774,.436,.81);
      rod(cream,x,2.6,z,.079,4.11,.079);
      part('cone',i%2?cream:0xe25430,x+.4,2.66,z,1.56,3.06,.12,0,0,.23);
    }
    for(let i=0;i<7;i++)rod(i%2?red:cream,7,.79+i*1.44,-11,2.53-i*.18,1.48,2.53-i*.18);
    part('light',0xffefaa,7,10.52,-11,1.5,1.06,1.48);
    part('cone',roof,7,11.59,-11,2.73,1.32,2.71);
  }else if(n===3){ // market
    for(let i=-8;i<=8;i++){
      const x=i*3.67,y=5+(i*i+7)%4;
      part('brick',i%2?0xdba577:0xb04b2b,x,y/2,-16,3.65,y,4);
      part('glass',0xefd6b9,x,y-.99,-13.95,2.89,1.39,.121);
      part('tile',roof,x,y,-16,3.79,.269,5.03,.213);
    }
    for(let i=-6;i<=6;i++){
      const x=4*i;
      b.push(x,0,-10,0,0,0,1);
      for(const s of pair){
        part('tile',0x434149,0,6.38,s*1.283,4.02,.227,2.884,s*.371);
        box(cream,s*1.897,4.47,2.163,.176,3.11,.332);
        rod(red,s*1.817,1.42,3.32,.182,2.9,.18);
        box(0x562c17,s*1.49,1.25,2.64,.46,2.5,.92);
        for(let k=0;k<4;k++)light(0xffc765,s*1.48,.44+k*.47,3.113,.242,.193,.051);
      }
      box(roof,0,6.98,0,4.05,.189,.32);
      part('arch',cream,0,5.73,2.39,1.69,.863,1.12);
      box(0x704123,0,.468,3.74,3.28,.945,.62);
      for(let j=0;j<9;j++)orb(i%2?0xff8a24:0xffc959,j*.335-1.34,1.049,3.74,.342,.319,.317);
      b.pop();
      part('brick',i%2?0xbf7350:0xbb6558,x,2.89,-10,3.98,5.8,4);
      box(roof,x,1.37,-7.95,3.55,2.6,.2);
      part('glass',0xffeab3,x,4.42,-7.96,2.63,1.66,.13);
      box(roof,x,5.87,-10,4.05,.192,4.72);
      box(cream,x,4.598,-7.841,2.61,.07,.077);
      box(cream,x,3.671,-7.764,3.19,.123,.686);
      for(let j=-2;j<=2;j++){
        box(roof,x+j*.592,4.43,-7.87,.073,1.694,.097);
        box(cream,x+j*.69,3.906,-7.455,.077,.51,.072);
        box(0x7c2c13,x+j*.69,4.148,-7.455,.701,.061,.092);
        rod(cream,x+j*.69,2.146,-6.24,.167,.11,.167);

        box(j%2?cream:i%2?red:0x43896d,x+j*.8,3,-7.34,.8,.18,2.24,.26);
        part('orb',0xff6726,x+j*.69,2.36,-6.24,.37,.55,.37);
      }
    }
    for(let i=-9;i<=9;i++){
      const x=i*1.53,y=4.22+.021*i*i;
      box(roof,x,y,-4.82,1.589,.038,.046,0,0,.027*i);
      rod(roof,x,y-.21,-4.82,.044,.46,.044);
      orb(red,x,y-.59,-4.82,.579,.642,.579);
      light(0xffae36,x,y-.59,-4.522,.14,.236,.021);
      rod(cream,x,y-.94,-4.82,.189,.125,.189);
    }
  }else if(n===4){
    // Buttress roots and a sacred rope wrap the main trunk.
    for(let i=-11;i<=11;i++){
      const x=i*1.83,z=-21+3*cos(i);
      rod(0x4e3321,x,6,z,1.35,14,1.33);
      for(let j=0;j<3;j++)part('ball',j===1?0x296243:0x1b5036,x+j-1,9+j,z,6.12,4.88,5.53);
    }
    for(let i=0;i<20;i++){
      b.push(0,0,-12.91,0,tau*i/20);
      const h=8+1.4*sin(i*11);
      rod(i%2?0x683e2a:0x593726,0,5.1,2.19,1.277,11,1.41,-.071);
      rod(0x68432b,0,1.072,3.288,.781,4.13,1.276,-.927);
      part('ball',0x465a2c,0,.42,4.337,1.24,.736,1.83);
      rod(0x442e1f,0,h,3,.79,5.28,.898,.949);
      part('ball',i%2?0x456c38:0x255139,0,h+1.67,4.41,4.64,3.61,3.23);
      box(0xe0af64,0,3.39+.217*cos(4*tau*i/20),2.901,1.08,.21,.249);
      if(i%2)box(cream,0,2.96,3.09,.237,.919,.049,0,0,-.197);
      b.pop();
    }
    for(const side of pair)for(let i=0;i<5;i++){
      const x=side*(3+i*2.13),z=-6-.75*sin(i);
      rod(0x52605a,x,.623,z,.36,1.289,.36);
      box(0x45433a,x,1.31,z,.889,.125,.879);
      light(0xffca65,x,1.68,z,.527,.593,.523);
      part('cone',0x445449,x,2.22,z,1.263,.629,1.263);
      for(let j=0;j<4;j++)part('gem',0x8adae0,x+.306*j,.48+j*.101,z+1,.37,.89,.41,.19*j);
    }
  }else{
    const energy=n===5?0x3be4ff:0xff4770;
    const boss=n===6;
    b.push(0,0,setback);
    // Machine bays on the reverse approach. Keep the rail below the
    // camera sightline, including the far ends of the playable lanes.
    for(let i=-6;i<=6;i++){
      const x=i*3.8;
      box(0x293950,x,.47,8.95,3.76,.94,.65);
      box(0x657d91,x,.97,8.95,3.77,.11,.79);
      light(energy,x,.68,8.605,2.98,.057,.06);
      for(const side of pair)box(0x162439,x+side*1.68,.58,8.59,.18,1.17,.21);
      if(i%2===0){
        box(0x22334b,x,1.97,13.4,7.52,4,3.3);
        box(0x516981,x,4,13.4,7.53,.18,3.42);
        for(let j=-2;j<=2;j++){
          box(0x131d39,x+1.37*j,2.19,11.72,1.15,2.68,.17);
          light(energy,x+1.37*j,3.14,11.62,.77,.079,.039);
        }
      }
    }
    b.pop();
    for(let i=-6;i<=6;i++){
      const x=i*4;
      part('tech',0x577184,x,5.6,-17,3.981,13,3.98);
      for(let j=0;j<4;j++)light(energy,x,10.5+j*.321,-14.95,2.72,.091,.091);
      if(boss&&Math.abs(i)<2)continue;
      drum(0x82939d,x,6.4,-12,2.97,11.93,2.97);
      orb(0xdde2da,x,12.31,-12,2.94,1.71,2.94);
      for(let j=0;j<4;j++)drum(j===2?0xe59f33:roof,x,8.94+j*.962,-12,3.02,.201,3.02);
      for(const side of pair)rod(0xb9d5d7,x+side*1.37,6.49,-10.99,.23,12.12,.25);
    }
    if(boss){
      for(let i=0;i<24;i++){
        b.push(0,5.52,-10,0,0,tau*i/24);
        part('tech',i%2?0x80546c:0x577497,0,4.969,0,1.21,1.59,2.22);
        light(energy,0,4.81,1.142,.267,.938,.128);
        box(roof,0,3.96,0,.45,.887,1.71);
        b.pop();
      }
      drum(0x170f2a,0,5.52,-11.84,9.579,1.27,9.579,Math.PI/2);
      for(const s of pair)for(let i=0;i<3;i++){
        b.push(s*(7.42+i*3.33),0,-7.52,0,-s*.41);
        part('tech',0x5f4b70,0,4,0,1.58,8.09,2.349,0,0,-s*.161);
        light(energy,0,4,1.21,.179,7.77,.16,0,0,-s*.161);
        b.pop();
      }
    }
    for(const y of [6.7,7.36,8.02]){
      rod(0x677b96,0,y,-10.1,.56,53,.56,0,0,Math.PI/2);
      for(let i=-6;i<=6;i++)rod(roof,i*3.5,y,-10.1,.674,.28,.674,0,0,Math.PI/2);
    }
    for(let i=-7;i<=7;i++){
      if(boss&&Math.abs(i)<2)continue;
      const x=i*3.5;
      box(0x536679,x,5.74,-8.36,1.71,.59,.13);
      for(const side of [-1,1]){
        part('light',energy,x+side*.45,5.76,-8.276,.63,.089,.045);
        box(0x2d425f,x+side*1.4,2.27,-8.14,.42,4.52,.47);
        for(let i=0;i<3;i++)box(0xebad52,x+side*1.4,.41+i*.27,-7.88,.42,.124,.029,0,0,-.32);
      }
      part('tech',0x7891aa,x,3.2,-10,2.92,6.54,3.14);
      box(0x091732,x,2.56,-8.36,2.48,3.48,.16);
      for(const s of [-1,1])part('light',energy,x+s*1.2,3,-8.22,.06,5,.07);
      for(let j=0;j<4;j++)box(0x49658a,x,1.02+j*.34,-8.21,1.63,.19,.19);
    }
    if(!boss){
      for(const s of pair)for(let j=0;j<3;j++){
        const x=s*(3.36+j*4.61);
        part('tech',0xb9d8e7,x,1.2,-6.7,2,2.45,1.28);
        light(energy,x,1.63,-6,.79,.46,.088);
        for(const k of pair)rod(roof,x+.874*k,1.56,-6.06,.181,3.199,.182);
      }
    }
  }
}

// Moving pieces use the live pool and never participate in collisions.
export function districtMotion(b,map,t){
  const boss=map==='ch2_stage06',p=b.part.bind(b);
  if(map==='ch2_stage02'){
    for(let i=0;i<46;i++){
      p('light',0x96dace,i*1.719%38-19,.031,-9.38-(i*1.322+t*.39)%14,.46+.25*Math.sin(t*3+i),.013,.066);
    }
  }else if(map==='ch2_stage05'||boss){
    const y=boss?5.52:4.26,z=boss?-9.03:-7.26,c=boss?0xff3577:0x37def7;
    for(let i=0;i<3;i++){
      b.push(0,y,z,0,0,t*(i%2?.23:-.24)+i);
      const r=boss?3.12+i*.348:1.82+i*.19;
      p('ring',c,0,0,0,r,r,2.13);
      for(let j=0;j<8;j++){
        b.push(0,0,0,0,0,j*.785398);
        p('light',i===1?0xffe3c0:c,0,r,.046,.338,.132,.146);
        b.pop();
      }
      b.pop();
    }
    const d=boss?3.79:1.84;
    p('gem',c,0,y,z,d,d*1.49,d,.15,t);
    p('spark',0xffefc8,0,y,z,d*.653,d*1.289,d*.67,.17,t+.847);
  }
}
