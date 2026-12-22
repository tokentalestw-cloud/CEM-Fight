import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameLoop,bounds} from '../deployment/duel/training/engine.mjs';
import {World} from '../deployment/duel/astra/world.mjs';
import {kick,strength,poseAge} from '../deployment/duel/astra/impact.mjs';
import {combatIndices} from '../deployment/duel/astra/lod.mjs';
import {arrangeBars,placeDamage} from '../deployment/duel/astra/visibility.mjs';
import {campus} from '../deployment/duel/astra/campus.mjs';
import {locations} from '../deployment/duel/astra/locations.mjs';
import {yard} from '../deployment/duel/astra/grounds.mjs';
import {Batch} from '../deployment/duel/astra/batch.mjs';
import {Scene,Color,Matrix4,Vector3,PerspectiveCamera,Uint16BufferAttribute} from '../deployment/duel/astra/build/three.module.min.js';

test('all 24 courtyards more than double movement area and keep low obstacles outside foot clearance',()=>{
  assert.ok((bounds.maxX-bounds.minX)*(bounds.maxY-bounds.minY)>2*1248*312);
  const stage=new Batch(new Scene()),scene={background:new Color(),fog:{color:new Color()}};
  const sign={position:{set(){}},material:{map:{image:{getContext:()=>({fillText(){},fillRect(){},strokeRect(){}})}}}};
  for(const id in locations){
    campus(stage,scene,id,sign);
    for(const [key,m] of Object.entries(stage.items)){
      m.geometry.computeBoundingBox();
      const matrix=new Matrix4();
      for(let i=0;i<m.count;i++){
        m.getMatrixAt(i,matrix);
        const {min,max}=m.geometry.boundingBox.clone().applyMatrix4(matrix);
        if(max.y<=.1||min.y>=2.4)continue;
        assert.ok(min.x>=yard.right+.28||max.x<=yard.left-.28||min.z>=yard.near+.28||max.z<=yard.far-.28,id+' '+key);
      }
    }
  }
});

test('held movement into an edge stops stepping, and moving along it resumes the gait',()=>{
  const game=new GameLoop('xiang'),f=game.players[0];
  f.x=bounds.minX;
  for(let i=0;i<15;i++)game.step({x:-1,y:0,held:{run:true}});
  assert.equal(f.walkPhase,0);
  game.step({x:-1,y:1,held:{run:true}});
  assert.ok(f.walkPhase>0);
});

test('crowded numbers clear the HUD, each other and their own heads even at scene corners',()=>{
  for(const x of [20,480,940])for(const top of [76,142,278]){
    const rows=Array.from({length:8},(_,slot)=>({f:{slot},x,top,bottom:top+72,width:18,depth:slot*.01}));
    arrangeBars(rows,rows.length,rows[0],390,71);
    const visible=rows.slice(1).filter(r=>!r.hidden);
    assert.ok(visible.length>=3);
    for(const r of visible){
      assert.ok(r.barX>=30&&r.barX<=930&&r.barY>=71);
      assert.ok(Math.abs(r.barX-x)>=45||r.barY+15<=top);
      for(const o of visible)if(o!==r)assert.ok(Math.abs(r.barX-o.barX)>=60||Math.abs(r.barY-o.barY)>=20);
    }
  }
});

test('the first contact frame is not interpolated into windup or across a freeze',()=>{
  const f={move:{start:5},age:5,state:'Attack1'};
  assert.equal(poseAge(f,{...f,age:4},.25),5);
  assert.equal(poseAge({...f,age:7},f,.25),5.5);
  assert.equal(poseAge({...f,age:7,freeze:1},f,.25),7);
  assert.equal(poseAge({...f,state:'HitLight',age:6},f,.25),6);
});

test('real attack yields graded camera-space displacement, decay, no tracking drift and reduced-motion suppression',()=>{
  const game=new GameLoop('xiang'),[a,b]=game.players;
  b.x=a.x+75;
  const start=b.hp;
  let event;
  for(let n=0;n<15&&!event;n++)event=game.step({x:0,y:0,held:{attack:true}}).find(e=>e.kind==='hit');
  assert.ok(event&&b.hp<start&&b.freeze>0);
  assert.ok(strength(event,0)>strength({...event,kind:'block'},0));
  assert.ok(strength({...event,tier:'heavy'},0)>strength(event,0));
  assert.ok(strength({...event,move:'awaken'},0)>strength({...event,tier:'skill'},0));
  for(const reduced of [true,false]){
    const w={camera:new PerspectiveCamera(46,2,.1,105),cam:new Vector3(),focus:new Vector3(),shake:0,cine:0,reduced};
    function project(){
      World.prototype.track.call(w,game.players,a,1/60,2);
      w.camera.updateMatrixWorld();
      return new Vector3((b.x-480)/48,1,(b.y-370)/48).project(w.camera);
    }
    const p=project();kick(w,event,event.face);
    const delta=p.distanceTo(project());
    assert.ok(reduced?delta===0:delta>.005);
    for(let n=0;n<22;n++)project();
    assert.ok(p.distanceTo(project())<1e-6);
  }
});

test('all compact models validate against their original GLBs and truncated data cannot partially install',()=>{
  for(const id of ['xiang','fu','qi','sheng','chi','min','xuan','wei','yun']){
    const file=ext=>readFileSync(new URL('../assets/researchers/'+id+ext,import.meta.url));
    const glb=file('.glb'),doc=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)));
    const meshes=doc.meshes[0].primitives.map(p=>({
      index:new Uint16BufferAttribute(doc.accessors[p.indices].count,1),
      attributes:{position:doc.accessors[p.attributes.POSITION]},
      setIndex(v){this.index=v}
    }));
    const data=Uint8Array.from(file('.lod.bin')).buffer;
    const count=()=>meshes.reduce((sum,m)=>sum+m.index.count,0),total=count();
    assert.equal(combatIndices(data.slice(0,-1),meshes),false);
    assert.equal(count(),total);
    assert.ok(combatIndices(data,meshes));
    assert.ok(count()<.56*total);
  }
});

test('multi-hit numbers keep clear of the health gauges, fighters and each other',()=>{
  const rows=Array.from({length:4},(_,slot)=>({f:{slot},x:480,top:205,bottom:280,width:18,depth:slot*.01}));
  arrangeBars(rows,4,rows[0],390,71);
  const hits=Array.from({length:6},()=>({}));
  for(let i=hits.length-1;i>=0;i--)placeDamage(hits,i,480,185,rows,4,rows[0],71,390);
  assert.ok(hits.every(h=>h.visible));
  for(const h of hits){
    for(const r of rows.slice(1))assert.ok(Math.abs(h.cx-r.barX)>=62||Math.abs(h.cy-r.barY)>=26);
    for(const o of hits)if(o!==h)assert.ok(Math.abs(h.cx-o.cx)>=64||Math.abs(h.cy-o.cy)>=32);
  }
});
