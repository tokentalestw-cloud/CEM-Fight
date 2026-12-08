const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://127.0.0.1:3000";

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--enable-precise-memory-info"]});
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true});
  await page.goto(base+"/training/?r03rig=1&renderer=canvas2d");
  await page.waitForFunction(()=>window.__cemEngine3?.camera.reviewSkinStats?.()?.ids);
  await page.evaluate(()=>document.querySelector("#rig-enable").checked=true);
  for(const name of ["original","campus","adventure"]){
   const began=await page.evaluate(name=>{
     const select=document.querySelector("#rig-skin");
     select.value=name;select.dispatchEvent(new Event("change"));
     return performance.now();
   },name);
   await page.waitForFunction(name=>window.__cemEngine3.camera.reviewSkinStats?.()?.ids?.[0]===name,name);
   const ms=await page.evaluate(began=>performance.now()-began,began);
   const result=await page.evaluate(async()=>{
    const {camera,game,input}=window.__cemEngine3;
    input.read=()=>{
     const phase=game.tick%125;
     return {x:phase<70?(Math.floor(game.tick/125)%2===0?1:-1):0,y:0,held:{run:phase>=25&&phase<70},
       pressed:new Set(phase===90?["attack"]:[])};
    };
    const intervals=[],draw=[];
    const previous=camera.draw;
    camera.draw=function(...args){
      const t=performance.now();previous.apply(this,args);draw.push(performance.now()-t);
    };
    const begin=performance.now(),heapStart=performance.memory.usedJSHeapSize;
    let last=begin;
    await new Promise(resolve=>requestAnimationFrame(function sample(now){
      intervals.push(now-last);last=now;
      if(now-begin<10000)requestAnimationFrame(sample);else resolve();
    }));
    camera.draw=previous;
    const p95=a=>a.sort((x,y)=>x-y)[Math.ceil(a.length*.95)-1];
    return {...camera.reviewSkinStats(),fps:intervals.length*1000/(last-begin),p95:p95(intervals),
      drawP95:p95(draw),heapStart,heapEnd:performance.memory.usedJSHeapSize};
   });
   assert.ok(result.retainedBytes<=6*1024*1024);
   console.log(JSON.stringify({name,ms,...result}));
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
