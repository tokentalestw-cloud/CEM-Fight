import test from "node:test";
import assert from "node:assert/strict";
import {bounds,frameAt,packPages,readRig,sampleRig} from "../deployment/duel/animation-studio/format.mjs";
import {productionManifest} from "../deployment/duel/training/production-manifest.mjs";
import {choosePose,swingSockets} from "../deployment/duel/training/clips.mjs";
import {AnimationController} from "../deployment/duel/training/animator.mjs";

test("transparent bounds omit padding and empty cells",()=>{
  const pixels=new Uint8Array(4*4*4);
  assert.equal(bounds(pixels,4,4),null);
  pixels[(1*4+2)*4+3]=255;
  assert.deepEqual(bounds(pixels,4,4),{x:2,y:1,w:1,h:1,partial:0});
});

test("atlas packing splits across pages and preserves order",()=>{
  const pages=packPages([{width:12,height:14},{width:16,height:15}],20);
  assert.equal(pages.length,2);
  assert.deepEqual(pages[1].rects,[{x:2,y:2,w:16,h:15}]);
  assert.equal(frameAt([{duration:2},{duration:4}],2),1);
});

test("production frames render through the same mirrored foot anchor, timed by the move",()=>{
  const original=productionManifest.xiang;
  const cell={x:2,y:2,w:50,h:100,worldH:166,pivot:[.4,.98],weaponTip:[.8,.5],image:"production/test.webp"};
  productionManifest.xiang={Attack1:{frames:[
    {...cell,frame:"ready",phase:"startup",duration:4},
    {...cell,frame:"release",phase:"active",duration:1},
    {...cell,frame:"follow",phase:"active",duration:2},
    {...cell,frame:"finish",phase:"recovery",duration:2}
  ]}};
  try{
    const fighter={id:"xiang",state:"Attack1",face:-1,x:400,y:320,z:0,age:8,
      move:{start:4,activeEnd:10,end:14,box:[0,20,20,0,100]}};
    assert.equal(choosePose(fighter).pose,"follow");
    assert.equal(choosePose({...fighter,age:3}).pose,"ready");
    assert.equal(choosePose({...fighter,age:12}).pose,"finish");
    assert.ok(swingSockets(fighter).to.x<400);
    const controller=new AnimationController("xiang");
    const quads=[];
    controller.emitCharacterQuads({f:fighter,x:400,y:320,z:0,scale:1,matrix:{e:0,f:0},
      dtSeconds:1/60,tick:8,flash:0,opacity:1,outCommands:quads});
    assert.equal(quads[0].image.src,"/duel/art/production/test.webp");
    assert.ok(quads[0].quad[0]>quads[0].quad[2]);
    assert.ok(controller.weaponWorldAnchor(fighter,400,320,0).x<400);
  }finally{
    if(original)productionManifest.xiang=original;else delete productionManifest.xiang;
  }
});


test("CEM skeleton overlay interpolates reference points and rejects invalid parents",()=>{
  const rig=readRig({bones:[{name:"hand",x:0,y:5}],keyframes:[{tick:10,positions:{hand:[20,15]}}]});
  assert.deepEqual(sampleRig(rig,5).get("hand"),[10,10]);
  assert.throws(()=>readRig({bones:[{name:"hand",parent:"unlisted",x:0,y:5}]}),/父節點/);
});

test("R03 Attack1 plays all ten authored slots inside the existing combat windows",async()=>{
  const {readFileSync}=await import("node:fs");
  const {profiles}=await import("../deployment/duel/training/moves.mjs");
  const spec=JSON.parse(readFileSync(new URL("../art-production/R03/attack1/spec.json",import.meta.url),"utf8"));
  const phases=["startup","startup","startup","startup","active","active","recovery","recovery","recovery","recovery"];
  assert.deepEqual(spec.frames.map(frame=>frame.phase),phases);
  const original=productionManifest.xiang;
  productionManifest.xiang={Attack1:{frames:spec.frames.map(frame=>({...frame,frame:frame.file}))}};
  try{
    const move=profiles.xiang.moves.Attack1;
    const visited=new Set();
    for(let age=0;age<move.end;age++){
      const pose=choosePose({id:"xiang",state:"Attack1",move,age});
      assert.equal(phases[pose.frameIndex],age<move.start?"startup":age<move.activeEnd?"active":"recovery");
      visited.add(pose.frameIndex);
    }
    assert.deepEqual([...visited],[0,1,2,3,4,5,6,7,8,9]);
  }finally{
    if(original)productionManifest.xiang=original;else delete productionManifest.xiang;
  }
});
