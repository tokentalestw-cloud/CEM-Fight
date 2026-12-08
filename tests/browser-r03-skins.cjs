const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://127.0.0.1:3000";
const ids=["original","campus","adventure"];

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--enable-precise-memory-info"]});
 try{
  const page=await browser.newPage({viewport:{width:980,height:600},hasTouch:true,deviceScaleFactor:1});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  const requests=[];page.on("request",r=>{if(r.url().includes("/r03-skins/"))requests.push(r.url().split("/").at(-1));});
  await page.goto(base+"/duel/ui/rig-review/index.html");
  await page.waitForFunction(()=>document.querySelector("#skin-status").textContent.includes("藍黑"));
  assert.deepEqual(requests,[]);
  const all=await page.locator("#action option").evaluateAll(o=>o.map(el=>el.value));
  assert.equal(all.length,33);
  const frames=[];
  for(const id of ids){
   await page.selectOption("#skin",id);
   const label=await page.locator("#skin option:checked").textContent();
   await page.waitForFunction(label=>document.querySelector("#skin-status").textContent.includes(label),label);
   for(const action of all){
    await page.selectOption("#action",action);
    await page.click("#next");
    assert.equal(await page.locator("#status").getAttribute("data-pose"),"1");
   }
   await page.selectOption("#action","Attack1");
   frames.push(await page.locator("#hybrid").evaluate(c=>c.toDataURL()));
  }
  assert.equal(new Set(frames).size,3);
  assert.ok(requests.includes("r03-campus.png")&&requests.includes("r03-adventure.png"));
  assert.ok(!requests.includes("r03-iron.png"));
  await page.selectOption("#weapon","iron");
  await page.selectOption("#accessory","pin");
  await page.waitForFunction(()=>document.querySelector("#skin-status").textContent.includes("鐵製")&&document.querySelector("#skin-status").textContent.includes("徽章"));
  await page.selectOption("#speed",".25");
  await page.click("#play");
  await page.waitForFunction(()=>Number(document.querySelector("#status").dataset.pose)>=2);
  await page.goto(base+"/training/?r03rig=1&renderer=canvas2d");
  await page.waitForFunction(()=>window.__cemEngine3?.camera.reviewSkinStats);
  await page.waitForFunction(()=>window.__cemEngine3.camera.reviewSkinStats()?.ids?.join(",")==="adventure,iron,pin");
  await page.getByText("訓練設定",{exact:true}).click();
  assert.equal(await page.locator("#rig-enable").isChecked(),false);
  await page.check("#rig-enable");
  await page.evaluate(async()=>{
   const {GameLoop}=await import("/duel/ui/training/engine.mjs");
   const step=GameLoop.prototype.step;
   window.skinHits=[];
   GameLoop.prototype.step=function(...args){
    const result=step.apply(this,args);
    for(const event of result)if(["hit","block"].includes(event.kind)&&event.sourceSlot===0){
      window.skinHits.push([event.kind,event.amount,this.players[0].age]);
    }
    return result;
   };
  });
  const hitsBySkin={};
  for(const id of ids){
   await page.selectOption("#rig-skin",id);
   await page.waitForFunction(id=>window.__cemEngine3.camera.reviewSkinStats()?.ids?.[0]===id,id);
   hitsBySkin[id]={};
   for(const scenario of ["hit","guard","miss"]){
    await page.selectOption("#rig-scenario",scenario);
    await page.evaluate(()=>window.skinHits.length=0);
    await page.locator("#rig-apply").tap();
    await page.waitForFunction(()=>window.__cemEngine3.game.players[0].state==="Attack1");
    await page.waitForFunction(()=>window.__cemEngine3.game.players[0].state==="Idle");
    hitsBySkin[id][scenario]=await page.evaluate(()=>window.skinHits);
   }
   if(process.env.CEM_SKIN_OUTPUT){
    await page.getByText("訓練設定",{exact:true}).click();
    await page.locator('[data-action="attack"]').tap();
    await page.waitForFunction(()=>window.__cemEngine3.game.players[0].state==="Attack1");
    await page.screenshot({path:process.env.CEM_SKIN_OUTPUT+"/"+id+".png"});
    await page.waitForFunction(()=>window.__cemEngine3.game.players[0].state==="Idle");
    await page.getByText("訓練設定",{exact:true}).click();
   }
  }
  await page.evaluate(()=>{
   const {camera,game}=window.__cemEngine3;
   const fighter=game.players[0];
   for(const state of ["Dodge","Victory"]){
    for(const age of [0,7,14,31]){
     const sprite=camera.reviewSprite({...fighter,state,age},camera.animation("xiang"),470,375,0,1,{e:0,f:0},1,1);
     if(!sprite?.transient)throw new Error(state+" unexpectedly returned to Atlas");
    }
   }
  });
  assert.deepEqual(hitsBySkin.original,{hit:[["hit",9,5]],guard:[["block",3,5]],miss:[]});
  assert.deepEqual(hitsBySkin.campus,hitsBySkin.original);
  assert.deepEqual(hitsBySkin.adventure,hitsBySkin.original);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({actions:all.length*ids.length,hitsBySkin,requests:[...new Set(requests)]}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
