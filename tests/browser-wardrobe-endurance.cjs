const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3000";
const rig=process.env.CEM_TEST_RIG==="1";
const actors=Number(process.env.CEM_BENCH_ACTORS||0);
const qualityMode=process.env.CEM_BAKE_QUALITY||"live";
const variant=process.env.CEM_INTEGRATION_VARIANT||"baseline";
const flags=(["crop","combined"].includes(variant)?"&rigCrop=1":"")+
  (["background","combined"].includes(variant)?"&staticBackground=1":"");
const duration=Number(process.env.CEM_BENCH_SECONDS||300)*1000;
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--enable-precise-memory-info"]});
  try{
    for(const [mode,count] of [["versus",2],["free",4]]){
      if(actors&&count!==actors)continue;
      const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true});
      const errors=[];
      page.on("pageerror",error=>errors.push(error.message));
      await page.goto(base+"/alpha/?renderer=canvas2d"+flags+"&rigMode="+qualityMode+(process.env.CEM_OFFLINE_PILOT?"&offlinePilot=1":""));
      await page.locator('[data-mode="'+mode+'"]').click();
      await page.locator('[data-id="xiang"]').click();
      await page.locator("#select-map").click();
      await page.locator('[data-map="lawn"]').click();
      await page.waitForFunction(expected=>window.__cemEngine3?.game.players.length===expected,count);
      if(rig){
        await page.evaluate(async ({count,qualityMode})=>{
          const {camera,game}=window.__cemEngine3;
          const [{GameLoop},{setupDuelSkins},{readSkinCatalog}]=await Promise.all([
            import("/duel/ui/training/engine.mjs"),import("/duel/ui/rig-review/duel-skins.mjs"),import("/duel/ui/rig-review/skins.mjs")
          ]);
          const lineup=location.search.includes("offlinePilot=1")?(count===2?["fu","xiang"]:["fu","xiang","fu","xiang"]):count===2?["min","wei"]:["fu","xiang","min","wei"];
          const catalogs=await Promise.all(lineup.map(id=>readSkinCatalog(id)));
          game.players=new GameLoop("xiang",{lineup,mode:count===2?"versus":"free"}).players;
          const update=qualityMode==="atlas"?()=>{}:await setupDuelSkins(camera);
          const switchOutfits=variant=>{
            game.players.forEach((fighter,i)=>{
              const choices=catalogs[i];
              fighter.cosmetics=Object.fromEntries(Object.entries(choices).map(([kind,ids])=>[kind,ids[variant?ids.length-1:0]]));
            });
            update(game.players);
          };
          switchOutfits(false);
          const review=camera.reviewSprite??(()=>null);
          let actors=0;
          camera.reviewSprite=function(...args){
            const command=review.apply(this,args);
            const metrics=window.rigMetrics;
            if(metrics&&window.benchmark){
              if(command?.offline)metrics.offlineCommands++;
              else if(command?.baked)metrics.bakedCommands++;
              else if(command?.transient)metrics.liveCommands++;
              else metrics.atlasCommands++;
            }
            if(command){
              actors++;
              const metrics=window.rigMetrics;
              if(metrics&&window.benchmark){
                const src=command.srcRect;
                metrics.sourcePixels+=src?src.w*src.h:command.image.width*command.image.height;
                if(src)metrics.croppedCommands++;
              }
            }
            return command;
          };
          camera.observeFrame=()=>{};camera.resolutionScale=1;camera.resize();
          const draw=camera.draw;
          window.rigMetrics={actors:0,allFrames:0,fullFrames:0,lowActors:count,switches:0,casts:0,sourcePixels:0,croppedCommands:0,offlineCommands:0,bakedCommands:0,liveCommands:0,atlasCommands:0};
          camera.draw=function(...args){
            actors=0;
            const result=draw.apply(this,args);
            const m=window.rigMetrics;
            m.actors=actors;
            if(window.benchmark){
              m.allFrames++;
              if(actors===count)m.fullFrames++;
              m.lowActors=Math.min(m.lowActors,actors);
            }
            return result;
          };
          window.applyOutfit=variant=>{
            switchOutfits(variant);
            window.rigMetrics.switches++;
          };
        },{count,qualityMode});
        if(qualityMode!=="atlas")await page.waitForFunction(count=>window.rigMetrics.actors===count,count);
        if(qualityMode==="offline")await page.waitForFunction(count=>{
          const resources=window.__cemEngine3.camera.reviewRigResources();
          return resources.length===count&&resources.every(({offline})=>offline?.bytes>0);
        },count);
        if(qualityMode==="baked")await page.waitForFunction(count=>{
          const resources=window.__cemEngine3.camera.reviewRigResources();
          return resources.length===count&&resources.every(({bake})=>["ready","budget"].includes(bake?.state));
        },count);
      }
      await page.evaluate(()=>{
        const env=window.__cemEngine3;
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
      });
      const began=Date.now();
      let i=0;
      const keys=["d","j","u","a","Space","i","k","j"];
      while(Date.now()-began<duration){
        if(rig&&i%32===0)await page.evaluate(variant=>window.applyOutfit(variant),!process.env.CEM_OFFLINE_PILOT&&Boolean((i/32)%2));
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
        return {renderer:camera.canvas.dataset.renderer,canvas:[camera.canvas.width,camera.canvas.height],backgroundLayer:!!camera.staticBackgroundImage, fps:1000*frames.length/frames.reduce((a,b)=>a+b,0),
          p95:percentile(.95),p99:percentile(.99),over33:frames.filter(ms=>ms>33.34).length,
          initialHeap,finalHeap:performance.memory.usedJSHeapSize,
          loadedAtlasBytes:textures.reduce((sum,image)=>sum+image.naturalWidth*image.naturalHeight*4,0),
          ticks:game.tick-initialTick,rig:window.rigMetrics,rigResources:camera.reviewRigResources?.()};
      });
      console.log(JSON.stringify({variant,qualityMode,count,seconds:(Date.now()-began)/1000,...result}));
      assert.deepEqual(errors,[]);
      assert.equal(result.renderer,"canvas2d");
      assert.ok(result.ticks>(process.env.CEM_OFFLINE_PILOT?0:duration*.045),JSON.stringify(result));
      if(rig&&!process.env.CEM_OFFLINE_PILOT)assert.ok((qualityMode==="atlas"||result.rig.fullFrames>0)&&result.rig.switches>0&&result.rig.casts>0,JSON.stringify(result));

      await page.close();
    }
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
