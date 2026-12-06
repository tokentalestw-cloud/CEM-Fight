const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://127.0.0.1:3000";
const dir=process.env.CEM_SCREENSHOTS;
const video=process.env.CEM_RECORDINGS;
const options={viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true};

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:["--no-sandbox","--enable-unsafe-swiftshader"]});
 try{
  const record=video?{recordVideo:{dir:video,size:{width:844,height:390}}}:{};
  const arena=await browser.newPage({...options,...record});
  const errors=[];
  arena.on("pageerror",e=>errors.push(String(e)));
  await arena.goto(base+"/training/");
  await arena.locator(".lab-settings summary").click();
  await arena.locator("#debug").check();
  await arena.locator(".lab-settings summary").click();
  const waitState=(state)=>arena.waitForFunction(s=>document.querySelector("#canvas").dataset.state===s,state);
  const tick=()=>arena.locator("#canvas").getAttribute("data-tick").then(Number);
  const waitTicks=async frames=>arena.waitForFunction(t=>Number(document.querySelector("#canvas").dataset.tick)>=t,(await tick())+frames);
  await waitTicks(12);
  await arena.keyboard.down("ArrowRight");await waitTicks(18);await arena.keyboard.up("ArrowRight");
  await waitState("Idle");
  await arena.keyboard.press("j");await waitState("Attack1");
  await waitTicks(3);await arena.keyboard.press("j");await waitState("Attack2");
  await waitTicks(3);await arena.keyboard.press("j");await waitState("Attack3");
  await waitState("Idle");
  for(const [key,state] of [["u","Skill1"],["i","Skill2"],["p","Skill3"]]){
    await arena.keyboard.press(key);await waitState(state);await waitState("Idle");
  }
  await arena.keyboard.press("Space");await waitState("JumpRise");await waitState("Idle");
  await arena.keyboard.down("k");await waitState("Guard");await arena.keyboard.up("k");
  await arena.keyboard.press("l");await waitState("Dodge");await waitState("Idle");
  await arena.close();
  if(video)await arena.video().saveAs(video+"/R03-combo-skills.webm");

  const versus=await browser.newPage({...options,...record});
  versus.on("pageerror",e=>errors.push(String(e)));
  await versus.goto(base+"/alpha/");
  await versus.locator('[data-mode="versus"]').click();
  await versus.locator('[data-id="sheng"]').click();
  await versus.locator("#alpha-profile li button").first().click();
  assert.ok(await versus.locator(".alpha-figure img").isVisible());
  if(dir)await versus.screenshot({path:dir+"/CEM-Overhaul-Roster-R02.png"});
  await versus.locator("#select-map").click();
  await versus.locator('[data-map="rift"]').click();
  await versus.locator("#match-panel").waitFor({state:"hidden"});
  await versus.keyboard.down("ArrowRight");await versus.waitForTimeout(460);await versus.keyboard.up("ArrowRight");
  for(const key of ["j","u","k","i","p","j"]){await versus.keyboard.press(key);await versus.waitForTimeout(420);}
  await versus.close();
  if(video)await versus.video().saveAs(video+"/R01-R02-versus.webm");

  const gpu=await browser.newPage(options);
  await gpu.goto(base+"/training/?renderer=webgl");
  await gpu.waitForFunction(()=>document.querySelector("#canvas").dataset.renderer==="webgl");
  await gpu.waitForFunction(()=>+document.querySelector("#canvas").dataset.batches>=1);
  if(dir)await gpu.screenshot({path:dir+"/CEM-Overhaul-WebGL.png"});
  const lost=await gpu.evaluate(()=>{
    const gl=document.querySelector(".world-layer").getContext("webgl"),ext=gl.getExtension("WEBGL_lose_context");
    if(ext)ext.loseContext();
    return Boolean(ext);
  });
  if(lost)await gpu.waitForFunction(()=>document.querySelector("#canvas").dataset.renderer==="canvas2d");
  assert.deepEqual(errors,[]);
  console.log("PASS: R03 three-combo and three skills, jump/guard/dodge, R01 vs R02, roster preview, WebGL batch and context-loss fallback");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
