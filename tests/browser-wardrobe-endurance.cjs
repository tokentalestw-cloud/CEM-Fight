const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3000";
const duration=Number(process.env.CEM_BENCH_SECONDS||300)*1000;
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--enable-precise-memory-info"]});
  try{
    for(const [mode,count] of [["versus",2],["free",4]]){
      const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true});
      const errors=[];
      page.on("pageerror",error=>errors.push(error.message));
      await page.goto(base+"/alpha/?renderer=canvas2d");
      await page.locator('[data-mode="'+mode+'"]').click();
      await page.locator('[data-id="xiang"]').click();
      await page.locator("#select-map").click();
      await page.locator('[data-map="lawn"]').click();
      await page.waitForFunction(expected=>window.__cemEngine3?.game.players.length===expected,count);
      await page.evaluate(()=>{
        const env=window.__cemEngine3;
        const result=window.benchmark={frames:[],initialTick:env.game.tick,initialHeap:performance.memory.usedJSHeapSize};
        const step=env.game.step;
        env.game.step=function(...args){
          // Keep this controlled load scenario active through the full sampling interval.
          for(const fighter of this.players)fighter.hp=fighter.maxHp;
          return step.apply(this,args);
        };
        let last;
        requestAnimationFrame(function sample(now){
          if(last!==undefined)result.frames.push(now-last);
          last=now;
          requestAnimationFrame(sample);
        });
      });
      const began=Date.now();
      let i=0;
      const keys=["d","j","u","a","Space","i","k","j"];
      while(Date.now()-began<duration){
        const key=keys[i++%keys.length];
        await page.keyboard.down(key);
        await page.waitForTimeout(150);
        await page.keyboard.up(key);
      }
      const result=await page.evaluate(()=>{
        const {camera,game}=window.__cemEngine3;
        const {frames,initialTick,initialHeap}=window.benchmark;
        const textures=[...new Set(camera.prepare(game.players))].filter(image=>image.complete);
        const sorted=frames.slice().sort((a,b)=>a-b);
        const percentile=p=>sorted[Math.ceil(sorted.length*p)-1];
        return {renderer:camera.canvas.dataset.renderer, fps:1000*frames.length/frames.reduce((a,b)=>a+b,0),
          p95:percentile(.95),p99:percentile(.99),over33:frames.filter(ms=>ms>33.34).length,
          initialHeap,finalHeap:performance.memory.usedJSHeapSize,
          loadedAtlasBytes:textures.reduce((sum,image)=>sum+image.naturalWidth*image.naturalHeight*4,0),
          ticks:game.tick-initialTick};
      });
      assert.deepEqual(errors,[]);
      assert.equal(result.renderer,"canvas2d");
      assert.ok(result.ticks>duration*.045,JSON.stringify(result));
      console.log(JSON.stringify({count,seconds:(Date.now()-began)/1000,...result}));
      await page.close();
    }
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
