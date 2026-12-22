const {cos,sin,PI}=Math;
const sides=[-1,1],red=0xbb3221,gold=0xe8a348,cream=0xffecc6,iron=0x2b3444,jade=0x226260;
const air=[0,0xffe9c7,0x475279,0xffdbae,0xffecd4,0xcadbe3,0xffdeb6];
const sky=[0,0x8ab9dc,0x1a2144,0xf49571,0x94d2f2,0x79badc,0xf1ab76];

export function taichungCity(b,scene,map,label){
  const n=+map.at(-1),p=b.part.bind(b),q=p.bind(null,'box'),lamp=p.bind(null,'light');
  scene.background.set(sky[n]);scene.fog.color.set(air[n]);
  q(n===3?0x629796:n===4?0x809444:0x606064,0,-.32,0,122,.52,122);
  const signs=['','臺 中 驛','逢 甲 夜 市','','新 社 花 海','','鎮 瀾 宮'];
  if(signs[n]){
    label.visible=true;
    const c=label.material.map.image,g=c.getContext('2d');
    g.fillStyle=n===2?'#a42b42':n===6?'#681b14':'#183d41';g.fillRect(0,0,c.width,c.height);
    g.strokeStyle='#f6c670';g.lineWidth=5;g.strokeRect(4,4,504,88);
    g.fillStyle='#ffe5ae';g.font='bold 62px sans-serif';g.textAlign='center';g.fillText(signs[n],256,70);
    label.material.map.needsUpdate=true;
    label.position.set(0,[0,3.84,4.06,0,2.28,0,3.65][n],-[0,8.94,8.61,0,8.97,0,8.67][n]);
  }
  function lantern(x,y,z){
    p('orb',red,x,y,z,.65,.83,.61);
    for(const s of sides)p('rod',gold,x,y+s*.37,z,.44,.089,.43);
    lamp(0xf59933,x,y-.58,z,.077,.4,.077);
  }
  function roof(y,width,depth,c){
    for(const s of sides){
      p('tile',c,0,y,s*depth*.49,width,.2,depth*1.18,s*.43);
      q(gold,0,y-depth*.23,s*depth,width,.13,.16);
      for(const k of sides)for(let j=0;j<4;j++){
        q(j===3?gold:c,k*(width*.5+.18*j),y-depth*.23+.055*j*j,s*depth,.44,.16,.19,0,0,k*j*.255);
      }
    }
    q(jade,0,y+depth*.25,0,width+.48,.23,.28);
  }
  function station(){
    p('brick',0xc2543d,0,2.25,0,26,4.5,3.4);
    for(let i=-5;i<=5;i++){
      const x=i*2.29;
      q(cream,x,2,1.88,.27,4,.39);
      if(i===5)continue;
      p('glass',0xbae2ff,x+1.14,1.33,1.77,1.69,2.65,.097);
      p('arch',cream,x+1.14,2.47,1.93,.99,1.16,1.04);
      for(let j=-1;j<=1;j++)q(iron,x+1.14+.44*j,1.35,1.86,.053,2.63,.09);
    }
    q(cream,0,4.13,1.83,26.1,.39,.29);roof(4.87,26,2.34,0x355d62);
    p('brick',0xd36346,0,3.24,1.89,5.14,6.48,2.15);
    q(iron,0,1.64,3,3.99,3.29,.12);
    for(const s of sides){
      q(cream,s*2.34,3.15,3,.36,6.44,.26);
      q(cream,s*1.29,6.56,3,2.93,.26,.29,0,0,-s*.4);
    }
    p('rod',iron,0,5.4,3.1,1.81,.29,1.81,PI/2);
    p('rod',cream,0,5.4,3.27,1.57,.081,1.57,PI/2);
    for(let j=0;j<12;j++)q(iron,.62*sin(j*PI/6),5.4+.62*cos(j*PI/6),3.338,.057,.15,.044,0,0,-j*PI/6);
    q(iron,.18,5.54,3.36,.064,.54,.04,0,0,-.97);q(iron,-.21,5.4,3.36,.56,.056,.04);
  }
  function night(){
    for(let j=-4;j<=4;j++){
      const x=j*3.57,col=[0xe95561,0xf9af33,0x2aadb6,0xaf64bc][j+4&3];
      const h=7+2*cos(j*5);
      q(iron,x,h/2,-3,3.54,h,4);
      for(let k=0;k<3;k++)lamp(k%2?0xffdb97:col,x,4.3+k*1.29,-.94,2.48,.34,.07);
      lamp(col,x+1.2,4.7,.13,.54,2.62,.32);
      for(let k=0;k<3;k++)q(iron,x+1.2,4+k*.7,.31,.31,.36,.05);
      q(0x50293a,x,.59,1.96,3.41,1.15,1.48);
      q(iron,x,1.21,2,3.47,.15,1.64);
      for(const s of sides)q(iron,x+s*1.54,1.87,2,.11,2.44,.12);
      for(let k=-4;k<=4;k++){
        q(k%2?col:cream,x+k*.393,2.96,1.92,.39,.14,2.26,.28);
        q(k%2?col:cream,x+k*.393,2.48,2.97,.39,.37,.097);
        p('rod',k%2?cream:gold,x+k*.32,1.49,2.31,.23,.41,.23);
      }
      lamp(0xffe2a2,x,2.31,2.38,3.1,.074,.12);
    }
    for(let i=-20;i<=20;i++)lamp(i%2?0xffcb78:0xff7664,i*.73,3.69+.43*cos(i*.44),2.8,.16,.24,.14);
  }
  function tidal(){
    p('water',0xb3cde4,0,-.01,-6,44,.052,24);
    for(let i=-2;i<=2;i++){
      const x=i*8;
      p('rod',cream,x,4.91,-6,.42,10,.42);
      q(cream,x,10,-6,.84,.82,1.56);
      p('rod',0xdf5031,x,.8,-6,.43,1.51,.43);
    }
    for(let j=-24;j<=24;j++){
      p('wood',0xc78d53,j*.59,.27,1,.565,.19,2.41);
      if(j%3)continue;
      for(const s of sides)p('rod',0x743821,j*.59,.7,1+s,.16,1.4,.16);
    }
    for(const s of sides)q(0xc29765,0,1.33,1+s,28.8,.13,.14);
  }
  function garden(){
    for(let i=-2;i<=2;i++){
      const x=i*4.6;
      if(i%2){
        p('drum',cream,x,2.07,-2,2.87,4.2,2.87);
        p('cone',0xb94130,x,5.21,-2,3.8,2.7,3.8);
        q(0x683f2e,x,1,-.61,.8,2,.12);
        for(let k=0;k<4;k++){
          b.push(x,3.61,-.36,0,0,k*PI/2+.72);
          q(iron,0,1.45,0,.13,2.91,.11);q(gold,.25,1.91,0,.52,1.83,.091);b.pop();
        }
      }
      for(let j=-3;j<=3;j++)for(let k=0;k<2;k++){
        p('ball',0x4c7a42,x+j*.66,.51,1+k*.8,.99,1.33,.87);
        p('ball',[0xe06e93,0xf6bf46,0xb984c6][(k+i+3)%3],x+j*.66,1+.19*sin(i*43+j*7+k),1+k*.8,.74,.59,.72);
      }
    }
  }
  function opera(){
    // Curved hourglass facade between deep blue glazed bays.
    p('glass',0x99bace,0,4.3,-.83,29,8.6,2);
    for(let i=-3;i<=3;i++){
      const x=i*4.22;
      for(let j=0;j<26;j++){
        const y=(j+.5)*.338,rad=.61+1.54*(.5+.5*cos(y*1.44+i*PI))**1.4;
        q(0xe3e2d3,x,y,.64,rad*2,.37,1.14+.24*cos(y));
      }
      p('arch',cream,x+2.1,1.32,1.49,1.57,1.33,1.25);
    }
    q(cream,0,8.89,.51,30,.47,2.49);
    p('water',0xb8e7f1,0,.094,2.42,30,.162,1.69);
  }
  function temple(){
    p('brick',red,0,1.95,0,21,4,3.2);
    for(let i=-4;i<=4;i++){
      const x=i*2.28;
      q(0x532a24,x,1.64,1.7,1.91,3.34,.21);
      for(const s of sides)q(gold,x+s*.12,1.58,1.84,.1,.42,.079);
      lantern(x,2.87,2.74);
      p('drum',red,x+1.13,1.96,2.41,.41,3.91,.41);
      for(let j=0;j<4;j++)q(j%2?gold:jade,x+1.13,3.43+j*.19,2.44,.6+j*.27,.16,.65);
    }
    q(jade,0,3.82,2.91,21.6,.51,.37);roof(4.86,22,3.19,0xc84d21);
    p('brick',0xa13c20,0,5.61,0,11,2.21,2);
    roof(6.86,12,2.06,0xdc5922);
    for(const s of sides){
      for(let i=0;i<14;i++){
        const x=s*(.93+i*.38),y=7.75+.37*sin(i*.85);
        p('orb',jade,x,y,0,.61,.58,.49);p('gem',gold,x,y+.33,0,.27,.63,.19);
      }
      p('orb',gold,s*.91,8.14,0,.86,.74,.75);
    }
    p('orb',red,0,8.39,0,.72,.72,.72);
  }
  const draw=[null,station,night,tidal,garden,opera,temple][n];
  b.push(0,0,-12);draw();b.pop();
  b.push(22,0,0,0,-PI/2,0,.82);draw();b.pop();
}
export function cityMotion(b,map,t){
  if(map==='ch4_stage03'){
    for(const end of [false,true]){
      if(end)b.push(22,0,0,0,-PI/2,0,.82);else b.push(0,0,-12);
      for(let i=-2;i<=2;i++)for(let j=0;j<3;j++){
        b.push(i*8,10,-5.16,0,0,t*.74+i+j*2*PI/3);
        b.part('box',cream,0,1.92,0,.23,3.91,.12);
        b.part('box',red,0,3.64,0,.23,.31,.13);b.pop();
      }
      b.pop();
    }
  }else if(map==='ch4_stage05'){
    for(let j=-12;j<=12;j++){
      const h=.76+.64*sin(t*2+j*.63);
      b.part('mist',0x9be9ff,j,h/2,-9.55,.12,h,.12);
    }
  }
}
