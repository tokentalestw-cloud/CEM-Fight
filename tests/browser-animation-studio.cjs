const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try{
    const page=await browser.newPage({viewport:{width:1200,height:900},acceptDownloads:true});
    const errors=[];
    page.on("pageerror",error=>errors.push(String(error)));
    await page.goto((process.env.CEM_TEST_URL||"http://localhost:3140")+"/duel/animation-studio/");
    await page.waitForFunction(()=>document.querySelectorAll("#frames button").length>0);
    assert.equal(await page.locator("#fighter option").count(),9);
    await page.selectOption("#action","Attack1");
    await page.waitForFunction(()=>document.querySelectorAll("#frames button").length>=3);
    await page.locator("#duration").fill("11");
    await page.locator("#duration").press("Tab");
    await page.selectOption("#anchor","tip");
    await page.locator("#after").click({position:{x:280,y:205}});
    await page.locator("#events").fill('[{"type":"trail"}]');
    await page.locator("#events").press("Tab");
    await page.click("#snapshot");
    assert.match(await page.locator("#status").textContent(),/已儲存版本/);
    const pending=page.waitForEvent("download");
    await page.click("#export");
    const exportFile=await pending;
    const destination=process.env.CEM_STUDIO_EXPORT||"/tmp/cem-studio-export.json";
    await exportFile.saveAs(destination);
    const draft=JSON.parse(require("node:fs").readFileSync(destination,"utf8"));
    assert.equal(draft.frames[0].duration,11);
    assert.equal(draft.frames[0].events[0].type,"trail");
    const originalCount=draft.frames.length;
    await page.click("#moveRight");
    assert.equal(await page.locator("#frames button[aria-current=true]").count(),1);
    await page.click("#moveLeft");
    assert.equal(await page.locator("#duration").inputValue(),"11");
    await page.click("#next");
    await page.selectOption("#speed","0.5");
    await page.click("#reverse");
    await page.click("#play");
    await page.waitForTimeout(250);
    await page.click("#play");
    await page.click("#onion");
    await page.locator("#files").setInputFiles({name:"rig.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({
      bones:[{name:"hips",x:32,y:70},{name:"hand",parent:"hips",x:58,y:42}],
      keyframes:[{tick:8,positions:{hand:[72,33]}}]
    }))});
    await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("CEM 骨骼"));
    assert.equal(await page.locator("#rigOverlay").isChecked(),true);
    await page.locator("#zoom").check();
    await page.screenshot({path:process.env.CEM_STUDIO_SCREENSHOT||"/tmp/cem-studio.png",fullPage:true});
    const buffer=await page.evaluate(()=>{
      const canvas=document.createElement("canvas");
      canvas.width=80;canvas.height=50;
      const ctx=canvas.getContext("2d");
      ctx.fillStyle="blue";ctx.fillRect(5,6,15,30);
      ctx.fillStyle="orange";ctx.fillRect(48,8,14,33);
      return canvas.toDataURL().split(",")[1];
    });
    await page.locator("#columns").fill("2");
    await page.locator("#files").setInputFiles({name:"sheet.png",mimeType:"image/png",buffer:Buffer.from(buffer,"base64")});
    await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("匯入 2 格"));
    assert.equal(await page.locator("#frames button").count(),2);
    await page.locator("#files").setInputFiles(destination);
    await page.waitForFunction(count=>document.querySelectorAll("#frames button").length===count,originalCount);
    assert.equal(await page.locator("#duration").inputValue(),"11");
    assert.deepEqual(errors,[]);
    console.log("PASS nine researchers, timeline, socket, events, versions, bone overlay, PNG sheet crop, export and import");
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
