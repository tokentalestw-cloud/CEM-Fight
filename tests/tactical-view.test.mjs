import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera, Vector3} from '../deployment/duel/astra/build/three.module.min.js';
import {World} from '../deployment/duel/astra/world.mjs';
import {danger,landing,brushPixels} from '../deployment/duel/astra/resonance.mjs';
import {GameLoop,hitbox,bounds} from '../deployment/duel/training/engine.mjs';

const make=ratio=>({tactical:true,camera:new PerspectiveCamera(46,ratio,.1,105),cam:new Vector3(),focus:new Vector3()});
function render(w,players,slot,hz=60){
  World.prototype.track.call(w,players,players[slot],1/hz,w.camera.aspect,slot);
  w.camera.updateMatrixWorld();
}
const project=(w,f,y=0)=>new Vector3((f.x-480)/48,f.z/48+y,(f.y-370)/48).project(w.camera);
test('forward screen room, stable heading and readable opponents on both teams',()=>{
  for(const ratio of [4/3,16/9,844/390])for(const slot of [0,1]){
    const w=make(ratio),players=new GameLoop('xiang',{mode:'duel'}).players;
    const a=players[slot],b=players[1-slot],side=slot?-1:1;
    b.x=a.x+side*264;
    render(w,players,slot);
    const feet=project(w,a),head=project(w,a,1.84);
    assert.ok(feet.y<-.27&&feet.y>-.56&&head.y-feet.y>.19);
    assert.ok(project(w,b,1.84).y<.56&&project(w,b).y>0);
    const heading=w.camera.getWorldDirection(new Vector3());
    assert.ok(heading.y<-.68&&side*heading.x>.55);
    a.face*=-1;w.cine=.88;b.x=a.x-side*205;
    for(let i=0;i<45;i++)render(w,players,slot);
    assert.ok(w.camera.getWorldDirection(new Vector3()).distanceTo(heading)<1e-6);
    assert.ok(project(w,b).y>-.66&&project(w,a).y>-.1);
  }
});
test('all corners and airborne local character stay clear on narrow and wide screens',()=>{
  for(const ratio of [4/3,16/9,932/430])for(const slot of [0,1,2,3]){
    const w=make(ratio);
    const players=[bounds.minX,bounds.maxX].flatMap(x=>[bounds.minY,bounds.maxY].map(y=>({x,y,z:116,hp:1})));
    render(w,players,slot);
    for(const h of [0,2.3]){
      const p=project(w,players[slot],h);
      assert.ok(Math.abs(p.x)<.8&&Math.abs(p.y)<.79&&p.z<1);
    }
  }
});
test('opening the camera when surrounded is frame-rate independent and restores proximity slowly',()=>{
  const results=[];
  for(const hz of [30,60,120]){
    const w=make(2),group=new GameLoop('xiang',{mode:'free',lineup:['xiang','fu','qi','yun']}).players;
    for(const f of group)f.x=480;
    render(w,group,0,hz);const near=w.range;
    group[1].x=125;group[2].x=835;
    for(let i=0;i<hz/2;i++)render(w,group,0,hz);
    const wide=w.range;
    assert.ok(wide>near+3);
    group[1].hp=group[2].hp=0;
    render(w,group,0,hz);assert.ok(w.range>wide-.5);
    results.push(wide);
  }
  for(const r of results)assert.ok(Math.abs(results[0]-r)<1e-7);
});
function recorder(){
  const points=[];
  return {points,ink:{n:0,max:100,vertex:(i,x,y,z)=>points.push([x,z])},pool(){}};
}
test('hostile lane uses the same full depth and mirrored reach as the real hitbox, disappearing at contact',()=>{
  for(const face of [-1,1]){
    const g=new GameLoop('xiang',{mode:'solo',chapter:4,stageIndex:0});
    const f=g.players[1];
    for(let i=0;i<400&&!f.move;i++)g.step();
    assert.ok(f.move);
    f.face=face;f.age=f.move.start;
    const b=hitbox(f),art=recorder();
    danger(art,f,f.age,0,0);
    assert.equal(art.ink.n,0);
    danger(art,f,f.age-1,0,0);
    const floor=art.points.slice(0,4);
    for(const axis of [0,1]){
      const v=floor.map(q=>q[axis]*48+(axis?f.y:f.x));
      assert.deepEqual([Math.min(...v),Math.max(...v)],b.slice(axis*2,axis*2+2));
    }
  }
});
test('a delayed sword has no landing cue until release, then its mark stays at the ballistic destination',()=>{
  const p={vx:530,vz:-455,delay:3,kind:'skyblade'},art=recorder();
  landing(art,p,0,4,2,0xffffff);
  assert.equal(art.ink.n,0);p.delay=0;
  for(let i=0;i<=24;i+=4){
    const t=i/60;
    landing(art,p,p.vx*t/48,4+p.vz*t/48,2,0xffffff);
    const points=art.points.slice(-4);
    assert.ok(Math.abs((points[0][0]+points[2][0])*.5-530*4/455)<1e-6);
    assert.equal((points[0][1]+points[2][1])*.5,2);
  }
});
test('nine channel motifs have distinct alpha and a clear centre',()=>{
  const rgba=brushPixels(),sums=new Set();
  for(let n=4;n<13;n++){
    const origin=(n>>2)*128*512+(n%4)*128;
    let sum=0;
    for(let y=0;y<128;y++)for(let x=0;x<128;x++)sum+=rgba[(origin+y*512+x)*4+3];
    assert.equal(rgba[(origin+64*512+64)*4+3],0);
    sums.add(sum);
  }
  assert.equal(sums.size,9);
});
