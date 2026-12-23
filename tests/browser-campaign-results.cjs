const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3000";
(async()=>{
 const browser=await chromium.launch({args:["--no-sandbox"],executablePath:process.env.CHROMIUM_PATH});
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  const capture=async name=>{
   const dir=process.env.CEM_RESULTS_SCREENSHOTS;
   if(!dir)return;
   fs.mkdirSync(dir,{recursive:true});
   await page.screenshot({path:path.join(dir,name+".png")});
  };
  await page.goto(base+"/solo/");
  assert.equal(await page.locator("#fighter").isVisible(),false);
  assert.equal(await page.locator("#campaign-panel").isVisible(),false);
  assert.equal(await page.locator("#create").isVisible(),false);
  assert.ok(await page.locator("#campaign-character").isVisible());
  assert.equal(await page.locator("#campaign-fighters button").count(),9);
  await page.click('#campaign-fighters [data-fighter="fu"]');
  assert.equal(await page.locator("#fighter").inputValue(),"fu");
  const fits=async (buttonId,railId)=>{
   const g=await page.evaluate(({buttonId,railId})=>{
    const m=document.querySelector("main"),b=document.getElementById(buttonId),rail=document.getElementById(railId);
    const c=b.getBoundingClientRect(),r=rail.getBoundingClientRect(),s=document.querySelector("#status").getBoundingClientRect();
    return {height:innerHeight,scrollHeight:m.scrollHeight,clientHeight:m.clientHeight,mainScroll:m.scrollTop,ctaTop:c.top,ctaBottom:c.bottom,railBottom:r.bottom,statusBottom:s.bottom,hit:[.1,.5,.9].every(k=>b.contains(document.elementFromPoint(c.left+c.width*k,c.top+c.height/2)))};
   },{buttonId,railId});
   assert.ok(g.scrollHeight<=g.clientHeight+1&&g.mainScroll===0&&g.railBottom<=g.ctaTop-1&&g.ctaBottom<=g.height&&g.statusBottom<=g.height&&g.hit,JSON.stringify(g));
  };
  for(const [width,height] of [[568,320],[667,375],[844,390],[932,430],[1536,710]]){
   await page.setViewportSize({width,height});
   await fits("campaign-confirm","campaign-character");
  }
  await page.click("#campaign-confirm");
  assert.equal(await page.locator("#campaign-character").isVisible(),false);
  assert.match(await page.locator("#campaign-selected-name").textContent(),/福哥/);
  await page.click("#campaign-back");
  assert.equal(await page.locator("#campaign-panel").isVisible(),false);
  await page.click('#campaign-fighters [data-fighter="xiang"]');
  await page.click("#campaign-confirm");
  assert.match(await page.locator("#campaign-selected-name").textContent(),/阿祥/);
  for(const [width,height] of [[568,320],[667,375],[844,390],[932,430],[1536,710]]){
   await page.setViewportSize({width,height});
   for(const ch of [1,2]){
    await page.click("#tab-ch"+ch);
    await fits("create","ch"+ch+"-stage-grid");
    const geometry=await page.evaluate(()=>{const m=document.querySelector("main"),c=document.querySelector("#create").getBoundingClientRect(),s=document.querySelector("#status").getBoundingClientRect();return {scrollHeight:m.scrollHeight,clientHeight:m.clientHeight,createBottom:c.bottom,statusBottom:s.bottom,height:innerHeight,mainScroll:m.scrollTop};});
    assert.ok(geometry.scrollHeight<=geometry.clientHeight+1&&geometry.createBottom<=height&&geometry.statusBottom<=height&&geometry.mainScroll===0,JSON.stringify({width,height,ch,geometry}));
   }
  }
  await page.setViewportSize({width:844,height:390});
  for(const ch of [1,2]){
   await page.click("#tab-ch"+ch);
   const rail=page.locator("#ch"+ch+"-stage-grid");
   assert.equal(await rail.locator(".ch2-card").count(),6);
   assert.equal(await rail.evaluate(e=>getComputedStyle(e).overflowX),"auto");
   assert.ok(await rail.evaluate(e=>e.scrollWidth>e.clientWidth));
   assert.equal(await rail.locator(".ch2-card").nth(1).isDisabled(),true);
   await rail.locator(".ch2-card").first().click();
   assert.match(await page.locator("#create").textContent(),new RegExp(ch+"-1"));
  }
  await page.click("#tab-ch1");
  await page.click("#create");
  await page.click("#talk-skip");
  await page.waitForFunction(()=>window.__cemEngine3?.game?.mode==="solo");
  assert.equal(await page.evaluate(()=>window.__cemEngine3.game.players[0].id),"xiang");
  await page.evaluate(()=>{for(const f of window.__cemEngine3.game.players.slice(1))f.hp=0});
  await page.waitForFunction(()=>!document.querySelector("#battle-result").hidden);
  assert.match(await page.locator("#result-title").textContent(),/勝利/);
  assert.deepEqual(await page.locator("#result-stats .result-stat small").allTextContents(),["用時","擊倒敵人","剩餘生命"]);
  assert.equal(await page.locator("#battle-result svg[aria-hidden=true]").count(),4);
  assert.equal(await page.locator("#status").isVisible(),false);
  assert.equal(await page.evaluate(()=>document.activeElement.id),"result-continue");
  for(const [width,height] of [[568,320],[667,375],[844,390],[932,430],[1536,710]]){
   await page.setViewportSize({width,height});
   const fits=await page.locator(".result-panel").evaluate(panel=>{
    const rect=panel.getBoundingClientRect(),end=panel.querySelector("#result-exit");
    const exit=end.getBoundingClientRect();
    return panel.scrollHeight<=panel.clientHeight+1&&rect.left>=0&&rect.right<=innerWidth&&rect.top>=0&&rect.bottom<=innerHeight&&end.contains(document.elementFromPoint(exit.x+exit.width/2,exit.y+exit.height/2));
   });
   assert.ok(fits,`compact results fit ${width}x${height}`);
  }
  await page.setViewportSize({width:844,height:390});
  await capture("battle-summary-win");
  const stage=await page.evaluate(()=>window.__cemEngine3.game.soloStageIndex);
  await page.waitForTimeout(800);
  assert.equal(await page.evaluate(()=>window.__cemEngine3.game.soloStageIndex),stage);
  await page.click("#result-continue");
  await page.click("#talk-skip");
  await page.waitForFunction(()=>window.__cemEngine3.game.soloStageIndex===1);
  await page.evaluate(()=>{window.__cemEngine3.game.players[0].hp=0});
  await page.waitForFunction(()=>!document.querySelector("#battle-result").hidden);
  assert.match(await page.locator("#result-title").textContent(),/失敗/);
  assert.deepEqual(await page.locator("#result-stats .result-stat small").allTextContents(),["用時","擊倒敵人","最高連擊"]);
  assert.equal(await page.locator("#battle-result svg[aria-hidden=true]").count(),4);
  assert.equal(await page.locator("#status").isVisible(),false);
  assert.equal(await page.evaluate(()=>document.activeElement.id),"result-retry");
  await capture("battle-summary-loss");
  await page.click("#result-exit");
  assert.ok(await page.locator("#campaign-panel").isVisible());
  assert.match(await page.locator("#campaign-selected-name").textContent(),/阿祥/);
  assert.equal(await page.locator("#ch1-stage-grid .ch2-card").nth(1).isDisabled(),false);
  assert.deepEqual(errors,[]);
  console.log("PASS: two-step character confirmation, five viewport sizes, CTA hit-testing, both horizontal rails, locked stages, victory pause, next stage, three-icon settlement summary, defeat and progress");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
