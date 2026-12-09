const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try{
    const pages=await Promise.all([0,1].map(()=>browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})));
    const errors=[];
    for(const page of pages){
      page.on("pageerror",error=>errors.push(error.message));
      await page.goto((process.env.CEM_TEST_URL||"http://localhost:3301")+"/duel/");
    }
    const [a,b]=pages;
    await a.selectOption("#fighter","fu");
    await a.tap("#create");
    await a.waitForFunction(()=>/\d{4}/.test(document.querySelector("#roomCode").textContent));
    await b.fill("#code",(await a.locator("#roomCode").textContent()).match(/\d{4}/)[0]);
    await b.tap("#join");
    await Promise.all(pages.map(p=>p.waitForFunction(()=>window.__cemEngine3?.game.sharedCore)));
    for(const [key,kind] of [["skill1","flame_fist"],["awaken","fire_dragon"]]){
      await a.locator('[data-action="'+key+'"]').tap();
      await Promise.all(pages.map(p=>p.waitForFunction(kind=>window.__cemEngine3.game.projectiles.some(x=>x.kind===kind&&Math.abs(x.vx)>0),kind,{timeout:8000})));
      await Promise.all(pages.map(p=>p.waitForFunction(()=>{
        const g=window.__cemEngine3.game;
        return !g.players[0].moveKey && g.projectiles.length===0;
      })));
      console.log("PASS mirrored",kind);
    }
    assert.deepEqual(errors,[]);
    console.log("PASS both connected clients show the flame fist and moving dragon; cleanup");
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
