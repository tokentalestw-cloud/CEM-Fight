const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3000";
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,reducedMotion:"reduce"});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base+"/duel/ui/rig-review/visual-check.html");
  await page.waitForFunction(()=>[...document.querySelectorAll("video")].every(v=>v.readyState>=1));
  await page.tap("#next");
  await page.waitForFunction(()=>[...document.querySelectorAll("video")].every(v=>v.currentTime>0&&!v.seeking));
  await page.tap("#back");
  await page.waitForFunction(()=>[...document.querySelectorAll("video")].every(v=>v.currentTime<1/30&&!v.seeking));
  await page.tap("#slow");await page.tap("#play");
  await page.waitForFunction(()=>[...document.querySelectorAll("video")].every(v=>!v.paused&&v.playbackRate===.25));
  await page.tap("#pause");await page.tap("#normal");
  await page.waitForFunction(()=>[...document.querySelectorAll("video")].every(v=>v.paused&&v.playbackRate===1));
  await page.locator("#clip").selectOption("character-motion");
  await page.waitForFunction(()=>[...document.querySelectorAll("video")].every(v=>v.readyState>=1&&v.currentSrc.includes("character-motion")));
  await page.tap("#next");
  await page.waitForFunction(()=>[...document.querySelectorAll("video")].every(v=>v.currentTime>0&&!v.seeking));
  await page.goto(base+"/training/?r03rig=1");
  await page.waitForFunction(()=>window.__cemEngine3?.camera?.reviewSkinStats);
  assert.equal(await page.locator("#hit-flash").isChecked(),false);
  assert.equal(await page.locator("#shake").isChecked(),false);
  await page.tap(".lab-settings summary");
  await page.locator("#hit-flash").check();
  assert.equal(await page.evaluate(()=>window.__cemEngine3.camera.hitFlashEnabled),true);
  assert.deepEqual(errors,[]);
  console.log("PASS synchronized video playback, both speeds, frame stepping, reduced-motion defaults and flash override");
 } finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
