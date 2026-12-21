const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:932,height:430},hasTouch:true,isMobile:true,deviceScaleFactor:1.5});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180));});
    await page.goto((process.env.CEM_TEST_URL||'http://localhost:3000')+'/training/?p1=xiang');
    await page.waitForFunction(()=>window.__cemEngine3?.camera?.astra?.framed,null,{timeout:60000});
    const {jpeg,changed,unobstructed}=await page.evaluate(async()=>{
      const {GameLoop}=await import('/duel/ui/training/engine.mjs');
      const {loadResearcher}=await import('/duel/ui/astra/blender.mjs');
      const lineup=['xiang','fu','qi','yun'];
      await Promise.all(lineup.map(loadResearcher));
      const {camera,effects}=window.__cemEngine3,world=camera.astra;
      const g=new GameLoop('xiang',{mode:'free',lineup,map:'plum'});
      for(const [i,f] of g.players.entries()){
        const dx=[0,-72,74,89][i];
        f.x=480+dx;
        f.y=372-Math.round(dx*.35);
      }
      g.props=[];
      world.software=false;
      world.w=0;
      world.reset();
      const draw=()=>camera.draw(g,null,1,1/60,null,effects);
      draw();await Promise.resolve();draw();
      const output=document.createElement('canvas');
      output.width=camera.canvas.width;output.height=camera.canvas.height;
      const ctx=output.getContext('2d',{willReadFrequently:true});
      const copy=()=>ctx.drawImage(camera.gpuCanvas,0,0,output.width,output.height);
      copy();ctx.drawImage(camera.overlay,0,0);
      const jpeg=output.toDataURL('image/jpeg',.95).split(',')[1];
      const cue=world.cue,parts=cue.active;
      if(!parts?.length)throw Error('No player mask');
      const local=world.live.cast.slots.get(0).rig.root;
      const difference=()=>{
        const pixels=()=>{
          world.renderer.render(world.scene,world.camera);
          copy();
          return ctx.getImageData(0,0,output.width,output.height).data;
        };
        cue.update(local,false);
        const off=pixels();
        cue.update(local,true);
        const on=pixels();
        let count=0;
        for(let i=0;i<off.length;i+=4)if(on[i+1]-off[i+1]>20)count++;
        return count;
      };
      const changed=difference();
      if(parts!==cue.active)throw Error('Duplicate overlay');
      g.players[1].y+=134;
      draw();
      if(cue.active||parts.some(p=>p.visible))throw Error('Stale cue after separation');
      const unobstructed=difference();
      if(world.renderer.getContext().getError())throw Error('WebGL error');
      return {jpeg,changed,unobstructed};
    });
    if(process.env.CEM_CROWD_SHOT)fs.writeFileSync(process.env.CEM_CROWD_SHOT,Buffer.from(jpeg,'base64'));
    console.log({changed,unobstructed});
    assert.ok(changed>100);
    assert.ok(unobstructed<changed*.03);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
