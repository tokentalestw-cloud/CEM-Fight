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
        await page.locator('#campaign-fighters [data-fighter="'+id+'"]').tap();
        assert.equal(await page.inputValue("#fighter"),id);
      }
      await page.waitForFunction(()=>document.querySelectorAll("#campaign-fighters canvas").length===9);
      assert.ok(await page.evaluate(()=>[...document.querySelectorAll("#campaign-fighters canvas")].every(image=>{
        const frame=image.parentElement;
        return getComputedStyle(image).position==="absolute" && getComputedStyle(frame).overflow==="hidden" &&
          image.clientWidth>frame.clientWidth && frame.clientHeight>0 && frame.getBoundingClientRect().bottom<=innerHeight;
      })));
      await page.goto(base+"/duel/");
      for(const id of ids){
        await page.selectOption("#fighter",id);
        await page.waitForSelector(".lobby-identity canvas");
        if(["xiang","fu","yun"].includes(id)){
          await page.waitForSelector('.lobby-identity [data-hd="'+id+'"] canvas');
        }else assert.ok((await page.locator(".lobby-identity img").getAttribute("src")).endsWith("/"+id+"_portrait.png"));
      }
      assert.ok(await page.evaluate(()=>document.querySelector(".lobby-identity").getBoundingClientRect().bottom<=document.querySelector("#lobby").getBoundingClientRect().bottom+1));
      await page.goto(base+"/characters/");
      await page.waitForFunction(()=>document.querySelectorAll("#roster canvas").length===9);
      for(const id of ids){
        const button=page.locator('#roster button').filter({has:page.locator('img[src$="/'+id+'_portrait.png"],[data-hd="'+id+'"]')});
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
    await page.addInitScript(()=>{
      const draw=CanvasRenderingContext2D.prototype.drawImage;
      window.faceSamples=[];
      CanvasRenderingContext2D.prototype.drawImage=function(img,...args){
        if(args.length===8 && args[6]===46 && args[7]===46 && window.faceSamples.length<16)window.faceSamples.push(args);
        return draw.call(this,img,...args);
      };
    });
    await page.goto(base+"/solo/?visualHarmony=41");
    await page.tap('[data-fighter="xiang"]');
    await page.tap("#campaign-confirm");
    await page.tap("#create");
    await page.tap("#talk-skip");
    await page.waitForFunction(()=>window.faceSamples.some(([x,y,w,h])=>x===29 && y===0 && w===158 && h===158));
    console.log("PASS R03 live campaign HUD source and destination rectangles");
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
