const assert = require("node:assert/strict");
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const base=process.env.CEM_TEST_URL || "http://localhost:3000";
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try {
    const page=await browser.newPage({isMobile:true,hasTouch:true,deviceScaleFactor:2});
    const errors=[];
    page.on("pageerror",error=>errors.push(String(error)));
    page.on("response",response=>{if(response.status()>=400)errors.push(response.url())});
    page.setDefaultTimeout(6000);
    for(const [width,height] of [[667,375],[812,375],[844,390],[932,430]]){
      await page.setViewportSize({width,height});
      await page.goto(base+"/?visualHarmony=41");
      await page.locator("a.mode.feature").tap();
      await page.waitForURL("**/solo/?visualHarmony=41");
      const ids=await page.locator("#fighter option").evaluateAll(all=>all.map(o=>o.value));
      assert.equal(ids.length,9);
      for(const id of ids){
        await page.selectOption("#fighter",id);
        await page.waitForSelector(".lobby-identity canvas");
        assert.ok((await page.locator(".lobby-identity img").getAttribute("src")).endsWith("/"+id+"_portrait.png"));
      }
      assert.ok(await page.evaluate(()=>document.querySelector(".lobby-identity").getBoundingClientRect().bottom<=document.querySelector("#lobby").getBoundingClientRect().bottom+1));
      await page.goto(base+"/characters/");
      await page.waitForFunction(()=>document.querySelectorAll("#roster canvas").length===9);
      for(const id of ids){
        const button=page.locator('#roster button').filter({has:page.locator('img[src$="/'+id+'_portrait.png"]')});
        await button.tap();
        assert.equal(await button.getAttribute("aria-pressed"),"true");
        await page.locator("#pose").evaluate(i=>i.decode());
      }
      await page.goto(base+"/alpha/?visualHarmony=41");
      await page.locator('[data-mode=free]').tap();
      await page.waitForFunction(()=>document.querySelectorAll(".alpha-cards canvas").length===9);
      assert.ok(await page.evaluate(()=>[...document.querySelectorAll(".alpha-cards button,#select-map")].every(el=>{
        const r=el.getBoundingClientRect();
        return r.bottom<=innerHeight && r.right<=innerWidth && r.left>=0 && el.scrollWidth<=el.clientWidth+1;
      })),String(width));
      console.log("PASS",width,height,"9 researcher previews, lobby and visible confirmation");
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
