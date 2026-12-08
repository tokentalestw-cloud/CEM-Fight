const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const character=process.env.CEM_PILOT_CHARACTER||"fu";
const config=({
 fu:["r01","橘黑戰鬥服","fu-field","fu-rescue"],
 sheng:["r02","軍綠重盾","sheng-field","sheng-alt"],
 qi:["r04","紫金陣法服","qi-field","qi-alt"],
 xuan:["r05","核准造型","xuan-field","xuan-alt"],
 chi:["r06","核准造型","chi-field","chi-alt"],
 min:["r07","核准造型","min-field","min-alt"],
 wei:["r08","核准造型","wei-field","wei-alt"],
 yun:["r09","核准造型","yun-field","yun-alt"]
})[character];
const [code,firstLabel,firstSkin,secondSkin]=config;
const base=process.env.CEM_TEST_URL||"http://localhost:3000";
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try{
    const page=await browser.newPage({viewport:{width:1000,height:650},hasTouch:true});
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.goto(base+"/duel/ui/rig-review/index.html?fighter="+character);
    await page.waitForFunction(label=>document.querySelector("#skin-status").textContent.includes(label),firstLabel);
    const actions=await page.locator("#action option").evaluateAll(options=>options.map(option=>option.value));
    assert.equal(actions.length,character==="sheng"?34:33);
    const pictures=[];
    for(const id of [firstSkin,secondSkin]){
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
    await page.goto(base+"/training/?"+code+"rig=1&renderer=canvas2d");
    await page.waitForFunction(skin=>window.__cemEngine3?.camera.reviewSkinStats?.()?.ids[0]===skin,secondSkin);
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
    for(const skin of ["atlas",firstSkin,secondSkin]){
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
    if(process.env.CEM_PILOT_SCREENSHOT){
      await page.getByText("訓練設定",{exact:true}).click();
      await page.screenshot({path:process.env.CEM_PILOT_SCREENSHOT});
    }
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({visualChecks:actions.length*2,combat:results[0]}));
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
