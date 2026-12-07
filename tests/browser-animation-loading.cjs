const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3140";

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try{
    const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true});
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    for(const cache of ["cold","warm"]){
      const start=Date.now();
      await page.goto(base+"/alpha/?renderer=canvas2d");
      await page.locator('[data-mode="free"]').click();
      await page.locator("#select-map").click();
      await page.locator('[data-map="delta"]').click();
      await page.waitForFunction(()=>window.__cemEngine3?.game.tick>=8);
      const assets=await page.evaluate(()=>performance.getEntriesByType("resource")
        .filter(e=>e.name.includes("/duel/art/")).map(e=>({file:e.name.split("/").at(-1),ms:Math.round(e.duration),wire:e.transferSize})));
      console.log(JSON.stringify({cache,ms:Date.now()-start,count:assets.length,bytes:assets.reduce((n,e)=>n+e.wire,0),
        slowest:assets.sort((a,b)=>b.ms-a.ms).slice(0,3)}));
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
