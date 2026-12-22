// One reusable texture for the whole courtyard. Coordinates are metres in
// the combat world, so track gauges and tiles stay aligned with edge props.
import * as T from './build/three.module.min.js';
import {randomStream} from './materials.mjs';
const tau=Math.PI*2;
export function arenaFloor(mesh){
  const canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=1024;
  const g=canvas.getContext('2d',{alpha:false}),tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  mesh.material.map?.dispose();
  mesh.material.map=tex;
  const grain=document.createElement('canvas');
  grain.width=grain.height=256;
  const gc=grain.getContext('2d'),img=gc.createImageData(256,256),rnd=randomStream(324);
  for(let i=0;i<img.data.length;i+=4){
    const v=128+(rnd()-.5)*190;
    img.data[i]=img.data[i+1]=img.data[i+2]=v;img.data[i+3]=255;
  }
  gc.putImageData(img,0,0);
  const noise=g.createPattern(grain,'repeat');
  let last;
  return id=>{
    if(last===id)return;
    g.save();g.scale(canvas.width/48,canvas.height/24);g.translate(24,12);
    paintFloor(g,id);g.restore();
    g.save();g.globalCompositeOperation='overlay';g.globalAlpha=.19;
    g.fillStyle=noise;g.fillRect(0,0,canvas.width,canvas.height);g.restore();
    tex.needsUpdate=true;last=id;
  };
}

export function paintFloor(g,id){
  const rand=randomStream(784+Array.from(id).reduce((a,c)=>a+c.charCodeAt(0),0));
  function rect(c,x,z,w,h){g.fillStyle=c;g.fillRect(x,z,w,h)}
  function fill(c){rect(c,-24,-12,48,24)}
  function oval(c,x,z,w,h=w,a=0){
    g.beginPath();g.ellipse(x,z,w,h,a,0,tau);g.fillStyle=c;g.fill();
  }
  function ring(c,x,z,r,w=.064){
    g.beginPath();g.arc(x,z,r,0,tau);g.strokeStyle=c;g.lineWidth=w;g.stroke();
  }
  function line(c,w,...points){
    g.beginPath();for(let i=0;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
    g.strokeStyle=c;g.lineWidth=w;g.stroke();
  }
  function at(x,z,a,fn){g.save();g.translate(x,z);g.rotate(a);fn();g.restore()}
  function tile(colors,w,h,offset=.5,seam=.032){
    fill('#584b46');
    for(let j=-Math.ceil(12/h);j*h<12;j++)for(let i=-Math.ceil(24/w)-1;i*w<24;i++){
      const x=w*(i+(j&1)*offset),z=j*h;
      rect(colors[Math.floor(rand()*colors.length)],x,z,w-seam,h-seam);
      line('#fff6df4a',.024,x,z+h-seam,x,z,x+w-seam,z);
    }
  }
  function flecks(c,n,r){
    for(let i=0;i<n;i++)oval(c[i%c.length],rand()*35-17.5,rand()*13-6,r*(.25+rand()),r*.34,rand()*tau);
  }
  function bloom(x,z,r,c,n=5){
    at(x,z,x*.41,()=>{
      for(let j=0;j<n;j++)at(0,0,j*tau/n,()=>oval(c,0,-r*.47,r*.34,r*.54));
      oval('#e6aa50',0,0,r*.18);
    });
  }
  function timber(long=false){
    tile(['#b98259','#a6744e','#a37354','#b98961','#956649'],long?3.85:.48,long?.52:3.62);
    for(let i=0;i<1900;i++){
      const a=rand()*48-24,b=rand()*24-12;
      rect(i%2?'#f6c5753d':'#492f2638',a,b,long?rand()*2:.023,long?.018:rand()*1.7);
    }
  }
  function stone(){tile(['#aaa396','#bbb1a0','#b3ad9e','#ada696'],1.21,.72)}
  function tracks(z){
    rect('#64584d',-24,z-1.42,48,2.84);
    for(let x=-24;x<24;x+=.67){
      rect('#443737',x,z-1.28,.33,2.56);
      rect('#926348',x,z-1.23,.27,2.46);
      for(const s of [-1,1])rect('#392f29',x-.055,z+.83*s-.23,.42,.46);
    }
    for(const s of [-1,1]){
      const y=z+s*.83;
      rect('#393333',-24,y-.1,48,.21);rect('#abb0aa',-24,y-.08,48,.12);
      rect('#f5e9d0',-24,y-.08,48,.036);
    }
  }
  function waves(c,h){
    for(let i=0;i<430;i++){
      const x=rand()*39-19,z=rand()*16-7;
      oval(c,x,z,.13+rand()*.8,h*rand(),-.11);
    }
  }
  function radial(r,count,c){
    for(let j=0;j<count;j++)at(0,0,j*tau/count,()=>rect(c,r-.26,-.032,.48,.064));
  }
  switch(id){
    case 'lawn':
      fill('#709955');
      for(let i=-10;i<=10;i++)rect(i%2?'#85ab5b':'#7da054',i*2.5,-12,2.5,24);
      for(let i=0;i<2800;i++)oval(i%2?'#d3d2704a':'#41683338',rand()*42-21,rand()*20-10,.085,.022,rand()*tau);
      ring('#ede6b6a1',0,.45,2.38,.08);rect('#ede6b6a1',-.04,-6,.08,13);oval('#fff1bf',0,.45,.115);
      for(const s of [-1,1])line('#ede6b6a1',.07,s*15,-3.3,s*11,-3.3,s*11,4.2,s*15,4.2);
      break;
    case 'cafeteria':
      tile(['#d6af82','#c38b63','#c78d67','#e3bb8e'],.86,.86,0);
      for(let j=-3;j<=3;j++)for(let i=-4;i<=4;i++)at(i*3.44,j*3.44,.785,()=>{
        rect('#8c5141',-.37,-.37,.74,.74);rect('#e5c495',-.27,-.27,.54,.54);
        rect('#677f71',-.18,-.18,.36,.36);
      });
      for(const z of [-3.55,4.4]){rect('#634e42',-24,z,48,.23); for(let i=-17;i<17;i+=.1)rect('#bba38a',i,z,.055,.23)}
      break;
    case 'library':
      tile(['#b9afa1','#c9bdac','#cdc3b7'],2.25,1.5,0,.021);
      for(let i=-3;i<=3;i++)for(const s of [-1,1]){
        at(5*i,.4,s*.08,()=>{
          rect('#596573',s<0?-1.86:.035,-1.31,1.82,2.66);
          rect('#dbbc85',s<0?-1.77:.13,-1.22,1.64,2.47);
          for(let j=-4;j<=4;j++)rect('#69615a',s<0?-1.56:.34,j*.216,j===4?.69:1.24,.041);
        });
        line('#695440',.08,-20,s*3.26,20,s*3.26);
      }
      break;
    case 'plum':
      fill('#8c9870');
      for(let i=0;i<490;i++)oval(i%2?'#566b4144':'#eac59833',rand()*42-21,rand()*21-10,rand()*.61,.34,rand()*tau);
      for(let i=-13;i<=13;i++)for(let j=-3;j<=3;j++){
        const x=i*1.43+.63*(j&1),z=j*1.08+.64+sin(i*.65)*.57;
        oval('#635d53',x,z,.77,.596,.1);oval(j%2?'#b4a491':'#c2b6a0',x,z-.03,.738,.55,.1);
      }
      for(let i=0;i<50;i++)bloom(rand()*32-16,rand()*11-5,.13+rand()*.25,'#ffcbd1b8');
      flecks(['#ffe1df','#e598aa'],470,.105);break;
    case 'materials':
      fill('#547384');
      for(let j=-7;j<=7;j++)for(let i=-10;i<=10;i++){
        const x=i*2.46+(j&1)*1.23,z=j*2.13;
        for(let k=0;k<6;k++)at(x,z,k*tau/6,()=>{
          line('#b0d6d1',.057,-.71,-1.23,.71,-1.23);
          oval('#284758',.71,-1.23,.14);oval('#e5c591',.71,-1.23,.082);
        });
        if((i+j)%3===0)oval('#84b3bc59',x,z,.65);
      }
      break;
    case 'delta':
      tile(['#354959','#455567','#516572'],2.4,1.6,0);
      for(const s of [-1,1])for(let j=0;j<6;j++){
        const z=s*(j*.29+1.19);
        line(j===1?'#e7b471':'#65b3bf',.073,-20,z,-5+j*.36,z,-3+j*.36,z+s*1.7,4+j*.41,z+s*1.7,6+j*.41,z,20,z);
        ring('#f7c998',s*4.83,z,.13);
      }
      ring('#94d2d4',0,0,1.93,.11);line('#ebc696',.14,-.85,0,.85,0,0,0,0,-.78,0,.78);
      break;
    case 'ch2_stage01':
      stone();
      for(let j=0;j<8;j++)at(0,.35,j*tau/8,()=>{
        line('#8e6a54',.11,-.92,-2.22,.92,-2.22);
        line('#a4785b',.16,-.58,-1.96,.58,-1.96);
        line('#665846',.074,0,-2.31,0,-3.1);
      });
      for(const x of [-3.46,3.46])for(const s of [-.11,.11])rect('#66574b',x+s,-10,.066,22);
      break;
    case 'ch2_stage02':
      timber(true);
      for(const s of [-1,1])for(let j=-3;j<=3;j++){
        at(j*5,s*3.88,0,()=>{
          ring('#efdbab',0,-.52,.16);line('#efdbab',.085,0,-.36,0,.72,-.55,.24,0,.72,.55,.24);
          line('#efdbab',.076,-.36,-.15,.36,-.15);
        });
      }
      for(const x of [-6,6])rect('#493b39aa',x,-8,.19,16);break;
    case 'ch2_stage03':
      tile(['#a75942','#bd6c50','#bf7b62','#ae6749'],.87,.44);
      for(const z of [-3,3.92])for(let j=-18;j<=18;j++){
        rect(j%2?'#286677':'#307b82',j,z-.5,1,1);bloom(j+.5,z,.44,'#f6c287',6);
      }
      break;
    case 'ch2_stage04':
      fill('#5e784d');
      for(let i=0;i<270;i++)oval(i%2?'#3c562875':'#94a7506b',rand()*40-20,rand()*20-10,rand()*2,rand(),rand()*tau);
      for(let i=0;i<10;i++)at(0,.5,tau*i/10,()=>{
        g.beginPath();g.moveTo(0,0);g.bezierCurveTo(2,1,5,-2,12,1);g.strokeStyle='#705034';g.lineWidth=.42;g.stroke();g.strokeStyle='#ab7953';g.lineWidth=.24;g.stroke();
      });
      oval('#8a5736',0,.5,3.14);for(let j=13;j>0;j--)oval(j%2?'#be8b56':'#cc9e68',0,.5,j*.23,j*.205,.28);
      flecks(['#c1b646','#81952f'],280,.11);break;
    case 'ch2_stage05':
      tile(['#546980','#687986','#667b8b'],3.45,2.07,0,.09);
      for(let i=-6;i<=6;i++)for(let j=-3;j<=3;j++){
        const x=i*3.45,z=j*2.07;
        rect('#2c4151',x+.28,z+.28,1.67,.43);
        for(let k=0;k<11;k++)rect('#758b9c',x+.36+k*.142,z+.34,.053,.29);
        rect('#8ce7ed',x+2.25,z+.44,.81,.061);
      }
      for(const z of [-3.32,3.12])for(let j=-27;j<27;j++)at(j*.71,z,.56,()=>rect('#e6b64e',0,0,.32,.48));
      break;
    case 'ch2_stage06':
      fill('#35354f');
      for(let i=0;i<28;i++)at(0,.45,i*tau/28,()=>line('#575471',.13,0,-2,0,-21));
      for(let j=1;j<10;j++)ring(j%3?'#9089be':'#deb28c',0,.45,j*1.63,.11);
      oval('#537399',0,.45,1.53);ring('#b7edfa',0,.45,1.38,.15);radial(3.76,36,'#a4b9ec');
      break;
    case 'ch3_stage01':
      timber();
      for(let i=-3;i<=3;i++){
        at(i*5.5,0,0,()=>{
          for(const s of [-1,1])line('#edc560',.1,s*1.4,-3.6,s*2,-3.6,s*2,3.9,s*1.4,3.9);
          line('#f1deaa',.12,0,-1.32,0,1.32,-.98,1.32,1.01,1.32);
          line('#f1deaa',.1,.21,-1.08,1,.96,.21,.96,.21,-1.08);
          line('#f1deaa',.1,-.2,-.68,-.88,.96,-.2,.96,-.2,-.68);
        });
      }break;
    case 'ch3_stage02':
      tile(['#887c73','#a59985','#998879'],1.48,.39);
      for(const z of [-3.39,4.09]){
        rect('#50483d',-22,z-.52,44,1.04);rect('#518a86',-22,z-.38,44,.76);
        for(let i=-17;i<=17;i+=.31)rect('#abded995',i,z+rand()*.51-.25,rand()*.59,.035);
        for(let i=-3;i<=3;i++)rect('#baaa96',i*5,z-.59,.91,1.18);
      }
      flecks(['#ffd555','#f3b148'],520,.092);break;
    case 'ch3_stage03':
      fill('#b17c51');waves('#d5ad765e',.045);
      for(const s of [-1,1])for(let j=0;j<3;j++){
        const z=s*(3.16+j*.96)+.44;
        rect('#684731',-22,z-.38,44,.76);rect('#938875',-22,z-.29,44,.58);
        for(let i=-17;i<17;i+=.63)at(i,z,rand()*tau,()=>{
          for(let k=0;k<4;k++)at(0,0,k*1.57,()=>oval(k%2?'#66873a':'#8d9c46',0,.14,.13,.23));
          oval('#d83631',.17,.06,.12,.157);
        });
      }
      for(const s of [-1,1])for(let j=-36;j<=36;j++)at(j*.48,s*1.41+.47,s*.36,()=>rect('#714b304d',0,0,.11,.45));break;
    case 'ch3_stage04':
      timber(true);
      for(let j=-3;j<=3;j++){
        const x=j*5.52,z=.5+sin(j*3.55)*1.8;
        oval('#714936',x,z,1.88);oval('#d19d67',x,z,1.72);
        for(let i=0;i<11;i++)ring('#855337ab',x+.12,z+.03,i*.15+.067,.038);
        line('#694630',.06,x,z+.3,x+.8,z+.74,x+1.48,z+.81);
      }
      flecks(['#eec282','#73442a'],220,.118);break;
    case 'ch3_stage05':
      fill('#877c6b');flecks(['#473d38','#afa288','#6e6054'],3400,.134);
      tracks(.47);
      for(const s of [-1,1]){
        const z=s*3.76+.47;rect('#bca88e',-22,z-1.77,44,3.54);
        rect('#f5c057',-22,z-s*1.51,44,.12);
        for(let i=-20;i<=20;i++)rect('#89786a',i,z-1.77,.04,3.54);
      }break;
    case 'ch3_stage06':
      fill('#837455');waves('#b293676b',.066);
      for(let k=-4;k<=4;k++){
        at(k*5,.27,.04*sin(k),()=>{
          for(let i=0;i<17;i++)at(0,.68,(i-8)*.17,()=>{
            rect(i%3?'#a74d32':'#bd6644',-.166,-2.94,.31,.84);
            rect('#633e2f',-.166,-2.1,.31,.081);
          });
        });
      }
      for(let j=0;j<140;j++)bloom(rand()*34-17,rand()*12-5.4,.084+rand()*.106,'#fff6dd');
      break;
    case 'ch4_stage01':
      tile(['#bba480','#b6a389','#ccb38f'],1.32,1.32,0);
      tracks(-3.28);
      for(let i=-18;i<=18;i++)rect('#f6cc65',i,-1.55,.83,.23);
      ring('#6d4c38',0,1.68,2.42,.18);ring('#6d4c38',0,1.68,2.12,.037);
      at(0,1.68,0,()=>radial(1.72,12,'#694835'));
      line('#725038',.13,-1.05,.84,0,1.68,1.63,1.06);break;
    case 'ch4_stage02':
      fill('#474656');waves('#ac92a340',.027);
      for(const s of [-1,1]){
        const z=s*3.93+.44;
        rect('#b76c51',-24,z,48,.077);
        for(let i=-13;i<=13;i+=3){
          const grad=g.createRadialGradient(i,z,0,i,z,2.5);
          grad.addColorStop(0,s>0?'#e0b6555e':'#ee567173');grad.addColorStop(1,'#6f6db200');
          rect(grad,i-2.5,z-2.5,5,5);
        }
      }
      for(let i=-6;i<=6;i++)rect('#ecdba4ac',i*3,.46,1.3,.094);
      for(const s of [-1,1])for(let i=-5;i<6;i++)rect('#ddcfbfad',s*9,-4+i*.86,2.21,.43);break;
    case 'ch4_stage03':
      fill('#70a6a9');
      for(let j=-5;j<=5;j++)oval('#b49f77a1',j*4,cos(j)*3.5,3.9,1.22,-.2);
      waves('#e7ffff86',.032);
      for(let i=-55;i<55;i++){
        const z=.46+.61*sin(i*.067);
        rect('#513e35',i*.42,z-1.64,.42,3.28);rect(i%3?'#a98059':'#c19c70',i*.42,z-1.64,.386,3.28);
        for(const s of [-1,1])oval('#49443e',i*.42+.19,z+s*1.46,.055);
      }
      break;
    case 'ch4_stage04':
      fill('#779e4b');
      for(let j=0;j<7;j++){
        g.beginPath();
        for(let i=-21;i<=21;i++)g.lineTo(i,3.84*cos(i*.27)+.45+(j-3)*.55);
        g.lineWidth=.58;g.strokeStyle=['#b85077','#d7808e','#f2ac53','#edd977','#fff2bc','#b999ce','#96668f'][j];g.stroke();
      }
      flecks(['#fff1d9','#f4bd70','#ffd2d4'],980,.061);break;
    case 'ch4_stage05':
      tile(['#bdc6c1','#c2c6bd','#d9d6c7'],2.8,2.8,0);
      for(let n=-5;n<=5;n++){
        g.beginPath();for(let i=-90;i<90;i++)g.lineTo(i*.25,n*1.67+cos(i*.119+n*.75)*1.25);
        g.lineWidth=n%3?.082:.39;g.strokeStyle=n%3?'#618687':'#408990';g.stroke();
      }
      for(let i=-3;i<=3;i++){oval('#468890',i*5,0,1.54,.89,-.28);oval('#aecfc6',i*5,0,1.3,.67,-.28)}
      break;
    case 'ch4_stage06':
      tile(['#9c5342','#b1694a','#ae5f46'],.83,.51);
      rect('#882f2c',-22,-1.44,44,3.76);
      for(const s of [-1,1])for(const r of [1.54,1.71])rect('#e8aa51',-22,.44+s*r,44,.063);
      for(let j=-3;j<=3;j++){
        const x=j*5.4;
        ring('#deaa55',x,.45,1.35,.093);bloom(x,.45,1.21,'#dba45a',8);bloom(x,.45,.76,'#9c4532',8);
      }
      flecks(['#ffbd65','#fcd798','#ad241c'],480,.085);break;
    default:stone();
  }
}
const {sin,cos}=Math;
