const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3000";
(async()=>{
 const browser=await chromium.launch({args:["--no-sandbox"],executablePath:process.env.CHROMIUM_PATH});
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base+"/solo/");
  assert.equal(await page.locator("#fighter").isVisible(),false);
  assert.equal(await page.locator("#campaign-fighters button").count(),9);
  await page.click('#campaign-fighters [data-fighter="fu"]');
  assert.equal(await page.locator("#fighter").inputValue(),"fu");
  for(const [width,height] of [[568,320],[667,375],[844,390],[932,430]]){
   await page.setViewportSize({width,height});
   for(const ch of [1,2]){
    await page.click("#tab-ch"+ch);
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
  await page.waitForFunction(()=>window.__cemEngine3?.game?.mode==="solo");
  await page.evaluate(()=>{for(const f of window.__cemEngine3.game.players.slice(1))f.hp=0});
  await page.waitForFunction(()=>!document.querySelector("#battle-result").hidden);
  assert.match(await page.locator("#result-title").textContent(),/勝利/);
  assert.equal(await page.locator("#result-stats .result-stat").count(),12);
  const stage=await page.evaluate(()=>window.__cemEngine3.game.soloStageIndex);
  await page.waitForTimeout(800);
  assert.equal(await page.evaluate(()=>window.__cemEngine3.game.soloStageIndex),stage);
  await page.click("#result-continue");
  await page.waitForFunction(()=>window.__cemEngine3.game.soloStageIndex===1);
  await page.evaluate(()=>{window.__cemEngine3.game.players[0].hp=0});
  await page.waitForFunction(()=>!document.querySelector("#battle-result").hidden);
  assert.match(await page.locator("#result-title").textContent(),/失敗/);
  await page.click("#result-exit");
  assert.equal(await page.locator("#ch1-stage-grid .ch2-card").nth(1).isDisabled(),false);
  assert.deepEqual(errors,[]);
  console.log("PASS: both horizontal rails, locked stages, victory pause, next stage, defeat and progress");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
