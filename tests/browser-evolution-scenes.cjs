const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const assert=require("node:assert/strict");
const base=process.env.CEM_TEST_URL||"http://127.0.0.1:3000";
const art=process.env.CEM_ARTIFACTS;
const video=process.env.CEM_VIDEO_DIR;
const renderer=process.env.CEM_RENDERER;
const query=renderer?"?renderer="+renderer:"";
const seconds=Number(process.env.CEM_BENCH_SECONDS||10);

(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--enable-precise-memory-info",...(renderer==="webgl"?["--use-angle=swiftshader","--enable-unsafe-swiftshader"]:[])]});
try{
 for(const scenario of ["C","D","layout"]){
  const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true,
   ...(video&&scenario==="C"?{recordVideo:{dir:video,size:{width:844,height:390}}}:{})});
  const errors=[];
  page.on("pageerror",e=>{if(!errors.length)console.error(e.message);errors.push(e.message);});
  if(scenario==="layout"){
   await page.goto(base+"/training/");
   await page.locator(".lab-settings summary").click();
   await page.selectOption("#quality","2.5");
   await page.locator('[data-touch-setting="buttonSize"]').evaluate(el=>{
    el.value="115";el.dispatchEvent(new Event("input"));el.dispatchEvent(new Event("change"));
   });
   await page.reload();
   assert.equal(await page.locator("#quality").inputValue(),"2.5");
   assert.equal(await page.locator("#touch").evaluate(el=>el.style.getPropertyValue("--cem-action-size")),"1.15");
   await page.goto(base+"/solo/"+query);
   assert.equal(await page.locator("#touch").evaluate(el=>el.style.getPropertyValue("--cem-action-size")),"1.15");
   console.log("PASS extreme quality and persisted controls from training into campaign");
   await page.close();continue;
  }
  const start=Date.now();
  if(scenario==="C"){
   await page.goto(base+"/alpha/"+query);
   await page.locator('[data-mode="free"]').click();await page.locator("#select-map").click();
   await page.locator('[data-map="delta"]').click();
  }else{
   await page.goto(base+"/solo/"+query);await page.click("#campaign-confirm");
   await page.click("#create");await page.click("#talk-skip");
   await page.waitForFunction(()=>window.__cemEngine3?.game?.tick>5);
   await page.evaluate(()=>window.__cemEngine3.game._spawnSoloStage(4));
  }
  await page.waitForFunction(()=>window.__cemEngine3?.game?.tick>10);
  const loadMs=Date.now()-start;
  await page.evaluate(({scenario,profile})=>{
   const env=window.__cemEngine3;
   if(scenario==="C"){
    for(const [i,f] of env.game.players.entries()){
     Object.assign(f,{x:210+i*177,y:375,z:0,state:"Idle",move:null,energy:f.maxEnergy,cooldown:{skill1:0,skill2:0,awaken:0}});
     f.queued.set("awaken",9);
    }
   }
   window.evo={frames:[],particles:0,casts:new Set(),startHeap:performance.memory.usedJSHeapSize};
   if(profile){
    window.evo.draw=[];
    const original=env.camera.draw;
    env.camera.draw=function(...args){
     const began=performance.now();
     const result=original.apply(this,args);
     window.evo.draw.push(performance.now()-began);
     return result;
    };
   }
   let last=performance.now();
   requestAnimationFrame(function sample(now){
    window.evo.frames.push(now-last);last=now;
    window.evo.particles=Math.max(window.evo.particles,env.effects.pools.particles.count);
    for(const f of env.game.players)if(f.moveKey==="awaken"&&f.move)window.evo.casts.add(f.slot);
    requestAnimationFrame(sample);
   });
  },{scenario,profile:process.env.CEM_PROFILE_DRAW==="1"});
  if(scenario==="C"){
   await page.waitForFunction(()=>window.evo.casts.size===4);
   await page.waitForTimeout(240);
   if(art)await page.screenshot({path:art+"/four-cast.png"});
  }else{
   assert.equal(await page.evaluate(()=>window.__cemEngine3.game.players.length),5);
   if(art)await page.screenshot({path:art+"/crowd.png"});
  }
  const began=Date.now();
  let i=0;
  while(Date.now()-began<seconds*1000){
   const key=["d","j","i","Space","a","u","p","l"][i++%8];
   await page.keyboard.down(key);await page.waitForTimeout(108);await page.keyboard.up(key);
  }
  const result=await page.evaluate(()=>{
   const {frames,particles,casts,startHeap}=window.evo, all=frames.slice(2).sort((a,b)=>a-b);
   const avg=all.reduce((a,b)=>a+b,0)/all.length;
   const canvas=window.__cemEngine3.camera.canvas;
   const atlasImages=window.__cemEngine3.camera?.prepare?.(window.__cemEngine3.game.players)??[];
   const atlasBytes=[...new Set(atlasImages)].reduce((n,img)=>n+img.naturalWidth*img.naturalHeight*4,0);
   const draw=window.evo.draw?.sort((a,b)=>a-b);
   const drawProfile=draw?.length?{avg:draw.reduce((a,b)=>a+b,0)/draw.length,
    p95:draw[Math.ceil(draw.length*.95)-1],max:draw.at(-1)}:undefined;
   return {drawProfile,renderer:canvas.dataset.renderer,atlasBytes,over33ms:all.filter(t=>t>33.34).length,fps:1000/avg,avgMs:avg,p95Ms:all[Math.ceil(all.length*.95)-1],particles,casts:casts.size,
    startHeap,endHeap:performance.memory.usedJSHeapSize};
  });
  assert.deepEqual(errors,[]);
  if(renderer)assert.equal(result.renderer,renderer);
  console.log(JSON.stringify({scenario,loadMs,...result}));
  await page.close();
  if(video&&scenario==="C")await page.video().saveAs(video+"/combat.webm");
 }
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
