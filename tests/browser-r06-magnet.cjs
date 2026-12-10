const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3303";

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try{
    const pages=await Promise.all([0,1].map(()=>browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})));
    const errors=[];
    for(const page of pages){
      page.on("pageerror",error=>errors.push(error.message));
      await page.addInitScript(()=>{
        window.slams=[];
        window.WebSocket=class extends WebSocket{
          constructor(...args){
            super(...args);
            this.addEventListener("message",({data})=>{
              for(const event of JSON.parse(data).events??[]){
                if(event.vfxKind==="metal_slam")window.slams.push(event.amount);
              }
            });
          }
        };
      });
      await page.goto(base+"/duel/");
    }
    const [host,guest]=pages;
    await host.selectOption("#fighter","chi");
    await guest.selectOption("#fighter","sheng");
    await host.tap("#create");
    await host.waitForFunction(()=>/\d{4}/.test(document.querySelector("#roomCode").textContent));
    await guest.fill("#code",(await host.locator("#roomCode").textContent()).match(/\d{4}/)[0]);
    await guest.tap("#join");
    await Promise.all(pages.map(page=>page.waitForFunction(()=>window.__cemEngine3?.game.sharedCore)));
    await host.locator('[data-action="skill1"]').tap();
    await Promise.all(pages.map(page=>page.waitForFunction(()=>window.__cemEngine3.game.projectiles.some(p=>p.kind==="magnetic_blade"))));
    await host.waitForFunction(()=>!window.__cemEngine3.game.players[0].moveKey);
    await host.keyboard.down("ArrowRight");
    await host.waitForFunction(()=>{
      const [caster,target]=window.__cemEngine3.game.players;
      return target.x-caster.x<105;
    });
    await host.keyboard.up("ArrowRight");
    await host.locator('[data-action="awaken"]').tap();
    const starts=await Promise.all(pages.map(async page=>{
      await page.waitForFunction(()=>{
        const target=window.__cemEngine3.game.players[1];
        return target.bindArt==="magnet-hand"&&target.bindArtStart>0;
      });
      return page.evaluate(()=>window.__cemEngine3.game.players[1].bindArtStart);
    }));
    assert.equal(starts[0],starts[1]);
    for(const page of pages){
      await page.waitForFunction(()=>window.slams.length===1&&!window.__cemEngine3.game.players[1].bindArt);
      assert.deepEqual(await page.evaluate(()=>window.slams.length),1);
    }
    assert.deepEqual(await host.evaluate(()=>window.slams),await guest.evaluate(()=>window.slams));
    assert.deepEqual(errors,[]);
    console.log("PASS shared magnetic blade, synchronized grab start and one slam with cleanup");
  }finally{
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
