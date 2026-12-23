// Run against deployment/server.py. CEM_SHOTS is an optional evidence directory.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,ignoreHTTPSErrors:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400&&r.url().includes('/duel/'))errors.push(r.url())});
    await page.goto((process.env.CEM_TEST_URL||'http://localhost:3100')+'/training/?p1=xiang',{timeout:90000});
    await page.waitForFunction(()=>window.__cemEngine3?.camera.astra?.framed,null,{timeout:90000});
    const shots=await page.evaluate(async()=>{
      const {GameLoop}=await import('/duel/ui/training/engine.mjs');
      const {camera,effects}=window.__cemEngine3,w=camera.astra;
      if(!w.tactical||w.camera.fov!==36)throw Error('new view is not active');
      window.requestAnimationFrame=()=>0;
      await new Promise(r=>setTimeout(r,250));
      const canvas=document.createElement('canvas');canvas.width=844;canvas.height=390;
      const ctx=canvas.getContext('2d'),images={};
      const inspect=(g,name)=>{
        camera.draw(g,null,1,1/60,null,effects);
        const gl=w.renderer.getContext();
        if(gl.getError()||gl.isContextLost()||w.specials.ink.n>=w.specials.ink.max)throw Error(name);
        if(!w.framed||w.pitch<.77||w.camera.fov!==36)throw Error('lost angle '+name);
        ctx.drawImage(camera.gpuCanvas,0,0,844,390);
        ctx.drawImage(camera.overlay,0,0,844,390);
        images[name]=canvas.toDataURL('image/jpeg',.89).split(',')[1];
      };
      for(const [i,[id,time,map]] of [
        ['xiang',0,'ch4_stage01'],['fu',16,'lawn'],['xiang',35,'ch4_stage01'],
        ['qi',8,'plum'],['yun',0,'ch3_stage06'],['min',11,'ch2_stage01']
      ].entries()){
        const g=new GameLoop(id,i===4?{mode:'free',lineup:['yun','qi','fu','xiang']}:{});
        g.map=map;
        if(i!==4)g.players[1].x=i===0?555:680;
        await camera.preloadLineup(g.players,g.map);
        camera.draw(g,null,1,1/60,null,effects);await Promise.resolve();
        if(time){
          let start;
          for(let t=0;t<110;t++){
            const events=g.step({x:0,y:0,held:{awaken:t===0}});
            if(events.some(e=>e.kind==='slash'&&e.move==='awaken'))start??=t;
            if(t===start+time)break;
          }
          if(start===undefined)throw Error('cast not released '+id);
        }
        inspect(g,'post'+i);
        if(time&&!w.specials.visibleArt(id))throw Error('missing skill '+id);
      }
      const g=new GameLoop('xiang',{mode:'solo',chapter:4,stageIndex:0});
      await camera.preloadLineup(g.players,g.map);
        camera.draw(g,null,1,1/60,null,effects);await Promise.resolve();
      const enemy=g.players[1];
      for(let i=0;i<400&&!(enemy.move&&enemy.age===enemy.move.start-3);i++)g.step();
      if(!enemy.move||enemy.age!==enemy.move.start-3)throw Error('no windup');
      inspect(g,'windup');
      // Cell 2 of the VFX mask atlas is exclusively for the danger lane.
      const ink=w.specials.ink,uv=ink.mesh.geometry.attributes.uv;
      const warned=()=>{
        for(let j=0;j<ink.n*4;j+=4)if(uv.getX(j)>.5&&uv.getX(j)<.75&&uv.getY(j)<.25)return true;
        return false;
      };
      if(!warned())throw Error('no warning');
      for(let i=0;i<3;i++)g.step();
      inspect(g,'active');
      if(warned())throw Error('warning outlived startup');
      return images;
    });
    assert.deepEqual(errors,[]);
    if(process.env.CEM_SHOTS)for(const [name,data] of Object.entries(shots)){
      fs.writeFileSync(process.env.CEM_SHOTS+'/'+name+'.jpg',Buffer.from(data,'base64'));
    }
    console.log('PASS tactical camera, four casts, free-for-all, Taichung windup and release');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
