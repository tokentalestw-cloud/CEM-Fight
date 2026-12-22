// Chromium / SwiftShader reproducible work sample. Synchronous readback forces
// GPU completion. The times below are NOT phone FPS or frame pacing.
const {chromium}=require('playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400&&r.url().includes('/researchers/'))errors.push(r.url())});
    await page.goto((process.env.CEM_TEST_URL||'http://localhost:3000')+'/training/?p1=xiang');
    await page.waitForFunction(()=>window.__cemEngine3?.camera.astra?.framed,null,{timeout:60000});
    const result=await page.evaluate(async()=>{
      const {GameLoop,bounds}=await import('/duel/ui/training/engine.mjs');
      const {camera,effects}=window.__cemEngine3,w=camera.astra,gl=w.renderer.getContext(),pixel=new Uint8Array(4);
      const lineup=['xiang','fu','qi','yun'];
      const g=new GameLoop('xiang',{mode:'free',lineup,map:'lawn'});
      await camera.preloadLineup(g.players,g.map);
      const out=document.createElement('canvas');out.width=844;out.height=390;
      const ctx=out.getContext('2d'),shots={};
      const grab=name=>{
        ctx.drawImage(camera.gpuCanvas,0,0,844,390);ctx.drawImage(camera.overlay,0,0,844,390);
        shots[name]=out.toDataURL('image/jpeg',.96).split(',')[1];
      };
      const draw=(game=g,dt=1/60)=>camera.draw(game,null,1,dt,null,effects);
      const sample=()=>{draw();gl.readPixels(10,10,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)};
      for(const [i,f] of g.players.entries()){f.x=480+[0,72,88,116][i];f.y=372-[0,25,31,40][i];}
      g.props=[];w.reset();sample();await Promise.resolve();sample();sample();
      grab('stack');
      const stats={...w.renderer.info.render},ms=[];
      for(let i=0;i<18;i++){g.tick++;const t=performance.now();sample();ms.push(performance.now()-t)}
      const bars=w.projected.slice(1,4).map(r=>[r.barX,r.barY,r.hidden]);
      for(const f of g.players){f.x+=bounds.maxX-650;f.y+=bounds.maxY-410;}
      w.reset();draw();draw();grab('corner');
      const hero=new GameLoop('xiang');
      const [a,b]=hero.players;
      const cmd={x:0,y:0,held:{attack:true}}, start=b.hp;
      b.x=a.x+72;
      w.reset();draw(hero);await Promise.resolve();draw(hero);
      let contact;
      for(let i=0;i<14;i++){
        const events=hero.step(cmd);
        w.events(events,hero.players);
        draw(hero);
        contact=events.find(e=>e.kind==='hit');
        if(contact)break;
        if(w.shake)throw Error('shake before hit');
      }
      if(!contact||b.hp>=start||!b.freeze)throw Error('expected a real contact');
      const trail=w.sweeps[0];
      const reaction=w.live.cast.slots.get(1).rig.lastFlash;
      const swing=trail.mesh.visible&&trail.mesh.geometry.drawRange.count>0;
      grab('impact');
      const pos=w.camera.position.clone();
      effects.shakeEnabled=false;
      draw(hero,0);
      const displacement=pos.distanceTo(w.camera.position);
      if(w.shake!==0)throw Error('shake preference ignored');
      w.reset();
      const miss=new GameLoop('xiang');
      miss.players[1].x=miss.players[0].x+310;
      effects.shakeEnabled=true;
      for(let n=0;n<18;n++)w.events(miss.step(cmd),miss.players);
      if(w.shake||miss.players[1].hp!==start)throw Error('false impact');
      return {shots,stats,ms:ms.sort((a,b)=>a-b),bars,width:gl.drawingBufferWidth,
        displacement,swing,reaction,damage:start-b.hp,error:gl.getError()};
    });
    const {shots,ms,bars,...data}=result;
    console.log({...data,bars,median:(ms[8]+ms[9])/2,p95:ms[17]});
    if(process.env.CEM_ARENA_SHOTS)for(const [name,jpeg] of Object.entries(shots))
      fs.writeFileSync(process.env.CEM_ARENA_SHOTS+'/'+name+'.jpg',Buffer.from(jpeg,'base64'));
    for(let i=0;i<3;i++){
      assert.equal(bars[i][2],false);
      for(let j=0;j<i;j++)assert.ok(Math.abs(bars[i][0]-bars[j][0])>=60||Math.abs(bars[i][1]-bars[j][1])>=20);
    }
    assert.equal(data.error,0);
    assert.ok(data.swing&&data.reaction>0&&data.displacement>.04&&data.displacement<.24);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
