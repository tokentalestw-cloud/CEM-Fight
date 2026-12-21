const {chromium}=require("playwright");
const assert=require('node:assert/strict');
const base=process.env.CEM_TEST_URL||'http://localhost:3000';
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
  const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==="error"&&!m.text().includes('404'))errors.push(m.text().slice(0,160))});
  p.setDefaultTimeout(60000);
  await p.goto(base+'/characters/');
  for(let i=0;i<9;i++){
    await p.locator('#roster button').nth(i).click();
    await p.tap('#action');
    await p.waitForFunction(()=>document.querySelector('.portrait-stage canvas')?.width>0);
  }
  await p.tap('#idle');
  await p.tap('#figure-zoom');
  assert.equal(await p.locator('#figure-zoom').getAttribute('aria-pressed'),'true');
  await p.tap('#figure-zoom');
  assert.equal(await p.locator('#figure-zoom').getAttribute('aria-pressed'),'false');
  console.log('PASS roster x9 and detail zoom');
  await p.goto(base+'/training/?p1=xiang');
  await p.waitForFunction(()=>window.__cemEngine3?.camera.astra?.framed);
  const heading=()=>p.evaluate(()=>window.__cemEngine3.camera.astra.camera.quaternion.toArray());
  const locked=await heading();
  await p.mouse.move(402,180);await p.mouse.down();await p.mouse.move(514,184);await p.mouse.up();
  assert.deepEqual(await heading(),locked);
  await p.keyboard.down('d');
  await p.waitForFunction(()=>window.__cemEngine3.game.players[0].y>380);
  await p.keyboard.up('d');
  await p.keyboard.down('a');
  await p.waitForFunction(()=>window.__cemEngine3.game.players[0].y<=372);
  await p.keyboard.up('a');
  await p.keyboard.down('w');
  await p.waitForFunction(()=>window.__cemEngine3.game.players[0].x>393);
  await p.keyboard.up('w');
  await p.keyboard.press('j');
  await p.waitForFunction(()=>window.__cemEngine3.game.displayDamage>0);
  console.log('PASS locked view, strafe, approach, attack');
  const touch=await p.context().newCDPSession(p);
  const point=async(selector,id)=>{
    const r=await p.locator(selector).boundingBox();
    return {id,x:r.x+r.width/2,y:r.y+r.height/2};
  };
  const stick=await point('#stick',1),skill=await point('[data-action=skill1]',2);
  const send=(type,...touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints});
  await send('touchStart',stick);
  stick.x+=33;
  await send('touchMove',stick);
  await send('touchStart',stick,skill);
  await p.waitForFunction(()=>window.__cemEngine3.input.axis.x>.3&&window.__cemEngine3.game.players[0].cooldown.skill1>0);
  await send('touchCancel');
  await p.waitForFunction(()=>window.__cemEngine3.input.axis.x===0&&!window.__cemEngine3.input.buttons.size);
  console.log('PASS joystick + skill, then touch cancellation');
  const stages=await p.evaluate(async()=>{
    const {camera,effects}=window.__cemEngine3;
    const {GameLoop}=await import('/duel/ui/training/engine.mjs');
    const {buildFabAttack}=await import('/duel/ui/training/fab-boss.mjs');
    const seen=[];
    for(const chapter of [1,2])for(let stageIndex=0;stageIndex<6;stageIndex++){
      const g=new GameLoop('xiang',{mode:'solo',chapter,allowChapter1StageSelect:true,stageIndex});
      if(g.fabEncounter)g.fabEncounter.attack=buildFabAttack('wafer',...g.players,g.tick);
      camera.draw(g,null,1,1/60,null,effects);
      if(camera.astra.renderer.getContext().getError())throw Error(g.map);
      for(const [name,m] of Object.entries(camera.astra.stage.items)){
        if(m.count>=m.instanceMatrix.count)throw Error(g.map+' saturated '+name);
      }
      seen.push(g.map);
    }
    return seen;
  });
  assert.equal(new Set(stages).size,12);
  assert.deepEqual(errors,[]);
  console.log('PASS',stages.join(','));
  await p.goto(base+'/training/?map=ch2_stage01&vista=1');
  await p.waitForFunction(()=>window.__cemEngine3?.camera.astra?.lens);
  const vista=await p.evaluate(()=>{
    const {game,camera}=window.__cemEngine3,world=camera.astra;
    return {tick:game.tick,gate:world.gate.visible,err:world.renderer.getContext().getError(),
      full:Object.values(world.stage.items).filter(m=>m.count>=m.instanceMatrix.count).map(m=>m.count)};
  });
  assert.deepEqual(vista,{tick:0,gate:true,err:0,full:[]});
  await p.tap('#locations button:last-child');
  await p.waitForFunction(()=>window.__cemEngine3.camera.astra.stageId==='ch2_stage02');
  assert.equal(await p.locator('#locations strong').textContent(),'南寮港灣');
  assert.equal(await p.evaluate(()=>window.__cemEngine3.game.tick),0);
  await p.tap('#locations button:first-child');
  await p.waitForFunction(()=>window.__cemEngine3.camera.astra.stageId==='ch2_stage01');
  await p.tap('#vista');
  await p.waitForFunction(()=>window.__cemEngine3.game.tick>5);
  await p.tap('[data-action=skill1]');
  await p.waitForFunction(()=>window.__cemEngine3.game.players[0].cooldown.skill1>0);
  await p.tap('#vista');
  await p.waitForFunction(()=>window.__cemEngine3.camera.astra.lastVista);
  await p.tap('#vista');
  await p.evaluate(()=>{
    const select=document.querySelector('#map-select');
    select.value='lawn'; select.dispatchEvent(new Event('change'));
  });
  await p.waitForFunction(()=>!window.__cemEngine3.camera.astra.gate.visible);
  assert.equal(await p.locator('#locations').isVisible(),false);
  assert.equal(await p.locator('#vista').isVisible(),true);
  console.log('PASS paused miniature, live combat skill, back to campus');
  await p.goto(base+'/training/?view=2d');
  await p.waitForFunction(()=>window.__cemEngine3?.camera._commands.some(c=>c.transient));
  assert.deepEqual(errors,[]);
  console.log('PASS classic view');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
