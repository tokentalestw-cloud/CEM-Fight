const assert=require("node:assert/strict");
const fs=require("node:fs");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3000";
const wardrobe="deployment/duel/rig-review/skins/";
const character=process.env.CEM_PILOT_CHARACTER||(process.env.CEM_TEST_R01==="1"?"fu":"xiang");
const [asset,variant,actionCount]=({
  fu:["r01-rescue.png","fu-rescue",33],xiang:["r03-campus.png","campus",33],
  sheng:["sheng-pilot-overlay.png","sheng-alt",34],qi:["qi-pilot-overlay.png","qi-alt",33],min:["min-campus-overlay.png","min-alt",33]
})[character];
const referenceName=character+"_action.png";
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try{
    const page=await browser.newPage({acceptDownloads:true});
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.goto(base+"/duel/ui/rig-review/index.html"+"?fighter="+character);
    await page.waitForFunction(()=>document.querySelector("#skin-status").textContent.length>3);
    const manifest=JSON.parse(fs.readFileSync(wardrobe+variant+".json"));
    manifest.id=character+"-review";
    manifest.label="Campus round-trip";
    const selectJSON=def=>page.locator("#import-manifest").setInputFiles({
      name:"outfit.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(def))
    });
    await page.locator("#skin-editor summary").click();
    await selectJSON(manifest);
    await page.click("#import-preview");
    await page.waitForFunction(()=>document.querySelector("#import-status").textContent.includes("找不到唯一"));
    const reference=await page.request.get(base+"/duel/art/"+referenceName);
    await page.locator("#import-pngs").setInputFiles([
      {name:asset,mimeType:"image/png",buffer:fs.readFileSync("assets/r03-skins/"+asset)},
      {name:referenceName,mimeType:"image/png",buffer:await reference.body()}
    ]);
    await selectJSON({...manifest,layers:manifest.layers.filter(layer=>layer.slot!=="torso")});
    await page.click("#import-preview");
    await page.waitForFunction(()=>document.querySelector("#import-status").textContent.includes("torso"));
    await selectJSON(manifest);
    await page.click("#import-preview");
    await page.waitForFunction(()=>document.querySelector("#import-status").textContent.includes("Campus round-trip"));
    const canvas=page.locator("#import-pivot");
    await canvas.scrollIntoViewIfNeeded();
    const rect=await canvas.boundingBox();
    await page.mouse.move(rect.x+150,rect.y+100);
    await page.mouse.down();
    await page.mouse.move(rect.x+170,rect.y+125);
    await page.mouse.up();
    await page.fill("#import-x","1.2");
    await page.fill("#import-order","17");
    await page.click("#import-apply");
    await page.waitForFunction(()=>document.querySelector("#import-status").textContent.includes("Campus round-trip"));
    const [download]=await Promise.all([page.waitForEvent("download"),page.click("#import-export")]);
    const exported=JSON.parse(fs.readFileSync(await download.path()));
    assert.equal(exported.layers[0].scale[0],1.2);
    assert.equal(exported.layers[0].order,17);
    assert.notDeepEqual(exported.layers[0].pivot,manifest.layers[0].pivot);
    const before=await page.locator("#hybrid").evaluate(canvas=>canvas.toDataURL());
    await page.click("#import-clear");
    await selectJSON(exported);
    await page.click("#import-preview");
    await page.waitForFunction(()=>document.querySelector("#import-status").textContent.includes("Campus round-trip"));
    assert.equal(await page.locator("#hybrid").evaluate(canvas=>canvas.toDataURL()),before);
    await page.click("#import-batch");
    assert.equal(await page.locator("#import-results canvas").count(),actionCount);
    if(process.env.CEM_EDITOR_SCREENSHOT)
      await page.screenshot({path:process.env.CEM_EDITOR_SCREENSHOT,fullPage:true});
    assert.deepEqual(errors,[]);
    console.log("PASS: missing PNG and torso diagnostics, drag/scale/order export, pixel-identical reimport, state contact sheet");
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
