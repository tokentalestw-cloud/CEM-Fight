import {test} from "node:test";
import assert from "node:assert/strict";
import {cleanArtPixels,sceneColor} from "../deployment/duel/training/scene-art.mjs";
import {enemyPose} from "../deployment/duel/training/animator.mjs";
import {harmonyStages} from "../deployment/duel/training/visual-harmony.mjs";
import {CHAR_VFX_THEMES} from "../deployment/duel/training/vfx.mjs";
test("remove white matte from colored silhouette without removing interior white",()=>{
 const w=13,h=13,data=new Uint8ClampedArray(w*h*4);
 const put=(x,y,c)=>data.set(c,(y*w+x)*4),get=(x,y)=>[...data.slice((y*w+x)*4,(y*w+x)*4+4)];
 for(let y=3;y<10;y++)for(let x=3;x<10;x++)put(x,y,[42,111,59,255]);
 put(2,6,[244,246,239,180]);put(6,6,[250,250,250,255]);
 assert.ok(cleanArtPixels(data,w,h,{plant:true})>=1);
 const edge=get(2,6);assert.ok(edge[1]>edge[0]+35&&edge[1]>edge[2]+25);
 assert.ok(edge[3]<180&&edge[3]>0);assert.deepEqual(get(6,6),[250,250,250,255]);
 assert.deepEqual(get(0,0),[0,0,0,0]);
 const white=new Uint8ClampedArray([255,255,255,255]);assert.equal(cleanArtPixels(white,1,1,{plant:true}),0);
 assert.deepEqual([...white],[255,255,255,255]);
});
test("all nine character palettes adapt to all twelve stage materials",()=>{
 const ids=["fu","sheng","xiang","qi","xuan","chi","min","wei","yun"];
 assert.equal(Object.keys(harmonyStages).length,12);
 for(const id of ids){
  const c=CHAR_VFX_THEMES[id].main;
  const colors=Object.values(harmonyStages).map(m=>sceneColor(c,m,.65));
  assert.ok(new Set(colors).size>1,id);
  assert.ok(colors.every(c=>/^#[0-9a-f]{6}$/.test(c)));
  assert.equal(sceneColor(c,null),c);
 }
});
test("enemy posture responds to motion but does not alter authored strike art",()=>{
 const f={slot:1,age:5,move:{start:10,activeEnd:20,end:35}};
 assert.ok(enemyPose(f,"Attack1",0).lean<0);
 assert.ok(enemyPose({...f,age:12},"Attack1",0).lean>0);
 assert.ok(enemyPose({...f,age:34},"Attack1",0).lean<1);
 assert.deepEqual(enemyPose(f,"Attack1",0,true),{width:1,height:1,lean:0});
 assert.deepEqual(enemyPose(f,"Knockdown",0),{width:1,height:1,lean:0});
 assert.ok(enemyPose({walkPhase:1},"RunLoop",0).lean>0);
});

test("R05 diffuse neutral matte is suppressed without eating colored or opaque artwork",()=>{
 const data=new Uint8ClampedArray([200,203,198,100,184,188,181,210,70,132,45,120,222,222,222,255]);
 cleanArtPixels(data,4,1,{plant:true});
 assert.ok(data[3]<15);
 assert.ok(data[7]<145);
 assert.equal(data[11],120);
 assert.equal(data[15],255);
});
