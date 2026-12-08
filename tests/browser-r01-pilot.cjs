const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3000";
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try{
    const page=await browser.newPage({viewport:{width:1000,height:650},hasTouch:true});
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.goto(base+"/duel/ui/rig-review/index.html?fighter=fu");
    await page.waitForFunction(()=>document.querySelector("#skin-status").textContent.includes("橘黑戰鬥服"));
    const actions=await page.locator("#action option").evaluateAll(options=>options.map(option=>option.value));
    assert.equal(actions.length,33);
    const pictures=[];
    for(const id of ["fu-field","fu-rescue"]){
      await page.selectOption("#skin",id);
      const label=await page.locator("#skin option:checked").textContent();
      await page.waitForFunction(label=>document.querySelector("#skin-status").textContent.includes(label),label);
      const frames=[];
      for(const action of actions){
        await page.selectOption("#action",action);
        const frame=await page.locator("#hybrid").evaluate(canvas=>canvas.toDataURL());
        assert.ok(frame.length>9000,action);
        frames.push(frame);
      }
      pictures.push(frames);
    }
    assert.ok(pictures[0].every((picture,i)=>picture!==pictures[1][i]));
    await page.goto(base+"/training/?r01rig=1&renderer=canvas2d");
    await page.waitForFunction(()=>window.__cemEngine3?.camera.reviewSkinStats?.()?.ids[0]==="fu-rescue");
    await page.getByText("訓練設定",{exact:true}).click();
    await page.evaluate(async()=>{
      const {GameLoop}=await import("/duel/ui/training/engine.mjs");
      const step=GameLoop.prototype.step;
      window.events=[];
      GameLoop.prototype.step=function(...args){
        const result=step.apply(this,args);
        for(const event of result)if(["hit","block"].includes(event.kind)&&event.sourceSlot===0){
          window.events.push([event.kind,event.amount,this.players[0].age]);
        }
        return result;
      };
    });
    const results=[];
    for(const skin of ["atlas","fu-field","fu-rescue"]){
      await page.locator("#rig-enable").setChecked(skin!=="atlas");
      if(skin!=="atlas"){
        await page.selectOption("#rig-skin",skin);
        await page.waitForFunction(id=>window.__cemEngine3?.camera.reviewSkinStats?.()?.ids[0]===id,skin);
      }
      const entries=[];
      for(const scenario of ["hit","guard","miss"]){
        await page.selectOption("#rig-scenario",scenario);
        await page.evaluate(()=>{window.events.length=0;});
        await page.locator("#rig-apply").tap();
        await page.waitForFunction(()=>window.__cemEngine3.game.players[0].state==="Attack1");
        await page.waitForFunction(()=>window.__cemEngine3.game.players[0].state==="Idle");
        entries.push(await page.evaluate(()=>window.events));
      }
      results.push(entries);
    }
    assert.deepEqual(results[0],results[1]);
    assert.deepEqual(results[0],results[2]);
    assert.equal(results[0][0][0][0],"hit");
    assert.equal(results[0][1][0][0],"block");
    assert.deepEqual(results[0][2],[]);
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({visualChecks:actions.length*2,combat:results[0]}));
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
