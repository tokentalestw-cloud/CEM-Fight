import assert from "node:assert/strict";
import test from "node:test";
import {GameLoop} from "../deployment/duel/training/engine.mjs";
import {bladeContact,skybladeTiming} from "../deployment/duel/training/skyblades.mjs";

const input=(press,held={})=>({x:0,y:0,held,pressed:new Set(press?[press]:[])});
function run(face,{depth=0,guard=false,air=false,lock=false,avoid=null}={}) {
  const g=new GameLoop("xiang",{mode:"duel",lineup:["xiang","fu"]});
  const [caster,target]=g.players;
  Object.assign(caster,{x:480-face*160,y:370,face});
  Object.assign(target,{x:caster.x+face*230,y:caster.y+depth,face:-face});
  const events=[], blades=[];
  for(let i=0;i<175;i++){
    if(lock&&i===10){caster.face=-face;caster.x+=face*75;}
    // Isolated elevation fixture: keep target high to verify swept height culling.
    if(air){target.z=405;target.vz=0;}
    events.push(...g.step(input(i===0?"awaken":null),input(i===(avoid==="jump"?50:56)?avoid:null,{guard})));
    if(g.tick===skybladeTiming.summon+1||g.tick===skybladeTiming.release+1)blades.push(g.snapshot().projectiles);
  }
  return {g,caster,target,events,blades};
}

test("24 skyblades spawn high at locked cast origin and mirror independently of the caster",()=>{
  const right=run(1,{lock:true}),left=run(-1,{lock:true});
  const [r,l]=[right.blades[0],left.blades[0]];
  assert.equal(r.length,24);
  assert.equal(l.length,24);
  assert.equal(r.filter(p=>p.kind==="skyblade_final").length,3);
  assert.deepEqual(Object.fromEntries([23,47,71,95].map(delay=>[delay,r.filter(p=>p.delay===delay).length])),{23:7,47:7,71:7,95:3});
  for(let i=0;i<24;i++){
    assert.ok(r[i].z>=180&&r[i].delay>0);
    assert.ok(Math.abs(r[i].x-320)<30);
    assert.equal(r[i].x+l[i].x,960);
    assert.equal(r[i].vx,-l[i].vx);
    assert.equal(r[i].vz,l[i].vz);
    assert.equal(r[i].z,l[i].z);
    const angle=Math.atan2(-r[i].vz,Math.abs(r[i].vx))*180/Math.PI;
    assert.ok(angle>=30&&angle<=45);
  }
  assert.ok(right.blades[1][0].x>r[0].x&&right.blades[1][0].z<r[0].z);
});

test("skyblade waves hit at most once per group with depth, height and guard counterplay",()=>{
  const events=side=>side.events.filter(e=>e.move==="awaken"&&(e.kind==="hit"||e.kind==="block"));
  const hit=run(1),mirror=run(-1),blocked=run(1,{guard:true});
  assert.equal(hit.target.hp,mirror.target.hp);
  assert.ok(events(hit).length>=2&&events(hit).length<=4);
  assert.ok(events(hit).every(e=>e.amount<=23));
  assert.ok(events(blocked).some(e=>e.kind==="block"));
  assert.ok(blocked.target.hp>hit.target.hp);
  assert.equal(events(run(1,{depth:90})).length,0);
  assert.equal(events(run(1,{air:true})).length,0);
  for(const avoid of ["dash","jump"])assert.ok(events(run(1,{avoid})).length<events(hit).length,avoid);
  assert.equal(hit.g.projectiles.length,0);
  assert.ok(hit.caster.energy<100);
});

test("diagonal sweep avoids the false corner hit produced by a union AABB",()=>{
  const p={x:50,y:0,z:0,radius:2,depth:4};
  assert.equal(bladeContact(p,[0,0,50],[40,48,-3,3,40,48]),null);
  assert.ok(bladeContact(p,[0,0,50],[20,30,-3,3,20,30]));
});
