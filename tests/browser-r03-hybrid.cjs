const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const out=process.env.CEM_RIG_ARTIFACTS;

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try{
    for(const rate of ["1",".25"]){
      const context=await browser.newContext({viewport:{width:1100,height:710},
        ...(out?{recordVideo:{dir:out,size:{width:1100,height:710}}}:{})});
      const page=await context.newPage(), errors=[];
      page.on("pageerror",e=>errors.push(e.message));
      await page.goto(process.env.CEM_RIG_URL||"http://localhost:3000/duel/ui/rig-review/");
      const status=page.locator("#status");
      await status.waitFor();
      await page.waitForFunction(()=>document.querySelector("#status").dataset.pose==="0");
      if(rate==="1"){
        const readCanvas=()=>page.locator("#hybrid").evaluate(canvas=>canvas.toDataURL());
        const patched=await readCanvas();
        await page.check("#seams");
        assert.ok((await readCanvas())!==patched,"seam markers should change pixels");
        await page.uncheck("#seams");
        let changed=0;
        for(let i=1;i<10;i++){
          await page.click("#next");
          assert.equal(await status.getAttribute("data-pose"),String(i));
          assert.equal(await status.getAttribute("data-phase"),i<4?"startup":i<6?"active":"recovery");
          const repaired=await readCanvas();
          await page.uncheck("#repair");
          if((await readCanvas())!==repaired)changed++;
          await page.check("#repair");
          assert.ok((await readCanvas())===repaired,"repair toggle must be reversible");
          if(i===4&&out){
            await page.check("#overlay");
            await page.screenshot({path:out+"/contact.png",fullPage:true});
            await page.uncheck("#overlay");
          }
        }
        assert.ok(changed>0,"repair must change pixels in at least one pose");
        console.log("Visually affected poses checked:",changed);
        await page.click("#prev");
        assert.equal(await status.getAttribute("data-pose"),"8");
      }
      if(rate==="1"){
        for(const action of ["Walk","Turn","Attack2","Attack3","AirAttack","DashAttack","JumpRise","Landing",
          "GuardLoop","HitHeavy","Knockdown","GetUp","Defeat","Skill1","Skill2","Skill3"]){
          await page.selectOption("#action",action);
          assert.equal(await status.getAttribute("data-pose"),"0");
          await page.click("#next");
          assert.equal(await status.getAttribute("data-pose"),"1");
        }
        await page.uncheck("#show-hybrid");
        await page.check("#show-hybrid");
        await page.selectOption("#speed",".5");
        await page.click("#play");
        await page.waitForFunction(()=>document.querySelector("#status").dataset.phase==="active");
        await page.click("#play");
        await page.selectOption("#action","Attack1");
      }else{
        await page.selectOption("#action","Skill2");
      }
      await page.selectOption("#speed",rate);
      await page.click("#play");
      await page.waitForFunction(()=>document.querySelector("#status").dataset.phase==="active");
      await page.waitForTimeout(rate==="1"?2300:3300);
      await page.click("#play");
      assert.deepEqual(errors,[]);
      const video=page.video();
      await context.close();
      if(out)await video.saveAs(out+(rate==="1"?"/normal.webm":"/quarter.webm"));
    }
    console.log("PASS: 10 poses, phase boundaries, debug anchors, normal and quarter playback");
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
