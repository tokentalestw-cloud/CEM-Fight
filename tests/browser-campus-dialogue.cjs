const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.CEM_TEST_URL||'http://localhost:3000';
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
    p.setDefaultTimeout(90000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('response',r=>{if(r.status()>=400&&r.url().includes('/duel/'))errors.push(r.url())});
    await p.goto(base+'/solo/'+(process.env.CEM_CLASSIC?'?renderer=canvas2d':''));
    await p.tap('#campaign-confirm');
    await p.tap('#create');
    const talk=p.locator('#campus-talk');
    const game=()=>p.evaluate(()=>window.__cemEngine3.game.tick);
    const stage=['lawn','cafeteria','library','plum','materials','delta'];
    for(const [i,map] of stage.entries()){
      await p.waitForSelector('#campus-talk[data-map="'+map+'"]:not([hidden])');
      await p.waitForFunction(i=>window.__cemEngine3?.game.soloStageIndex===i,i);
      const tick=await game();
      await p.evaluate(()=>Promise.all([...document.querySelectorAll('#campus-talk img')].map(img=>img.decode())));
      const [width,height]=[[844,390],[568,320],[667,375],[932,430],[1024,768],[844,390]][i];
      await p.setViewportSize({width,height});
      await p.keyboard.press('j');
      assert.equal(await talk.getAttribute('data-speaker'),'foe');
      for(let n=0;n<3;n++){
        if(n===1)await p.touchscreen.tap(width/2,height/2);
        if(n===2)await p.keyboard.press('Space');
        assert.equal(await talk.getAttribute('data-speaker'),n===1?'hero':'foe');
        if(n===1)assert.equal(await p.textContent('.talk-name'),'阿祥');
        const layout=await p.evaluate(()=>{
          const box=document.querySelector('.talk-box'),words=document.querySelector('#talk-words');
          const b=box.getBoundingClientRect(),w=words.getBoundingClientRect();
          return b.height/innerHeight>=.2&&b.height/innerHeight<=.3&&w.y>=b.y-1&&w.bottom<=b.bottom+1&&
            box.scrollWidth<=box.clientWidth+1&&document.querySelector('#room').inert;
        });
        assert.ok(layout,map+': '+width);
        if(process.env.CEM_SHOTS&&n===[1,0,2,2,1,2][i]){
          await p.waitForTimeout(240);
          await p.screenshot({path:process.env.CEM_SHOTS+'/stage'+i+'.jpg',quality:91});
        }
      }
      assert.equal(await game(),tick);
      assert.equal(await p.textContent('#talk-next'),'開戰');
      if(i===1)await p.keyboard.press('Escape');
      else await p.tap('#talk-next');
      await p.waitForFunction(t=>window.__cemEngine3.game.tick>t+3,tick);
      assert.equal(await talk.isVisible(),false);
      assert.equal(await p.evaluate(()=>window.__cemEngine3.game.players[0].z),0);
      console.log('PASS',map,'paused, read and started at',width,height);
      if(i===5)break;
      // Accelerate only the KO. Use the real result and next-stage paths.
      await p.evaluate(()=>{for(const f of window.__cemEngine3.game.players.slice(1))f.hp=0;});
      await p.tap('#result-continue');
    }
    await p.evaluate(()=>window.__cemEngine3.game.players[0].hp=0);
    await p.tap('#result-retry');
    await p.waitForSelector('#campus-talk[data-map=delta]:not([hidden])');
    await p.tap('#talk-skip');
    await p.waitForFunction(()=>window.__cemEngine3.game.tick>2&&window.__cemEngine3.game.result===null);
    await p.tap('#leave');
    assert.ok(await p.isVisible('#campaign-panel'));
    assert.deepEqual(errors,[]);
    console.log('PASS boss retry, skip, exit, no page or asset errors');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
