const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3299";

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try{
    const pages=await Promise.all([0,1].map(()=>browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})));
    const errors=[];
    for(const page of pages){
      page.on("pageerror",error=>errors.push(error.message));
      await page.goto(base+"/duel/");
    }
    const [a,b]=pages;
    await a.selectOption("#fighter","qi");
    await a.tap("#create");
    await a.waitForFunction(()=>/\d{4}/.test(document.querySelector("#roomCode").textContent));
    await b.fill("#code",(await a.locator("#roomCode").textContent()).match(/\d{4}/)[0]);
    await b.tap("#join");
    for(const page of pages)await page.waitForFunction(()=>window.__cemEngine3?.game.sharedCore);
    await a.keyboard.down("ArrowRight");
    await a.waitForFunction(()=>{
      const [caster,target]=window.__cemEngine3.game.players;
      return target.x-caster.x<107;
    });
    await a.keyboard.up("ArrowRight");
    for(const [key,form] of [["skill1","prison"],["awaken","joints"]]){
      await a.locator('[data-action="'+key+'"]').tap();
      const anchors=await Promise.all(pages.map(async page=>{
        await page.waitForFunction(form=>{
          const target=window.__cemEngine3.game.players[1];
          return target.bindKind==="crystal" && target.bindArt===form && target.bindArtStart>0;
        },form);
        return page.evaluate(()=>window.__cemEngine3.game.players[1].bindArtStart);
      }));
      assert.equal(anchors[0],anchors[1]);
      await Promise.all(pages.map(page=>page.waitForFunction(()=>!window.__cemEngine3.game.players[1].bindArt)));
      if(key==="skill1")await a.waitForTimeout(1600); // Existing 84-tick bind immunity.
    }
    assert.deepEqual(errors,[]);
    console.log("PASS shared crystal prison and joint seal carry identical start ticks and expire on both clients");
  }finally{
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
