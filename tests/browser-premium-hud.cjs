const assert=require("node:assert/strict");
const fs=require("node:fs");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3000";
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(()=>{
    const original=CanvasRenderingContext2D.prototype.fillText;
    window.hudText=new Set();
    CanvasRenderingContext2D.prototype.fillText=function(text,...args){
      if(window.hudText.size<3000)window.hudText.add(String(text));
      return original.call(this,text,...args);
    };
    try{localStorage.setItem("cem.ch1.cleared","true")}catch{}
  });
  const waitText=(text)=>page.waitForFunction(text=>[...window.hudText].some(s=>s.includes(text)),text);
  const capture=async name=>{if(process.env.CEM_HUD_SCREENSHOTS){fs.mkdirSync(process.env.CEM_HUD_SCREENSHOTS,{recursive:true});await page.screenshot({path:process.env.CEM_HUD_SCREENSHOTS+"/"+name+".png"});}};
  await page.goto(base+"/training/?p1=fu");
  await page.waitForFunction(()=>window.__cemEngine3?.game.players[0]?.id==="fu");
  await waitText("氣 ");
  await waitText("大絕就緒");
  await page.evaluate(()=>{const f=window.__cemEngine3.game.players[0];f.immobilizedUntil=window.__cemEngine3.game.tick+180;window.hudText.clear();});
  await waitText("束縛");
  await capture("player-bind");
  for(const [chapter,expect] of [[1,"HY · 電化學首領"],[2,"天晶總裁 · Zephyr-X"]]){
   await page.goto(base+"/solo/?chapter="+chapter+"&stage=5&betaDebug=1");
   await page.click('#campaign-fighters [data-fighter="xiang"]');
   await page.click("#campaign-confirm");
   await page.tap("#create");
   if(chapter===1)await page.tap("#talk-skip");
   await page.waitForFunction(ch=>window.__cemEngine3?.game.chapter===ch&&window.__cemEngine3.game.soloStageIndex===5,chapter);
   await waitText(expect);
   await capture("boss-chapter-"+chapter);
   for(const [width,height] of [[667,375],[844,390],[932,430]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>window.hudText.clear());
    await waitText(expect);
   }
  }
  assert.deepEqual(errors,[]);
  console.log("PASS: actual player energy/ultimate/bind HUD and both boss HUDs on three landscape sizes");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
