const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3302";

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try{
    const pages=await Promise.all([0,1].map(()=>browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})));
    const errors=[];
    for(const page of pages){
      page.on("pageerror",error=>errors.push(error.message));
      await page.addInitScript(()=>{
        window.counterHits=[];
        window.WebSocket=class extends WebSocket{
          constructor(...args){
            super(...args);
            this.addEventListener("message",({data})=>{
              for(const event of JSON.parse(data).events??[]){
                if(event.vfxKind==="counter_wall_impact")window.counterHits.push(event.amount);
              }
            });
          }
        };
      });
      await page.goto(base+"/duel/");
    }
    const [host,guest]=pages;
    await host.selectOption("#fighter","sheng");
    await guest.selectOption("#fighter","fu");
    await host.tap("#create");
    await host.waitForFunction(()=>/\d{4}/.test(document.querySelector("#roomCode").textContent));
    await guest.fill("#code",(await host.locator("#roomCode").textContent()).match(/\d{4}/)[0]);
    await guest.tap("#join");
    await Promise.all(pages.map(page=>page.waitForFunction(()=>window.__cemEngine3?.game.sharedCore)));
    await guest.keyboard.down("ArrowLeft");
    await guest.waitForFunction(()=>{
      const [a,b]=window.__cemEngine3.game.players;
      return b.x-a.x<85;
    });
    await guest.keyboard.up("ArrowLeft");

    const shield=kind=>Promise.all(pages.map(page=>page.waitForFunction(kind=>{
      const game=window.__cemEngine3.game;
      return game.players[0].shieldArt===kind&&game.players[0].shieldUntil>game.tick;
    },kind)));
    await host.locator('[data-action="skill2"]').tap();
    await shield("counter");
    await host.waitForFunction(()=>!window.__cemEngine3.game.players[0].moveKey);
    await host.keyboard.down("k");
    await host.waitForFunction(()=>window.__cemEngine3.game.players[0].state.startsWith("Guard"));
    await guest.locator('[data-action="attack"]').tap();
    await Promise.all(pages.map(page=>page.waitForFunction(()=>window.counterHits.length===1)));
    await host.keyboard.up("k");
    for(const page of pages)assert.deepEqual(await page.evaluate(()=>window.counterHits),[19]);
    await host.locator('[data-action="awaken"]').tap();
    await shield("fortress");
    assert.deepEqual(errors,[]);
    console.log("PASS shared counter shield, one 19-damage reply, and three-wall fortress state");
  }finally{
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
