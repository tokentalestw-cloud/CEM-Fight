const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
(async()=>{
  const base=process.env.CEM_TEST_URL||'http://localhost:3100';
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
      const {locations}=await import('/duel/ui/astra/locations.mjs');
      const game=new GameLoop('xiang'),atlas=w.paving.material.map;
      game.props=[];
      const keys=Object.keys(locations);
      for(const key of keys){
        game.map=key;
        w.reset();
        camera.draw(game,null,1,1/60,null,effects);
        if(!w.framed||w.stageId!==key||w.paving.material.map!==atlas)throw Error('Stage transition '+key);
        const gl=w.renderer.getContext();
        if(gl.getError()||gl.isContextLost())throw Error('WebGL '+key);
        ctx.drawImage(camera.gpuCanvas,0,0,844,390);
        ctx.drawImage(camera.overlay,0,0,844,390);
        // Fingerprint the playable centre independently of camera, sky and scenery.
        const pixels=atlas.image.getContext('2d').getImageData(640,320,768,384).data;
        let hash=0;
        for(let i=0;i<pixels.length;i+=16)hash=(hash*31+pixels[i])|0;
        result.push({key,hash,shot:out.toDataURL('image/jpeg',.91).split(',')[1]});
      }
      return result;
    });
    for(const [i,{key,hash,shot}] of data.entries()){
      console.log(key,hash);
      if(process.env.CEM_SHOTS)fs.writeFileSync(process.env.CEM_SHOTS+'/'+String(i+1).padStart(2,'0')+'.jpg',Buffer.from(shot,'base64'));
    }
    assert.equal(data.length,24);
    assert.equal(new Set(data.map(d=>d.hash)).size,data.length);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
