const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://127.0.0.1:3155";

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try{
    const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true});
    const errors=[];page.on("pageerror",error=>errors.push(error.message));
    await page.goto(base+"/training/");
    await page.waitForFunction(()=>window.__cemEngine3);
    assert.equal(await page.locator("#rig-sandbox").isHidden(),true);
    assert.equal(await page.evaluate(()=>Boolean(window.__cemEngine3.camera.reviewSprite)),false);
    await page.goto(base+"/training/?r03rig=1");
    await page.waitForFunction(()=>window.__cemEngine3?.camera.reviewSprite);
    await page.getByText("訓練設定",{exact:true}).tap();
    assert.equal(await page.locator("#rig-enable").isChecked(),false);
    await page.check("#rig-compare");
    assert.equal(await page.locator("#rig-views").isVisible(),true);
    await page.evaluate(async()=>{
      const {GameLoop}=await import("/duel/ui/training/engine.mjs");
      const step=GameLoop.prototype.step;
      window.trace=[];
      GameLoop.prototype.step=function(...args){
        const events=step.apply(this,args);
        const a=this.players[0];
        for(const e of events){
          if(!["hit","block"].includes(e.kind)||e.sourceSlot!==0)continue;
          window.trace.push({kind:e.kind,amount:e.amount,age:a.age});
        }
        return events;
      };
    });
    const results={};
    for(const enabled of [false,true]){
      await page.locator("#rig-enable").setChecked(enabled);
      results[enabled]={};
      for(const scenario of ["hit","miss","guard"]){
        await page.selectOption("#rig-scenario",scenario);
        await page.evaluate(()=>window.trace.length=0);
        await page.locator("#rig-apply").tap();
        await page.waitForFunction(()=>window.__cemEngine3.game.players[0].state==="Attack1");
        if(enabled&&scenario==="hit"){
          await page.waitForFunction(()=>document.querySelector("#rig-status").textContent==="骨骼原型");
          if(process.env.CEM_RIG_SCREENSHOT)await page.screenshot({path:process.env.CEM_RIG_SCREENSHOT});
        }
        await page.waitForFunction(()=>window.__cemEngine3.game.players[0].state==="Idle");
        results[enabled][scenario]=await page.evaluate(()=>({events:window.trace,hp:window.__cemEngine3.game.players[1].hp}));
        assert.equal(await page.locator("#rig-status").textContent(),enabled?"骨骼原型":"原版 Atlas");
      }
    }
    assert.deepEqual(results.true,results.false);
    assert.equal(results.true.hit.events[0].kind,"hit");
    assert.equal(results.true.miss.events.length,0);
    assert.equal(results.true.guard.events[0].kind,"block");
    await page.getByText("訓練設定",{exact:true}).tap();
    await page.locator('[data-action="attack"]').tap();
    await page.waitForFunction(()=>window.__cemEngine3.game.players[0].state==="Attack1");
    await page.waitForFunction(()=>window.__cemEngine3.game.players[0].state==="Idle");
    if(process.env.CEM_RIG_SCREENSHOT){
      await page.locator('[data-action="attack"]').tap();
      await page.waitForFunction(()=>document.querySelector("#rig-status").textContent==="骨骼原型");
      await page.screenshot({path:process.env.CEM_RIG_SCREENSHOT});
      await page.waitForFunction(()=>window.__cemEngine3.game.players[0].state==="Idle");
    }
    await page.keyboard.down("a");
    await page.waitForFunction(()=>["Walk","RunStart","RunLoop"].includes(window.__cemEngine3.game.players[0].state));
    await page.keyboard.down("Shift");
    await page.waitForFunction(()=>window.__cemEngine3.game.players[0].state==="RunLoop"&&Math.abs(window.__cemEngine3.game.players[0].vx)>240);
    await page.keyboard.up("a");
    await page.keyboard.up("Shift");
    await page.waitForFunction(()=>window.__cemEngine3.game.players[0].state==="RunStop");
    await page.waitForFunction(()=>window.__cemEngine3.game.players[0].state==="Idle");
    assert.equal(await page.locator("#rig-status").textContent(),"骨骼原型");
    await page.locator('[data-action="dash"]').tap();
    await page.waitForFunction(()=>window.__cemEngine3.game.players[0].state==="Dodge");
    assert.equal(await page.locator("#rig-status").textContent(),"骨骼原型");
    const chains=await page.evaluate(()=>{
      const {game,camera}=window.__cemEngine3;
      const sample=(state)=>Boolean(camera.reviewSprite(state,camera.animation("xiang"),state.x,state.y,state.z,1,{e:0,f:0},1,1));
      document.querySelector("#mastery-rate").value="0";
      const [a,b]=game.players;
      game.opponent="dummy";
      Object.assign(a,{x:470,y:375,face:1,vx:0});
      const command=(...keys)=>({x:0,y:0,held:{},pressed:new Set(keys)});
      const hits=[];
      function advance(key){
        b.x=a.x+85;b.y=a.y;
        const events=game.step(command(...(key?[key]:[])));
        assertRig();
        for(const e of events)if(e.kind==="hit")hits.push([e.amount,a.state]);
      }
      const rendered=new Set();
      function assertRig(){
        if((a.move||a.state==="Idle")&&sample(a))rendered.add(a.state);
      }
      for(let i=0;i<150;i++)advance(i<85&&i%7===0?"attack":null);
      advance("attack");
      for(let i=0;i<12;i++)advance();
      for(let i=0;i<7;i++)advance("skill1");
      return {states:[...rendered],cancel:a.moveKey,hits};
    });
    assert.ok(chains.states.includes("Attack2")&&chains.states.includes("Attack3")&&chains.states.includes("Skill1"),JSON.stringify(chains));
    assert.equal(chains.cancel,"skill1");
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify(results));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
