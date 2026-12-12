const assert=require("node:assert/strict"),fs=require("node:fs");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3000";
(async()=>{
 const browser=await chromium.launch({args:["--no-sandbox"]});
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(()=>{
   window.crisisText=new Set();const original=CanvasRenderingContext2D.prototype.fillText;
   CanvasRenderingContext2D.prototype.fillText=function(s,...args){if(window.crisisText.size<3000)window.crisisText.add(String(s));return original.call(this,s,...args);};
  });
  await page.goto(base+"/solo/?chapter=2&stage=5&betaDebug=1");
  await page.click('#campaign-fighters [data-fighter="xiang"]');await page.click("#campaign-confirm");await page.click("#create");
  await page.waitForFunction(()=>window.__cemEngine3?.game?.productionCrisis);
  await page.evaluate(()=>{const g=window.__cemEngine3.game;g.skipBossIntro();g.players[1].hp=Math.floor(g.players[1].maxHp*.25);});
  await page.waitForFunction(()=>window.__cemEngine3.game.bossPhase===3);
  const capture=async name=>{if(process.env.CEM_HUD_SCREENSHOTS){fs.mkdirSync(process.env.CEM_HUD_SCREENSHOTS,{recursive:true});await page.screenshot({path:process.env.CEM_HUD_SCREENSHOTS+"/"+name+".png"});}};
  for(const [i,kind,label] of [[0,"meeting","生產會議"],[1,"wafer","Wafer 晶圓連斬"],[2,"mo","機台 MO 異常警示"],[3,"stand","強制原地罰站"]]){
   await page.evaluate(i=>{const g=window.__cemEngine3.game,h=g.players[0],b=g.players[1],s=g.productionCrisis;h.hp=h.maxHp;h.immobilizedUntil=0;h.productionImmuneUntil=0;h.productionLockKind=null;h.invul=0;s.active=null;s.visual=null;s.meetingUntil=0;s.sequence=i;s.next=g.tick+1;window.crisisText.clear();},i);
   await page.waitForFunction(kind=>window.__cemEngine3.game.productionCrisis.active?.kind===kind,kind);
   await page.waitForFunction(label=>[...window.crisisText].some(s=>s.includes(label)),label);
   await capture("crisis-"+kind+"-warning");
   if(kind==="meeting"||kind==="stand"){
     await page.evaluate(()=>{const g=window.__cemEngine3.game,h=g.players[0],a=g.productionCrisis.active;h.x=a.zones[0].x;h.y=a.zones[0].y;h.z=0;h.invul=0;});
     await page.waitForFunction(kind=>window.__cemEngine3.game.players[0].productionLockKind===kind,kind);
     await page.waitForFunction(()=>[...window.crisisText].some(s=>s.includes("罰站")||s.includes("大老闆")));
     await capture("crisis-"+kind+"-impact");
   }
  }
  assert.deepEqual(errors,[]);
  console.log("PASS four live boss warnings, forced standing and executive meeting presentation");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
