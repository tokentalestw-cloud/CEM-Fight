// Western coast to the Old Mountain Line. Keep planting low around the
// foot plane and wrap landmarks across the end visible from the home lane.
const {PI,sin,cos}=Math;
const timber=0x874929,coal=0x253244,rust=0xb6452a,cream=0xffe8ba;
export function miaoliTown(b,scene,map){
  const n=Number(map.at(-1)),p=b.part.bind(b),box=p.bind(null,'box'),wood=p.bind(null,'wood');
  scene.background.set([0,0x79c4dc,0xffbc93,0xb5dbf2,0xe5c4a5,0x84b6bb,0xffd7b4][n]);
  scene.fog.color.set([0,0xb1d9de,0xffdab1,0xfff1cd,0xe7d1ba,0xcce0da,0xf6dec9][n]);
  box(n===1?0x277a89:0x698847,0,-.39,0,130,.4,130);
  box(0x887965,0,-.105,0,34,.19,13.2);
  function lantern(x,y,z){
    p('orb',0xe93b19,x,y,z,.59,.67,.59);
    for(const s of [-1,1])p('rod',0xe9ae43,x,y+s*.31,z,.29,.071,.29);
    p('light',0xffbf52,x,y-.47,z,.061,.27,.061);
  }
  function stall(x,z,w,h,shade){
    b.push(x,0,z);
    p(n===2?'brick':'wood',shade,0,h/2,0,w,h,3.7);
    for(const s of [-1,1]){
      p('tile',n===2?0x485062:0x515653,0,h+.31,s*1.3,w+.43,.17,2.92,s*.32);
      wood(timber,s*(w/2-.2),1.62,2.25,.23,3.24,.23);
      for(let i=0;i<4;i++)wood(0xd19a5c,s*(.24+.39*i),1.64,1.95,.073,1.65,.08);
    }
    box(coal,0,h+.84,0,w+.44,.16,.22);
    p('glass',0xffc58b,0,1.71,1.88,w-.88,1.69,.11);
    wood(timber,0,2.78,2,w,.25,.44);
    wood(0xd39a62,0,.71,2.55,w-.46,.19,.94);
    if(n===2){
      p('tile',0x59586b,0,3.13,2.38,w,.14,1.65,.24);
      for(let i=-2;i<=2;i++){
        p('drum',i%2?0x8d4322:0xe7ab3f,i*.58,1.11,2.64,.46,.63,.46);
        p('rod',cream,i*.58,1.45,2.64,.49,.077,.49);
      }
      for(const s of [-1,1])lantern(s*1.47,2.49,2.86);
    }else if(n===4){
      for(let i=0;i<3;i++){
        const c=[0xa75d2d,0xd99e5c,0x794026][i];
        p('rod',c,i-1,1.23,2.54,.79,.95,.79);
        p('orb',c,i-1,1.85,2.5,.89,.99,.95);
        for(const s of [-1,1]){
          p('cone',c,i-1+s*.25,2.28,2.54,.38,.56,.37);
          p('orb',0x443122,i-1+s*.19,1.93,2.92,.141,.162,.17);
        }
      }
    }
    b.pop();
  }
  function boat(x,z,c){
    b.push(x,0,z,0,.32);
    box(c,0,.41,0,5.84,.96,1.88);box(cream,0,.86,0,5.9,.18,1.97);
    box(cream,-.43,1.58,0,2.32,1.42,1.54);
    p('glass',0x748796,-.43,1.78,0,2.39,.57,1.61);
    box(c,-.43,2.29,0,2.74,.12,1.87);
    p('rod',cream,-.27,3.21,0,.078,2.1,.078);
    box(0xed532e,.07,4,0,.64,.43,.043);
    for(let i=-2;i<=2;i++)p('drum',coal,i,.48,1,.52,.26,.52,PI/2);
    b.pop();
  }
  function bridge(count){
    for(let j=-count;j<=count;j++){
      const x=j*5.14,h=6.1+.7*sin(7*j);
      p('brick',0xb8502c,x,h/2,0,2.36,h,2.28);
      for(const y of [.41,2,h-.33])p('brick',0x84382c,x,y,0,2.57,.42,2.45);
      for(const s of [-1,1]){
        p('brick',0xd0673d,x+s*.93,2.56,1.22,.47,5.11,.4);
        for(let i=0;i<3;i++)p('brick',i%2?rust:0xc45131,x+s*(1.3+i*.23),h-.21+i*.183,0,.49,.74-i*.16,2.21,0,0,-s*i*.16);
      }
      for(let i=0;i<11;i++)p('ball',i%2?0x458047:0x567240,x+1.27*cos(i*4),h-.14-i*.177,1.07,.56,.78,.57);
      for(let i=0;i<4;i++)p('brick',rust,x-.95+.51*i,h+.33*sin(i*6.7+j),.54,.57,.93,.84,.03,i*.1,.14);
    }
  }
  for(let end=0;end<2;end++){
    if(end)b.push(21,0,.18,0,-PI/2);else b.push(0,0,-12);
    if(n===1){
      for(let j=-1;j<=1;j++){
        const x=j*8;
        p('water',0xa4dfee,x,-.107,0,8,.11,13);
        boat(x,-1,j===0?0x1f5765:0x9b3430);
        p('rod',ivory,x,5,-7,.36,10,.36);
        p('box',ivory,x,10,-7,.83,.79,1.63);
      }
      for(let j=-15;j<=15;j++)wood(0xc39668,j,.06,3,.97,.25,2.61);
    }else if(n===2||n===4||n===5){
      for(let j=-2;j<=2;j++)stall(j*4.54,n===5?-2:0,4.39,n===5?3.29:4.61+cos(j*5)*.57,
        n===2?0xc26441:n===4?0xe3a56c:0x9d7044);
      if(n===2)for(let j=-9;j<=9;j++){
        const y=4.47+.57*cos(j*.67);
        box(coal,j*1.12,y,3.38,1.19,.037,.046,0,0,-.32*sin(j*.67));
        lantern(j*1.12,y-.39,3.38);
      }
      if(n===4)for(let j=-8;j<=8;j++){
        const x=1.63*j;
        p('drum',0xc17439,x,.41,3.83,.78,1.59,.78,PI/2);
        p('rod',0xffce85,x,.41,4.64,.68,.062,.68,PI/2);
        p('rod',0xb76835,x,.41,4.68,.33,.064,.33,PI/2);
      }
      if(n===5){
        for(const s of [-1,1])box(coal,0,.18,2+s*.87,28,.18,.16);
        for(let i=-18;i<=18;i++)wood(timber,i*.76,.08,2,.28,.16,2.74);
        b.push(end?1:-3,0,2);
        box(coal,0,1.07,0,7.3,.51,2.75);
        p('drum',0x27363a,.8,2.11,0,1.96,4.88,1.96,0,0,PI/2);
        for(let j=0;j<4;j++)p('rod',0x996339,j*1.19-.83,2.11,0,2.13,.12,2.13,0,0,PI/2);
        box(0x2f4f4a,-2.47,2.39,0,2.36,2.85,2.68);
        p('glass',0xffc588,-2.47,2.87,0,2.39,.97,2.71);
        box(coal,-2.47,3.81,0,2.69,.18,2.91);
        p('rod',coal,2.44,3.48,0,.72,1.43,.72);
        p('rod',rust,2.44,4.12,0,.95,.19,.95);
        for(let j=-2;j<=2;j++){
          p('drum',coal,j*1.42,.79,1.32,1.34,.32,1.34,PI/2);
          p('drum',rust,j*1.42,.79,1.5,.94,.06,.94,PI/2);
        }
        box(cream,0,.62,1.56,5.94,.12,.074);
        b.pop();
      }
    }else if(n===3){
      for(let j=-4;j<=4;j++){
        const x=j*3.66;
        if(j%3===0){
          for(let i=-2;i<=2;i++)p('arch',cream,x,1,-i*1.21,1.84,2.57,1);
          for(let i=-1;i<=1;i++)box(cream,x+i*1.47,i?2.52:3.57,0,.087,.087,5.02);
        }
        box(0x755034,x,.22,1.5,3.52,.5,3.97);
        for(let i=0;i<9;i++){
          const u=x+i*.37-1.49;
          p('ball',i%2?0x417635:0x639229,u,.71,2.54,.93,.81,2.83);
          p('orb',i%3?0xea242d:0xff6946,u,.59+.15*cos(i*4),3.84,.34,.45,.35);
          p('gem',0x8bb145,u,.79+.15*cos(i*4),3.86,.52,.12,.54);
        }
      }
      p('orb',0xe33034,0,2.88,2.09,3.71,4.14,3.67);
      for(let j=0;j<7;j++)p('gem',0x479045,0,4.77,2.09,1.68,.57,4.52,.23,j*.91);
      for(let j=0;j<26;j++){
        const h=cos(j*4.7)*1.5;
        p('gem',0xffdc84,1.84*sin(j)*Math.sqrt(1-h*h/4),2.82+h,2.09+1.84*cos(j)*Math.sqrt(1-h*h/4),.17,.27,.17);
      }
    }else bridge(end?1:3);
    b.pop();
  }
}
const ivory=0xfaf2db;
export function countyMotion(b,map,t){
  if(map!=='ch3_stage01'&&map!=='ch3_stage05')return;
  for(let end=0;end<2;end++){
    if(end)b.push(21,0,.18,0,-PI/2);else b.push(0,0,-12);
    if(map==='ch3_stage01')for(let j=-1;j<=1;j++){
      for(let k=0;k<3;k++){
        b.push(j*8,10,-6,t*.02,0,t*1.06+k*2*PI/3+j);
        b.part('box',ivory,0,1.72,0,.24,3.54,.16);
        b.part('box',rust,0,3.46,0,.25,.37,.17);
        b.pop();
      }
    }else for(let j=0;j<9;j++){
      const u=(j/9+t*.38)%1;
      b.part('mist',0xe6dcc0,(end?1:-3)+2.44-3*u,4.18+u*3,2,.72+u*2,.86+u,.88+u*2);
    }
    b.pop();
  }
}
