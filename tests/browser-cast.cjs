// Run against the local build or the live site. Use real GameLoop input,
// combat GLBs, damage events and a GPU readback at first contact for each ID.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
(async()=>{
  const base=process.env.CEM_TEST_URL||'http://localhost:3000';
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,ignoreHTTPSErrors:true});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('404'))errors.push(m.text().slice(0,500))});
    page.on('response',r=>{if(r.status()>=400&&r.url().includes('/researchers/'))errors.push([r.status(),r.url()])});
    await page.goto(base+'/training/?p1=xiang',{timeout:90000});
    await page.waitForFunction(()=>window.__cemEngine3?.camera.astra?.framed,null,{timeout:90000});
    const data=await page.evaluate(async()=>{
      const {GameLoop}=await import('/duel/ui/training/engine.mjs');
      const {camera,effects}=window.__cemEngine3;
      const w=camera.astra;
      window.requestAnimationFrame=()=>0;
      await new Promise(r=>setTimeout(r,200));
      const result=[],out=document.createElement('canvas'),ctx=out.getContext('2d');
      out.width=844;out.height=390;
      const ids=['fu','sheng','xiang','qi','xuan','chi','min','wei','yun'];
      for(const id of ids){
        const g=new GameLoop(id);
        g.props=[];g.map='lawn';
        const [hero,b]=g.players;
        b.x=hero.x+63;b.y=hero.y;
        const hp=b.hp;
        await camera.preloadLineup(g.players,g.map);
        w.reset();
        const draw=()=>camera.draw(g,null,1,1/60,null,effects);
        draw();await Promise.resolve();draw();
        const rig=w.live.cast.slots.get(0)?.rig;
        if(!rig?.root.visible||!rig.expression||!rig.digits)throw Error('Unloaded rig '+id);
        let peak=0,traced=false;
        for(let i=0;i<26;i++){
          const events=g.step({x:0,y:0,held:{attack:i===0}});
          w.events(events,g.players);
          if(!hero.move)continue;
          if(hero.age<hero.move.start-2)continue;
          draw();
          peak=Math.max(peak,rig.expression[2]);
          traced ||= w.sweeps[0]?.mesh.visible && (id!=='wei'||w.offhand[0]?.mesh.visible);
          if(hp>b.hp&&traced&&peak>.75)break;
        }
        ctx.drawImage(camera.gpuCanvas,0,0,844,390);
        ctx.drawImage(camera.overlay,0,0,844,390);
        const gl=w.renderer.getContext();
        if(gl.getError()||gl.isContextLost())throw Error('WebGL '+id);
        result.push({id,bones:Object.keys(rig.joints).length,damage:hp-b.hp,peak,traced,
          shot:out.toDataURL('image/jpeg',.93).split(',')[1]});
      }
      return result;
    });
    for(const {id,bones,damage,peak,traced,shot} of data){
      console.log(id,bones,damage,peak,traced);
      if(process.env.CEM_CAST_SHOTS)fs.writeFileSync(process.env.CEM_CAST_SHOTS+'/'+id+'.jpg',Buffer.from(shot,'base64'));
      assert.equal(bones,47);assert.ok(damage>0&&peak>.75&&traced,id);
    }
    assert.equal(data.length,9);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
