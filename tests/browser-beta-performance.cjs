const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const assert=require("node:assert/strict");
const base=process.env.CEM_TEST_URL||"http://127.0.0.1:3118";
const seconds=Number(process.env.CEM_BENCH_SECONDS||45);

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--enable-precise-memory-info"]});
 try{
  for (const [mode,quality] of [["versus","1"],["free","2"]]){
   const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2,ignoreHTTPSErrors:true});
   const errors=[];p.on("pageerror",x=>errors.push(x.message));
   await p.goto(base+"/alpha/");
   await p.evaluate(()=>{window.startedSetup=performance.now();});
   await p.locator(`[data-mode=${mode}]`).click();await p.locator('[data-id="xiang"]').click();
   await p.locator("#select-map").click();await p.locator('[data-map="lawn"]').click();
   await p.waitForFunction(()=>window.__cemEngine3?.game?.tick>=8);
   const load=await p.evaluate(()=>performance.now()-window.startedSetup);
   await p.locator("#pause").click();await p.locator(".lab-settings summary").click();
   await p.selectOption("#quality",quality);await p.locator(".lab-settings summary").click();await p.locator("#resume").click();
   await p.evaluate(()=>{
    const g=window.__cemEngine3.game;
    // Keep the same four fighters alive to exercise render and combat for a fixed interval.
    for(const f of g.players){f.hp=5000;f.maxHp=5000;}
    window.frameStats=[];window.startHeap=performance.memory?.usedJSHeapSize;
    let last=performance.now();
    requestAnimationFrame(function take(t){window.frameStats.push(t-last);last=t;requestAnimationFrame(take);});
   });
   const start=Date.now();
   const actions=["d","j","i","Space","k","a","u","l","p","d"];
   let i=0;
   while(Date.now()-start<seconds*1000){
    const key=actions[i++%actions.length];
    await p.keyboard.down(key);await p.waitForTimeout(95);await p.keyboard.up(key);await p.waitForTimeout(76);
   }
   const sample=await p.evaluate(()=>{
    const frames=window.frameStats.slice(2);const avg=frames.reduce((a,b)=>a+b,0)/frames.length;
    const p95=[...frames].sort((a,b)=>a-b)[Math.ceil(frames.length*.95)-1];
    const resources=performance.getEntriesByType("resource").filter(r=>r.name.includes("/duel/art/"));
    return {frames:frames.length,fps:1000/avg,avgMs:avg,p95Ms:p95,over33ms:frames.filter(t=>t>33.34).length,
      heapStart:window.startHeap,heapEnd:performance.memory?.usedJSHeapSize,assetCount:resources.length,
      assetsSlowestMs:Math.max(0,...resources.map(r=>r.duration)),renderer:document.querySelector("#canvas").dataset.renderer};
   });
   assert.deepEqual(errors,[]);console.log(JSON.stringify({mode,quality,loadMs:load,seconds:(Date.now()-start)/1000,...sample}));
   await p.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
