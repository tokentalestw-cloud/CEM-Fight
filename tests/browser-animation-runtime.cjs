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
    await page.route(/\/production\/xiang-Attack1-\d+\.webp$/,route=>route.fulfill({
      path:path.join(fixture,"assets/production",new URL(route.request().url()).pathname.split("/").at(-1)),contentType:"image/webp"}));
    const download=page.waitForResponse(response=>response.url().includes("xiang-Attack1-0.webp"));
    await page.goto((process.env.CEM_TEST_URL||"http://localhost:3000")+"/training/?mastery=1");
    assert.equal((await download).status(),200);
    const textures=await page.waitForFunction(()=>{
      const env=window.__cemEngine3;
      if(!env)return;
      const images=[...env.camera.animation("xiang").productionImages.values()];
      if(images.length && images.every(img=>img.complete&&img.naturalWidth>0)){
        return images.map(img=>({width:img.naturalWidth,height:img.naturalHeight}));
      }
    });
    console.log("Preloaded atlas pages",await textures.jsonValue());
    await page.getByText("訓練設定",{exact:true}).click();
    await page.selectOption("#mastery-rate","0");
    await page.locator("#mastery-rate").blur();
    const tick=await page.evaluate(()=>window.__cemEngine3.game.tick);
    await page.click("#mastery-step");
    await page.waitForFunction(t=>window.__cemEngine3.game.tick===t+1,tick);
    await page.selectOption("#mastery-rate",".25");
    await page.locator("#mastery-rate").blur();
    async function attackWith(source, authored){
      await page.selectOption("#mastery-source",source);
      await page.locator("#mastery-source").blur();
      await page.waitForFunction(()=>window.__cemEngine3.game.players[0].state==="Idle");
      await page.click("#mastery-attack");
      await page.waitForFunction(expected=>{
        const {camera,game}=window.__cemEngine3;
        const info=camera.animation("xiang").debugInfo(game.players[0]);
        return info.state==="Attack1" && Boolean(info.authored)===expected;
      },authored);
    }
    await attackWith("legacy",false);
    await attackWith("production",true);
    assert.deepEqual(errors,[]);
    console.log("PASS browser attack selected and decoded compiler-produced R03 clip");
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
