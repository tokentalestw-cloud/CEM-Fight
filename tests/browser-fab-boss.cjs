const assert=require("node:assert/strict");
const fs=require("node:fs");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3000";
(async()=>{
 const browser=await chromium.launch({args:["--no-sandbox"]});
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(()=>{
    const orig=CanvasRenderingContext2D.prototype.fillText;window.fabText=new Set();
    CanvasRenderingContext2D.prototype.fillText=function(text,...args){if(window.fabText.size<3000)window.fabText.add(String(text));return orig.call(this,text,...args);};
  });
  const waitText=async text=>page.waitForFunction(text=>[...window.fabText].some(s=>s.includes(text)),text);
  const capture=async name=>{const dir=process.env.CEM_HUD_SCREENSHOTS;if(dir){fs.mkdirSync(dir,{recursive:true});await page.screenshot({path:dir+"/"+name+".png"});}};
  await page.goto(base+"/solo/?chapter=2&stage=5&betaDebug=1");
  await page.click('#campaign-fighters [data-fighter="xiang"]');
  await page.click("#campaign-confirm");await page.selectOption("#ch2-debug-phase","3");await page.tap("#create");
  await page.waitForFunction(()=>window.__cemEngine3?.game?.chapter===2&&window.__cemEngine3.game.bossPhase===3);
  assert.ok(await page.evaluate(async()=>{
    const i=new Image();i.src="/duel/art/chapter2/boss/fab-supervisors.webp";await i.decode();return i.naturalWidth===576&&i.naturalHeight===144;
  }));
  assert.ok(await page.evaluate(async()=>{
    const {game,camera}=window.__cemEngine3;
    const {chapter2PaintedArt}=await import("/duel/ui/training/visual-harmony.mjs");
    const actual=camera.fighterAnimation(game.players[1]);
    if(!actual.enemyImage.src.endsWith("redraw-executive.svg"))return false;
    const imgs=await Promise.all(Object.values(chapter2PaintedArt).map(async path=>{const i=new Image();i.src="/duel/art/"+path;await i.decode();return i.naturalWidth>0;}));
    return imgs.length===19&&imgs.every(Boolean);
  }));
  async function trigger(kind){
   await page.evaluate(async kind=>{
     const {buildFabAttack}=await import("/duel/ui/training/fab-boss.mjs");
     const g=window.__cemEngine3.game,h=g.players[0],b=g.players[1];
     g.skipBossIntro();g.fabEncounter.meeting=null;g.fabEncounter.phase=3;h.invul=0;h.z=0;h.hp=h.maxHp;h.fabControlImmuneUntil=0;h.immobilizedUntil=0;h.knock=false;
     h.x=450;h.y=376;h.vx=h.vy=0;b.fabBusy=true;b.queued.clear();
     g.fabEncounter.attack=buildFabAttack(kind,h,b,g.tick);
     window.fabText.clear();
   },kind);
  }
  await trigger("wafer");await waitText("Wafer 晶圓飛刃");await capture("fab-wafer");
  await trigger("mo");await waitText("MO ALARM");await capture("fab-mo-warning");await waitText("MO 停線");await capture("fab-mo-hold");
  await trigger("stand");await waitText("強制原地罰站");await capture("fab-stand-warning");
  await page.waitForFunction(()=>window.__cemEngine3.game.players[0].fabLockKind==="stand"&&window.__cemEngine3.game.players[0].fabLockUntil>window.__cemEngine3.game.tick);
  await waitText("罰站中");await capture("fab-stand-hold");
  await trigger("meeting");await waitText("緊急生產會議");
  await page.waitForFunction(()=>Boolean(window.__cemEngine3.game.fabEncounter.meeting));
  await capture("fab-production-meeting");await waitText("原地罰站");await waitText("這個 MO 怎麼還沒處理");
  const x=await page.evaluate(()=>window.__cemEngine3.game.players[0].x);
  await page.keyboard.down("ArrowRight");await page.waitForTimeout(500);await page.keyboard.up("ArrowRight");
  assert.equal(await page.evaluate(()=>window.__cemEngine3.game.players[0].x),x);
  await page.waitForFunction(()=>!window.__cemEngine3.game.fabEncounter.meeting);
  assert.deepEqual(errors,[]);
  console.log("PASS: actual wafer, MO and standalone standing warnings, illustrated executive meeting, timed movement lock and release");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
