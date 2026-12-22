const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=process.env.CEM_TEST_URL||'http://localhost:3100',out=process.env.CEM_SHOTS;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,ignoreHTTPSErrors:true});
  const errors=[];
  p.setDefaultTimeout(90000);
  p.on('pageerror',e=>{console.log(e);errors.push(e.message)});
  p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('404'))errors.push(m.text().slice(0,400))});
  p.on('response',r=>{if(r.status()>=400&&r.url().includes('/duel/'))errors.push(r.url())});
  const snap=async name=>{if(out)await p.screenshot({path:out+'/'+name+'.jpg',quality:83})};
  await p.goto(base+'/solo/?chapter=4&stage=5');
  await p.tap('#campaign-confirm');
  assert.ok(await p.isDisabled('#create'));
  await p.tap('#tab-ch1');assert.ok(await p.isEnabled('#create'));
  await p.tap('#tab-ch2');assert.ok(await p.isEnabled('#create'));
  await p.evaluate(()=>localStorage.setItem('cem.campaign.progress.v2',JSON.stringify({ch2Completed:true,ch3ClearedStages:Array.from({length:6},(_,i)=>"ch3_stage0"+(i+1))})));
  await p.tap('#tab-ch4');
  assert.equal(await p.locator('#ch4-stage-grid button:enabled').count(),1);
  await p.evaluate(async()=>{const {clearTaichung}=await import('/duel/ui/training/chapter2-progress.mjs');
    for(let i=1;i<=5;i++)clearTaichung('ch4_stage0'+i)});
  await p.tap('#tab-ch4');
  await p.waitForFunction(()=>[...document.querySelectorAll('#ch4-stage-grid img')].slice(0,3).every(i=>i.naturalWidth));
  await snap('selector');
  for(let i=0;i<6;i++){
   await p.locator('#ch4-stage-grid button').nth(i).tap();
   assert.match(await p.textContent('#create'),new RegExp('4-'+(i+1)));
   await p.tap('#create');
   await p.waitForFunction(i=>window.__cemEngine3?.camera.astra?.stageId==='ch4_stage0'+i&&window.__cemEngine3.game.tick>6,i+1);
   await p.tap('[data-action=skill1]');
   await p.waitForFunction(()=>window.__cemEngine3.game.players[0].cooldown.skill1>0);
   await p.waitForFunction(()=>window.__cemEngine3.game.players[0].age>=14);
   await snap('fight'+i);
   const result=await p.evaluate(()=>{
    const {game,camera}=window.__cemEngine3,w=camera.astra;
    return {stage:game.map,enemy:game.players[1].id,tick:game.tick,error:w.renderer.getContext().getError(),
      overflow:[...Object.values(w.live.items),...Object.values(w.stage.items)].filter(m=>m.count>=m.instanceMatrix.count).length};
   });
   console.log(result);assert.equal(result.error,0);assert.equal(result.overflow,0);
   await p.tap('#leave');
   await p.waitForSelector('#ch4-pane',{state:'visible'});
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
