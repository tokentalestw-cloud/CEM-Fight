const assert = require("node:assert/strict");
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.CEM_TEST_URL || "http://localhost:3000";

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try {
    const page = await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,reducedMotion:"reduce"});
    const errors = [];
    page.on("pageerror",error=>errors.push(error.message));
    for (let index=0;index<6;index++) {
      await page.goto(`${base}/solo/?chapter=2&betaDebug=1&stage=${index}&renderer=canvas2d`);
      await page.tap("#create");
      const stage = `ch2_stage0${index+1}`;
      await page.waitForFunction(stage=>{
        const current=window.__cemEngine3;
        const back=current?.camera.background(stage);
        return current?.game.map===stage && back?.complete && back.naturalWidth>0 &&
          current.camera.environment.stage===stage;
      },stage);
      assert.equal(await page.evaluate(()=>window.__cemEngine3.effects.reducedMotion),true);
      if(index===5){
        await page.locator("#skip-intro").waitFor({state:"visible"});
        await page.tap("#skip-intro");
        await page.waitForFunction(()=>window.__cemEngine3.game.bossIntroTicks===0);
        // Controlled presentation check; natural-campaign.mjs independently clears the boss.
        for(const [ratio,phase] of [[.65,2],[.25,3]]){
          await page.evaluate(ratio=>{
            const boss=window.__cemEngine3.game.players[1];
            boss.hp=Math.ceil(boss.maxHp*ratio);
          },ratio);
          await page.waitForFunction(phase=>window.__cemEngine3.camera.encounter.transition?.phase===phase,phase);
        }
      }
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
      console.log("PASS",stage);
    }
    assert.deepEqual(errors,[]);
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
