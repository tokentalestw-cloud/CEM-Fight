const assert=require("node:assert/strict");
const path=require("node:path");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const fixture=process.env.CEM_COMPILED_FIXTURE;
if(!fixture)throw Error("Set CEM_COMPILED_FIXTURE to the root of a disposable checkout with an installed R03 Attack1 clip.");

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try{
    const page=await browser.newPage({viewport:{width:844,height:390}});
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.route("**/production-manifest.mjs",route=>route.fulfill({
      path:path.join(fixture,"deployment/duel/training/production-manifest.mjs"),contentType:"application/javascript"}));
    await page.route("**/production/xiang-Attack1-0.webp",route=>route.fulfill({
      path:path.join(fixture,"assets/production/xiang-Attack1-0.webp"),contentType:"image/webp"}));
    await page.goto((process.env.CEM_TEST_URL||"http://localhost:3000")+"/training/");
    await page.waitForFunction(()=>window.__cemEngine3?.game.tick>4);
    const download=page.waitForResponse(response=>response.url().includes("xiang-Attack1-0.webp"));
    await page.keyboard.press("j");
    assert.equal((await download).status(),200);
    await page.waitForFunction(()=>{
      const {camera,game}=window.__cemEngine3;
      return game.players[0].state==="Idle"&&[...camera.animation("xiang").productionImages.values()]
        .some(img=>img.complete&&img.naturalWidth>0);
    });
    await page.keyboard.press("j");
    await page.waitForFunction(()=>{
      const {camera,game}=window.__cemEngine3;
      return camera.animation("xiang").debugInfo(game.players[0]).authored?.image?.endsWith("xiang-Attack1-0.webp");
    });
    assert.deepEqual(errors,[]);
    console.log("PASS browser attack selected and decoded compiler-produced R03 clip");
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
