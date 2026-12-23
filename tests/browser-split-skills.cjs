const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3197";

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try{
    const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
    const errors=[];page.on("pageerror",error=>errors.push(error.message));
    const skill=key=>page.locator(`[data-action="${key}"]`);
    await page.goto(base+"/training/?p1=fu");
    await page.waitForFunction(()=>window.__cemEngine3?.game.players[0]?.id==="fu");
    for(const [width,height] of [[844,390],[667,375],[932,430]]){
      await page.setViewportSize({width,height});
      const rects=await page.locator("#touch .actions button").evaluateAll(buttons=>buttons.map(b=>{
        const {left,right,top,bottom,width}=b.getBoundingClientRect();return {left,right,top,bottom,width};
      }));
      assert.ok(rects.every(r=>r.width>34 && r.left>=0 && r.right<=width+1 && r.top>=0 && r.bottom<=height+1));
      for(const [i,a] of rects.entries())for(const b of rects.slice(i+1)){
        const overlapX=Math.min(a.right,b.right)-Math.max(a.left,b.left);
        const overlapY=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
        assert.ok(overlapX<4||overlapY<4,JSON.stringify({width,a,b}));
      }
    }
    await page.setViewportSize({width:844,height:390});
    if(process.env.CEM_SKILL_SCREENSHOT)await page.screenshot({path:process.env.CEM_SKILL_SCREENSHOT,quality:85});
    const cdp=await page.context().newCDPSession(page);
    const stick=await page.locator("#stick-zone").boundingBox();
    const action=await skill("skill2").boundingBox();
    const start={x:stick.x+stick.width/2,y:stick.y+stick.height/2,id:1};
    const moving={...start,x:start.x+32};
    await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[start]});
    await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[moving]});
    await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[moving,{x:action.x+action.width/2,y:action.y+action.height/2,id:2}]});
    await page.waitForFunction(()=>window.__cemEngine3.game.players[0].cooldown.skill2>0);
    await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    assert.equal(await page.evaluate(()=>window.__cemEngine3.game.players[0].cooldown.skill1),0);
    await page.goto(base+"/training/?p1=fu");
    await page.waitForFunction(()=>window.__cemEngine3?.game.players[0]?.id==="fu");
    await page.keyboard.press("i");
    await page.waitForFunction(()=>window.__cemEngine3.game.players[0].cooldown.skill2>0);
    assert.equal(await page.evaluate(()=>window.__cemEngine3.game.players[0].cooldown.skill1),0);
    await page.goto(base+"/solo/");
    await page.click('#campaign-fighters [data-fighter="fu"]');
    await page.click("#campaign-confirm");
   await page.tap("#create");
   await page.tap("#talk-skip");
    await page.waitForFunction(()=>window.__cemEngine3?.game.mode==="solo");
    await skill("skill2").tap();
    await page.waitForFunction(()=>window.__cemEngine3.game.players[0].cooldown.skill2>0);
    assert.deepEqual(errors,[]);

    const other=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
    for(const tab of [page,other]) await tab.goto(base+"/duel/");
    await page.selectOption("#fighter","xuan");
    await page.tap("#create");
    await page.waitForFunction(()=>/\d{4}/.test(document.querySelector("#roomCode").textContent));
    const code=(await page.locator("#roomCode").textContent()).match(/\d{4}/)[0];
    await other.fill("#code",code);
    await other.tap("#join");
    for(const tab of [page,other])await tab.waitForFunction(()=>window.__cemEngine3?.game.sharedCore);
    await skill("skill1").tap();
    for(const tab of [page,other])await tab.waitForFunction(()=>window.__cemEngine3.game.props.some(p=>p.decoy&&p.hp===46));
    await other.locator('[data-action="skill2"]').tap();
    await other.waitForFunction(()=>window.__cemEngine3.game.players[1].cooldown.skill2>0);
    console.log("PASS three landscape layouts, simultaneous stick and S2, I key, solo S2, shared duel S2 and mirrored decoy");
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
