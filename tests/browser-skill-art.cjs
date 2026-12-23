const {chromium}=require('playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  try{
    const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,ignoreHTTPSErrors:true});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('response',r=>{if(r.status()>=400&&r.url().includes('/duel/'))errors.push(r.url())});
    await p.goto((process.env.CEM_TEST_URL||'http://localhost:3000')+'/training/?p1=xiang',{timeout:90000});
    await p.waitForFunction(()=>window.__cemEngine3?.camera.astra?.framed,null,{timeout:90000});
    await p.exposeFunction('saveShot',(name,data)=>{
      if(process.env.CEM_SKILL_SHOTS)fs.writeFileSync(process.env.CEM_SKILL_SHOTS+'/'+name+'.jpg',Buffer.from(data,'base64'));
    });
    const result=await p.evaluate(async baseline=>{
      const {GameLoop}=await import('/duel/ui/training/engine.mjs');
      const {camera,effects}=window.__cemEngine3,w=camera.astra,gl=w.renderer.getContext();
      // Drive the real engine at fixed ticks for reproducible contact sheets.
      window.requestAnimationFrame=()=>0;
      await new Promise(r=>setTimeout(r,350));
      const out=document.createElement('canvas');out.width=844;out.height=390;
      const ctx=out.getContext('2d');
      const timings={fu:[9,6,16],sheng:[6,6,22],xiang:[4,7,35],qi:[4,8,8],xuan:[8,16,9],chi:[10,6,10],min:[8,8,17],wei:[3,6,9],yun:[9,5,8]};
      let tested=0,maxCalls=0;
      for(const [id,frames] of Object.entries(timings)){
        for(const [i,key] of ['skill1','skill2','awaken'].entries()){
          const g=new GameLoop(id);
          g.players[1].x=680;
          await camera.preloadLineup(g.players,g.map);
          const draw=(n=1)=>camera.draw(g,null,1,n/60,null,effects);
          draw();await Promise.resolve();draw();
          let release;
          for(let tick=0;tick<105;tick++){
            const events=g.step({x:0,y:0,held:{[key]:tick===0}});
            w.events(events,g.players);
            if(events.some(e=>e.kind==='slash'&&e.move===key))release??=tick;
            if(tick===release+frames[i])break;
            if(tick%4===0)draw(4);
          }
          if(release===undefined)throw Error(id+' '+key+' not released');
          draw();
          ctx.drawImage(camera.gpuCanvas,0,0,844,390);
          ctx.drawImage(camera.overlay,0,0,844,390);
          if(!baseline){
            if(!w.specials?.visibleArt(id))throw Error(id+' '+key+' missing artwork');
            maxCalls=Math.max(maxCalls,w.specials.calls);
          }
          if(gl.getError())throw Error(id+' '+key+' GPU error');
          // Inspect the submitted frame before the asynchronous screenshot callback yields.
          await window.saveShot(id+'-'+key,out.toDataURL('image/jpeg',.89).split(',')[1]);
          tested++;
        }
      }
      if(baseline)return {tested};
      // Stress compositor with four simultaneous, independently simulated
      // ultimate snapshots. No artificial damage or timing in the game.
      const lineup=['fu','xiang','qi','wei'];
      const match=new GameLoop('fu',{mode:'free',lineup});
      await camera.preloadLineup(match.players,match.map);
      const projectiles=[];
      for(const [slot,id] of lineup.entries()){
        const g=new GameLoop(id);
        const f=g.players[0],d=slot%2?-1:1;
        f.x=480-d*130;f.y=slot<2?325:427;f.face=d;
        g.players[1].x=480+d*525;
        for(let n=0;n<[34,58,28,21][slot];n++)g.step({x:0,y:0,held:{awaken:!n}});
        if(f.moveKey!=='awaken')throw Error('missing cast '+id);
        match.players[slot]=Object.assign(f,{slot,team:slot});
        projectiles.push(...g.projectiles);
      }
      match.projectiles=projectiles;
      const render=()=>camera.draw(match,null,1,1/60,null,effects);
      render();await Promise.resolve();render();
      const art=w.specials;
      if(!lineup.every(id=>art.visibleArt(id))||art.calls>5||art.ink.n>=art.ink.max||gl.getError())throw Error('batch limit');
      const stressCalls=art.calls;
      for(const layer of [art.ink,...art.layers.values()]){
        const g=layer.mesh.geometry;
        for(const attr of Object.values(g.attributes)){
          if(!attr.array.subarray(0,layer.n*4*attr.itemSize).every(Number.isFinite))throw Error('invalid buffer');
        }
      }
      // Explicitly fail one atlas to exercise the legacy geometry path.
      art.layers.delete('r01');
      render();
      if(!w.live.items.spark.count||gl.getError())throw Error('fallback');
      return {tested,maxCalls,stressCalls};
    },process.env.CEM_BASELINE==='1');
    console.log(result);assert.equal(result.tested,27);assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
