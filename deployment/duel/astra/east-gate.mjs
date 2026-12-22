import {gateZ,islandScale} from './grounds.mjs';
import * as T from './build/three.module.min.js';
import {citySurface,randomStream} from './materials.mjs';
const {sin,cos,PI}=Math;
const tau=PI*2,stone=0xcfc4a7,iron=0x26343b,red=0x852f1a,teal=0x164445;

// Indexed, static surfaces. The four roof slopes share their hip coordinates.
class Surface {
  xyz=[]; indices=[]; uv=[]; colors=[];
  grid(cols,rows,point){
    const base=this.xyz.length/3;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const [x,y,z,c,u=0,v=0,ao=1]=point(i/cols,j/rows,i,j);
      this.xyz.push(x,y,z);
      this.uv.push(u,v);
      const tint=new T.Color(c).multiplyScalar(ao);
      this.colors.push(tint.r,tint.g,tint.b);
      if(i&&j){
        const k=base+j*(cols+1)+i;
        this.indices.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
      }
    }
  }
  mesh(group,mat){
    const g=new T.BufferGeometry();
    for(const [key,data,n] of [['position',this.xyz,3],['color',this.colors,3],['uv',this.uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(data,n));
    g.setIndex(this.indices);g.computeVertexNormals();
    const m=new T.Mesh(g,mat);
    m.receiveShadow=true;m.castShadow=true;
    group.add(m);
  }
}

function roof(g,w,d,top,base,rise,rows){
  const clay=[0xb74f23,0xc15a2b,0xc96532,0xb44b24,0x913517,0xc95b23];
  const rand=randomStream(rows*67);
  const ridge=w-top;
  // hipped gable, concave drainage and the four upturned swallow tails
  function corner(x,z){
    return (Math.abs(x)/w)**7*(Math.abs(z)/d)**3;
  }
  for(const side of [-1,1])for(const end of [false,true]){
    const length=end?d:w;
    const count=Math.round(2*length/.262);
    const tiles=Array.from({length:count+1},()=>clay[Math.floor(rand()*clay.length)]);
    const at=(u,v)=>{
      const x=end?side*(w-ridge*v):(2*u-1)*(w-ridge*v);
      const z=end?(2*u-1)*d*(1-v):side*d*(1-v);
      const y=base+rise*(.3*v+.7*v*v)+.79*corner(x,z);
      return [x,y,z];
    };
    g.grid(count*5,rows*2,(u,v,i,j)=>{
      const [x,y,z]=at(u,v);
      const rib=[1,.52,0,0,.52][i%5];
      return [x,y+.024*(j%2)+.085*rib*(end?1-v:1),z,tiles[Math.floor(i/5)],0,0,(.62+.34*rib+.14*(j%2))*(j===0?.68:1)*(base<7?1-.78*v:1-.19*v)];
    });
    // Dark fascia, ceramic end caps and a continuous gold drip edge.
    g.grid(count*4,3,(u,v,i,j)=>{
      const [x,y,z]=at(u,0);
      return [x,y-.19+v*.22+.046*cos(u*count*tau),z,[iron,red,0xde9447,0xef9c4c][j]];
    });
    g.grid(10,6,(u,v)=>{
      const [x,y,z]=at(u,v);
      return [x,y-.18,z,0x381811];
    });
    if(!end){
      // Raised ridges on the hips, ending in curved finials.
      for(const sign of [-1,1]){
        g.grid(7,25,(u,v)=>{
          const k=v*1.09-.09;
          const x=sign*(w-ridge*k),z=side*d*(1-k);
          const y=base+rise*(.3*k+.7*k*k)+.79*corner(x,z)+.084;
          const r=.104*Math.min(1,v*10+.1);
          return [x+cos(u*tau)*r,y+sin(u*tau)*r,z-sign*side*cos(u*tau)*r,iron];
        });
      }
    }
  }
  g.grid(8,64,(u,v)=>{
    const x=(v*2-1),r=.127*Math.min(1,11*(1-Math.abs(x))+.08);
    return [x*(top+.57),base+rise+.12+.48*x**14+r*sin(u*tau),r*cos(u*tau),iron];
  });
}

function fort(group){
  const wall=new Surface(),detail=new Surface();
  const half=6.65,depth=3.8,r=1.55,h=1.04,height=4.2;
  for(const side of [-1,1]){
    // Extrude an actual opening through both faces; tint recessed stones.
    for(const sign of [-1,1]){
      wall.grid(8,10,(u,v)=>{
        const x=sign*(r+(half-r)*(sign===side?u:1-u)),y=v*height;
        return [x,y,side*depth,0xffffff,x/5,y/5,.62+.38*sin(v*PI)**.45];
      });
      wall.grid(8,10,(u,v)=>{
        const z=side*(sign===side?1-u:u)*depth;
        return [half*sign,v*height,z,0xede7dd,z/5,v*height/5,.59+.41*sin(v*PI)**.5];
      });
    }
    wall.grid(36,5,(u,v)=>{
      const x=-side*r*cos(PI*u),y=h+r*sin(PI*u);
      return [x,y+(height-y)*v,side*depth,0xffffff,x/5,(y+(height-y)*v)/5,.62+.38*sin((y+(height-y)*v)/height*PI)**.45];
    });
    for(let i=0;i<21;i++)detail.grid(1,1,(u,v)=>{
      const a=PI*(i+.03+u*.94)/21;
      const radius=r+.295*v;
      return [radius*cos(a),h+radius*sin(a),side*(depth+.014),i%2?0xa3967b:0xb6a688];
    });
    wall.grid(1,16,(u,v)=>[side*r,h*u,(v*2-1)*depth,0xc2b6a0,v*depth/3,u*h/5,.13+.5*(2*v-1)**4]);
  }
  wall.grid(28,16,(u,v)=>[r*cos(u*PI),h+r*sin(u*PI),(v*2-1)*depth,0xc4b896,v*depth/3,u,.08+.46*(2*v-1)**4]);
  wall.mesh(group,citySurface(true));
  roof(detail,7.7,4.88,4.86,6.84,1.36,10);
  roof(detail,5.64,3.28,4.15,8.79,1.92,14);
  detail.mesh(group,new T.MeshPhongMaterial({side:T.DoubleSide,vertexColors:true,shininess:16,specular:0x35211c}));
}

function band(g,r,width,y,color){
  g.grid(144,1,(u,v)=>{
    const k=r+v*width;
    return [cos(tau*u)*k,y,sin(tau*u)*k,color];
  });
}
export function gateModel(scene){
  const group=new T.Group();group.position.z=gateZ;
  fort(group);
  const plaza=new Surface();
  plaza.grid(144,18,(u,v)=>{
    const x=cos(tau*u)*16.1*v,z=sin(tau*u)*16.1*v;
    const edge=Math.hypot(Math.max(0,Math.abs(x)-6.6),Math.max(0,Math.abs(z)-3.8));
    return [x,0,z,0xffffff,x/7.5,z/7.5,1-.57*Math.exp(-edge*1.65)];
  });
  const island=new T.Group();island.scale.set(islandScale,1,islandScale);group.add(island);
  plaza.mesh(island,citySurface(false));
  const road=new Surface();
  band(road,16,7.7,-.12,0x38474b);
  band(road,15.98,.18,.006,0xb9a991);
  band(road,16.14,.089,.009,0xaf2722);
  band(road,16.35,.072,-.105,0xffefba);
  band(road,23.2,2.5,.005,0xbebebb);
  band(road,23.1,.08,-.105,0xe1d4ae);
  band(road,25,56,-.08,0x8d9b80);
  road.grid(144,1,(u,v)=>[16.19*cos(tau*u),-.17*v,16.19*sin(tau*u),stone]);
  for(let j=0;j<46;j++)road.grid(3,1,(u,v)=>{
    const a=(j+.54*u)*tau/46;
    return [(19.8+.11*v)*cos(a),-.105,(19.8+.11*v)*sin(a),0xe4e0c9];
  });
  road.mesh(island,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  scene.add(group);
  return group;
}

export function gateDetail(b){
  const p=b.part.bind(b),box=p.bind(null,'box'),rod=p.bind(null,'rod');
  b.push(0,0,gateZ);
  box(stone,0,4.18,0,13.59,.28,7.89);
  box(0x776657,0,4.34,0,13.27,.11,7.62);
  box(red,0,5.33,0,8.9,2.03,3.71);
  box(teal,0,8.07,0,9.96,1.43,4.86);
  for(const s of [-1,1]){
    box(0xf4e6c1,0,8.39,s*2.48,9.97,.114,.13);
    box(0xd18639,0,8.04,s*2.48,9.97,.053,.11);
    for(let j=-24;j<=24;j++)box(j%2?0xf2d593:0x428a86,j*.202,8.197,s*2.49,.138,.138,.087,0,0,.785);
  }
  for(let i=0;i<4;i++){
    b.push(0,0,0,0,i*PI/2);
    const w=i%2?3.56:6.42, d=i%2?6.39:3.59,n=i%2?4:7;
    for(let j=0;j<=n;j++){
      const x=(j*2/n-1)*w;
      box(stone,x,4.61,d,.21,.53,.23);
      if(j<n){
        const mid=x+w/n;
        box(0x8b3822,mid,4.58,d,w*2/n-.18,.34,.16);
        for(let k=0;k<3;k++)box(0x522116,mid,4.47+k*.105,d+.087,w*2/n-.19,.02,.02);
        box(stone,mid,4.79,d,2*w/n,.093,.21);
      }
      rod(red,x*.955,5.54,d*.91,.246,2.28,.246);
      rod(0x656559,x*.955,4.63,d*.91,.29,.49,.29);
      for(let k=0;k<3;k++)box(k%2?0x2f7770:teal,x*.955,6.24+k*.155,d*.96,.4+k*.16,.115,.39+k*.13);
    }
    for(const [y,l,z] of [[6.67,w*2+.53,d],[8.65,w*1.55,d*.69]]){
      box(teal,0,y,z,l,.24,.25);
      box(0xd3a25f,0,y+.08,z+.135,l,.042,.045);
      for(let j=1;j<35;j++)box(j%2?0xffd687:0x7aa78e,(j/35-.5)*l,y-.036,z+.134,.079,.08,.026,0,0,.78);
    }
    b.pop();
  }
  for(const s of [-1,1]){
    for(let j=0;j<6;j++){
      const x=s*(2.05+j*.91);
      box(0x898377,x,.22,4.63,.29,.44,.29);
      box(0xbbb299,x,.437,4.63,.299,.032,.299);
      if(j<5)for(let k=0;k<2;k++)box(iron,x+s*(.299+k*.31),.243,4.63,.37,.035,.035,0,0,s*(k?1:-1)*.227);
    }
    for(let j=0;j<2;j++)box(0x817b69,s*(7.3+.31*j),.004,0,.094,.01,9);
    for(let j=0;j<4;j++)box(0xa3967b,s*1.72,.14+.28*j,3.81,.3,.26,.12);
    for(let j=0;j<3;j++){
      const x=s*(9+j*.8);
      box(0x797663,x,.21,-.87,1.7,.44,3.1);
      for(let k=0;k<7;k++)p('ball',k%2?0x95a236:0x718a39,x+.33*sin(k),.64,-2+k*.37,.88,.68,.78);
    }
  }
  for(let i=0;i<36;i++){
    const a=(i-17.5)*.068;
    b.push(13.29*sin(a),0,-13.29*cos(a),0,-a);
    box(0x566f29,0,.085,0,1,.17,2.31);
    box(0x898576,0,.11,1.16,.93,.24,.17);
    box(0x898576,0,.11,-1.16,.93,.24,.17);
    b.pop();
  }
  for(let i=0;i<30;i++){
    const a=tau*i/30,r=47+(i%3),h=9+(i*19%8);
    b.push(sin(a)*r,0,cos(a)*r,0,a);
    box([0xddcbb1,0xc8c3b6,0x9a9e96,0xf1d8b4][i%4],0,h/2,0,5.33,h,5);
    box(0xeedcbc,0,h,0,5.6,.26,5.22);
    box(0xb6bbaf,0,h+.48,0,3.45,1.2,2.44);
    for(let j=1;j<h/1.65;j++){
      box(0x567480,0,j*1.65,-2.52,4.61,.89,.135);
      for(let k=-1;k<=1;k++)box(stone,k*1.25,j*1.65,-2.62,.106,.94,.11);
    }
    b.pop();
  }
  b.pop();
}

export function traffic(b,time){
  for(let i=0;i<12;i++){
    const a=i*.524+time*.103+(i%2)*.18,r=(i%2?18.06:21.46)*islandScale;
    b.push(r*sin(a),-.11,r*cos(a)+gateZ,0,PI/2+a,0,.82);
    const p=b.part.bind(b),color=[0xf2a91b,0xdcdedb,0x843d21,0x234047][i%4];
    p('shade',0x161219,0,.013,0,1.73,2.96,1,-PI/2);
    p('trim',color,0,.51,0,1.62,.64,3.22);
    p('box',iron,0,.28,1.61,.75,.177,.058);
    p('box',0xe0d8c6,0,.45,-1.632,.45,.206,.048);
    p('box',0x223340,0,.97,-.11,1.51,.54,1.98);
    p('box',color,0,1.26,-.11,1.53,.09,1.73);
    for(const s of [-1,1]){
      p('light',0xb41609,s*.51,.62,-1.599,.41,.129,.034);
      p('light',0xffe4a3,s*.55,.62,1.62,.39,.15,.05);
      p('box',color,s*.764,.96,0,.07,.61,.083);
      for(const k of [-1,1])p('rod',0x15212a,s*.77,.32,k*1.01,.65,.23,.65,0,0,PI/2);
    }
    b.pop();
  }
}
