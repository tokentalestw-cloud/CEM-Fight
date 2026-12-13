// Landmarks sit behind the shared combat boundary. No scenery participates in hit tests.
export function landmarks(b,n){
  const box=b.part.bind(b,'box'), rod=b.part.bind(b,'rod'),part=b.part.bind(b);
  const roof=0x18324c, red=0xb42f1f, cream=0xffe6ae;
  if(n===2){ // harbor
    box(0x2f95b9,0,.21,-19,90,.38,26);
    for(let i=-19;i<=19;i++){
      box(i%2?0x98624a:0xa9724d,i*.92,.16,-8.82,.898,.33,2.38);
      if(i%2)continue;
      rod(roof,i*.92,.69,-8.09,.196,1.16,.196);
      rod(cream,i*.92,1.23,-8.09,.229,.12,.229);
      for(const k of [-1,1])box(cream,i*.92+.92+k*.46,.91,-8.09,.967,.062,.062,0,0,k*.27);
    }
    for(let i=-7;i<=7;i++){
      const x=i*4.6,z=-12-(i%3)*3;
      box(roof,x,.67,z,2.72,.65,1.15);
      box(cream,x,1.024,z,2.78,.103,1.29);
      box(0x427484,x-.47,1.228,z,.774,.436,.81);
      rod(cream,x,2.6,z,.079,4.11,.079);
      part('cone',i%2?cream:0xe25430,x+.4,2.66,z,1.56,3.06,.12,0,0,.23);
    }
    for(let i=0;i<7;i++)rod(i%2?red:cream,7,.79+i*1.44,-11,2.53-i*.18,1.48,2.53-i*.18);
    part('light',0xffefaa,7,10.52,-11,1.5,1.06,1.48);
    part('cone',roof,7,11.59,-11,2.73,1.32,2.71);
  }else if(n===3){ // market
    for(let i=-4;i<=4;i++){
      const x=4*i;
      box(i%2?0x9e6842:0x915049,x,2.89,-10,3.98,5.8,4);
      box(roof,x,1.37,-7.95,3.55,2.6,.2);
      box(0x647278,x,4.42,-7.96,2.63,1.66,.13);
      box(roof,x,5.87,-10,4.05,.192,4.72);
      box(cream,x,4.598,-7.841,2.61,.07,.077);
      box(cream,x,3.671,-7.764,3.19,.123,.686);
      for(let j=-2;j<=2;j++){
        box(roof,x+j*.592,4.43,-7.87,.073,1.694,.097);
        box(cream,x+j*.69,3.906,-7.455,.077,.51,.072);
        box(0x7c2c13,x+j*.69,4.148,-7.455,.701,.061,.092);
        rod(cream,x+j*.69,2.146,-6.24,.167,.11,.167);

        box(j%2?cream:i%2?red:0x43896d,x+j*.8,3,-7.34,.8,.18,2.24,.26);
        part('ball',0xff6726,x+j*.69,2.36,-6.24,.37,.55,.37);
      }
    }
  }else if(n===4){
    for(let i=-12;i<=12;i++){
      const x=i*1.72,z=-11-3*Math.cos(i);
      rod(0x503329,x,6,z,1.26,13,1.26);
      part('ball',0x165644,x,9,z,6,7,6);
      part('ball',0x427a3a,x,1,z,3.4,2.5,3.5);
      for(let j=0;j<4;j++)part('gem',0x8adae0,x+.46*j,.78+j*.12,z+2,.38,1.51,.43,.12*i);
    }
  }else{
    const energy=n===5?0x3be4ff:0xff4770;
    box(0x172641,0,5,-14,58,14,2);
    for(const y of [6.7,7.36,8.02]){
      rod(0x677b96,0,y,-10.1,.56,53,.56,0,0,Math.PI/2);
      for(let i=-6;i<=6;i++)rod(roof,i*3.5,y,-10.1,.674,.28,.674,0,0,Math.PI/2);
    }
    for(let i=-7;i<=7;i++){
      const x=i*3.5;
      box(0x536679,x,5.74,-8.36,1.71,.59,.13);
      for(const side of [-1,1]){
        part('light',energy,x+side*.45,5.76,-8.276,.63,.089,.045);
        box(0x2d425f,x+side*1.4,2.27,-8.14,.42,4.52,.47);
        for(let i=0;i<3;i++)box(0xebad52,x+side*1.4,.41+i*.27,-7.88,.42,.124,.029,0,0,-.32);
      }
      box(0x28425c,x,3.2,-10,2.92,6.54,3.14);
      box(0x091732,x,2.56,-8.36,2.48,3.48,.16);
      for(const s of [-1,1])part('light',energy,x+s*1.2,3,-8.22,.06,5,.07);
      for(let j=0;j<4;j++)box(0x49658a,x,1.02+j*.34,-8.21,1.63,.19,.19);
    }
    for(const r of [1.9,2.2,2.4])part('ring',energy,0,4.26,-7.33,r,r,1);
    part('gem',energy,0,4.26,-7.34,2.24,3.13,2.34);
  }
}
