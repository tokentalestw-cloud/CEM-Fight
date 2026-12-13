// Landmarks sit behind the shared combat boundary. No scenery participates in hit tests.
export function landmarks(b,n){
  const box=b.part.bind(b,'box'), rod=b.part.bind(b,'rod'),part=b.part.bind(b);
  const roof=0x18324c, red=0xb42f1f, cream=0xffe6ae;
  if(n===1){ // East Gate
    box(0x827365,0,1.46,-10,36,3,4);
    box(roof,0,1.56,-7.91,3.1,3.1,.2);
    for(let i=-6;i<=6;i++)box(0xb2a394,i*2.4,3.28,-8.23,1.82,.8,.71);
    for(let j=0;j<2;j++){
      box(red,0,4.31+j*2,-10,9-j*2,2.42,4);
      for(let i=-3+j;i<=3-j;i++){
        box(cream,i*1.35,4.47+j*2,-7.92,.96,1.23,.11);
        box(roof,i*1.35,4.47+j*2,-7.81,.1,1.24,.12);
      }
      for(const s of [-1,1])box(roof,0,5.79+2*j,-10+s*1.63,13-j*2,.29,4,s*.29);
    }
  }else if(n===2){ // harbor
    box(0x2f95b9,0,.21,-19,90,.38,26);
    for(let i=-7;i<=7;i++){
      const x=i*4.6,z=-12-(i%3)*3;
      box(roof,x,.67,z,2.72,.65,1.15);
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
      for(let j=-2;j<=2;j++){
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
    for(let i=-7;i<=7;i++){
      const x=i*3.5;
      box(0x28425c,x,3.2,-10,2.92,6.54,3.14);
      box(0x091732,x,2.56,-8.36,2.48,3.48,.16);
      for(const s of [-1,1])part('light',energy,x+s*1.2,3,-8.22,.06,5,.07);
      for(let j=0;j<4;j++)box(0x49658a,x,1.02+j*.34,-8.21,1.63,.19,.19);
    }
    for(const r of [1.9,2.2,2.4])part('ring',energy,0,4.26,-7.33,r,r,1);
    part('gem',energy,0,4.26,-7.34,2.24,3.13,2.34);
  }
}
