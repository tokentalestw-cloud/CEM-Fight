const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3000";
const mixed=process.env.CEM_BENCH_MIXED==="1";
const rig=process.env.CEM_TEST_RIG==="1";
const variant=process.env.CEM_RIG_VARIANT||"baseline";
const fixed=process.env.CEM_RIG_FIXED!=="0";
const renderer=variant==="gpu"?"webgl":"canvas2d";
const profile=process.env.CEM_BENCH_PROFILE==="1";
const actors=Number(process.env.CEM_BENCH_ACTORS||0);
const duration=Number(process.env.CEM_BENCH_SECONDS||300)*1000;
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--enable-precise-memory-info",...(renderer==="webgl"?["--use-angle=swiftshader","--enable-unsafe-swiftshader"]:[])]});
  try{
    for(const [mode,count] of [["versus",2],["free",4]]){
      if(actors&&count!==actors)continue;
      const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true});
      const errors=[];
      page.on("pageerror",error=>errors.push(error.message));
      await page.goto(base+"/alpha/?renderer="+renderer+"&rigLab="+variant);
      await page.locator('[data-mode="'+mode+'"]').click();
      await page.locator('[data-id="xiang"]').click();
      await page.locator("#select-map").click();
      await page.locator('[data-map="lawn"]').click();
      await page.waitForFunction(expected=>window.__cemEngine3?.game.players.length===expected,count);
      if(rig){
        await page.evaluate(async ({count,mixed})=>{
          const {camera,game}=window.__cemEngine3;
          const [{GameLoop},{setupDuelSkins}]=await Promise.all([
            import("/duel/ui/training/engine.mjs"),import("/duel/ui/rig-review/duel-skins.mjs")
          ]);
          const lineup=mixed?["xiang","fu","sheng","qi"].slice(0,count):Array.from({length:count},(_,i)=>i%2?"fu":"xiang");
          game.players=new GameLoop("xiang",{lineup,mode:count===2?"versus":"free"}).players;
          const update=await setupDuelSkins(camera);
          const switchOutfits=variant=>{
            for(const fighter of game.players){
              fighter.cosmetics=["sheng","qi"].includes(fighter.id)?
                {skin:fighter.id+(variant?"-alt":"-field"),weapon:fighter.id+"-equipment",accessory:"default"}:
                fighter.id==="fu"?
                {skin:variant?"fu-rescue":"fu-field",weapon:"fu-unarmed",accessory:"default"}:
                {skin:variant?"adventure":"campus",weapon:variant?"iron":"energy",accessory:variant?"pin":"default"};
            }
            update(game.players);
          };
          switchOutfits(false);
          const review=camera.reviewSprite;
          let actors=0;
          camera.reviewSprite=function(...args){
            const command=review.apply(this,args);
            if(command?.transient)actors++;
            return command;
          };
          const draw=camera.draw;
          window.rigMetrics={actors:0,allFrames:0,fullFrames:0,lowActors:count,switches:0,casts:0,renderers:{}};
          camera.draw=function(...args){
            actors=0;
            const result=draw.apply(this,args);
            const m=window.rigMetrics;
            m.actors=actors;
            if(window.benchmark){
              m.allFrames++;
              const fixed=process.env.CEM_RIG_FIXED!=="0";
const renderer=camera.canvas.dataset.renderer;
              m.renderers[renderer]=(m.renderers[renderer]??0)+1;
              if(actors===count)m.fullFrames++;
              m.lowActors=Math.min(m.lowActors,actors);
            }
            return result;
          };
          window.applyOutfit=variant=>{
            switchOutfits(variant);
            window.rigMetrics.switches++;
          };
        },{count,mixed});
        await page.waitForFunction(count=>window.rigMetrics.actors===count,count);
      }
      await page.evaluate(fixed=>{
        const env=window.__cemEngine3;
        if(fixed){
          env.camera.observeFrame=()=>{};
          env.camera.resolutionScale=1;
          env.camera.resize();
        }
        const result=window.benchmark={frames:[],initialTick:env.game.tick,initialHeap:performance.memory.usedJSHeapSize};
        const step=env.game.step;
        env.game.step=function(...args){
          const rig=window.rigMetrics;
          if(rig&&this.tick%180===35){
            for(const fighter of this.players){
              fighter.energy=fighter.maxEnergy;
              fighter.cooldown.awaken=0;
              fighter.queued.set("awaken",this.tick+8);
            }
          }
          // Keep this controlled load scenario active through the full sampling interval.
          for(const fighter of this.players)fighter.hp=fighter.maxHp;
          const previous=rig?this.players.map(f=>f.moveKey):null;
          const events=step.apply(this,args);
          if(rig)rig.casts+=this.players.filter((f,i)=>f.moveKey==="awaken"&&previous[i]!=="awaken").length;
          return events;
        };
        let last;
        requestAnimationFrame(function sample(now){
          if(last!==undefined)result.frames.push(now-last);
          last=now;
          requestAnimationFrame(sample);
        });
      },fixed);
      const protocol=profile?await page.context().newCDPSession(page):null;
      if(protocol){
        await page.evaluate(()=>{
          const metrics=window.cemDrawSamples={};
          const time=(label,call)=>{
            const start=performance.now();
            try{return call();}
            finally{
              const result=metrics[label]??={calls:0,ms:0};
              result.calls++;
              result.ms+=performance.now()-start;
            }
          };
          const {camera,effects}=window.__cemEngine3;
          for(const method of ["draw","drawFloor","drawCinematicBackdrop"]){
            const original=effects[method];
            effects[method]=function(...args){return time("vfx."+method,()=>original.apply(this,args));};
          }
          const stats=CanvasRenderingContext2D.prototype;
          for(const method of ["drawImage","clip"]){
            const original=stats[method];
            stats[method]=function(...args){
              const target=this.canvas===camera.canvas?"stage":
                this.canvas===camera.foreground?.canvas?"foreground":
                this.canvas.width===1024&&this.canvas.height===640?"rig":"other";
              const label=target+"."+method;
              if(method==="drawImage"){
                const image=args[0];
                const width=args.length===9?args[7]:args.length===5?args[3]:image.width;
                const height=args.length===9?args[8]:args.length===5?args[4]:image.height;
                const matrix=this.getTransform();
                const result=metrics[label]??={calls:0,ms:0};
                result.estimatedDestinationPixels=(result.estimatedDestinationPixels??0)+
                  Math.abs((matrix.a*matrix.d-matrix.b*matrix.c)*width*height);
              }
              return time(label,()=>original.apply(this,args));
            };
          }
          const decode=HTMLImageElement.prototype.decode;
          HTMLImageElement.prototype.decode=function(){
            const start=performance.now();
            return decode.call(this).finally(()=>{
              const result=metrics["image.decodeLatency"]??={calls:0,ms:0};
              result.calls++;
              result.ms+=performance.now()-start;
            });
          };
        });
        await protocol.send("Profiler.enable");
        await protocol.send("Profiler.setSamplingInterval",{interval:1000});
        await protocol.send("Profiler.start");
      }
      const began=Date.now();
      let i=0;
      const keys=["d","j","u","a","Space","i","k","j"];
      while(Date.now()-began<duration){
        if(rig&&i%32===0)await page.evaluate(variant=>window.applyOutfit(variant),Boolean((i/32)%2));
        const key=keys[i++%keys.length];
        await page.keyboard.down(key);
        await page.waitForTimeout(150);
        await page.keyboard.up(key);
      }
      let cpuSamples;
      if(protocol){
        const {profile:cpu}=await protocol.send("Profiler.stop");
        const hits=new Map();
        for(const {callFrame,hitCount} of cpu.nodes){
          if(!hitCount)continue;
          const label=(callFrame.functionName||"(anonymous)")+" "+callFrame.url.split("/").at(-1);
          hits.set(label,(hits.get(label)??0)+hitCount);
        }
        cpuSamples=[...hits].sort((a,b)=>b[1]-a[1]).slice(0,36);
      }
      const result=await page.evaluate(()=>{
        const {camera,game}=window.__cemEngine3;
        const graphics=camera.gpu?.gl;
        const extension=graphics?.getExtension("WEBGL_debug_renderer_info");
        const graphicsDevice=extension?graphics.getParameter(extension.UNMASKED_RENDERER_WEBGL):null;
        const {frames,initialTick,initialHeap}=window.benchmark;
        const textures=[...new Set(camera.prepare(game.players))].filter(image=>image.complete);
        const sorted=frames.slice().sort((a,b)=>a-b);
        const percentile=p=>sorted[Math.ceil(sorted.length*p)-1];
        return {renderer:camera.canvas.dataset.renderer,graphicsDevice,canvas:[camera.canvas.width,camera.canvas.height],resolutionScale:camera.resolutionScale, fps:1000*frames.length/frames.reduce((a,b)=>a+b,0),
          p95:percentile(.95),p99:percentile(.99),over33:frames.filter(ms=>ms>33.34).length,
          initialHeap,finalHeap:performance.memory.usedJSHeapSize,
          loadedAtlasBytes:textures.reduce((sum,image)=>sum+image.naturalWidth*image.naturalHeight*4,0),
          lineup:game.players.map(fighter=>fighter.id),ticks:game.tick-initialTick,rig:window.rigMetrics,rigResources:camera.reviewRigResources?.(),drawSamples:window.cemDrawSamples};
      });
      console.log(JSON.stringify({variant,fixed,count,seconds:(Date.now()-began)/1000,...result,cpuSamples}));
      assert.deepEqual(errors,[]);
      assert.equal(result.renderer,renderer);
      assert.ok(result.ticks>duration*.045,JSON.stringify(result));
      if(rig)assert.equal(result.rig.renderers[renderer],result.rig.allFrames,JSON.stringify(result));
      if(rig)assert.ok(result.rig.fullFrames>0&&result.rig.switches>0&&result.rig.casts>0,JSON.stringify(result));

      await page.close();
    }
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
