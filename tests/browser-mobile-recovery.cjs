const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://127.0.0.1:3000";

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:["--no-sandbox"]});
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,ignoreHTTPSErrors:true});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(()=>{
   window.cemAudioStarts=[];
   const start=AudioBufferSourceNode.prototype.start;
   AudioBufferSourceNode.prototype.start=function(...args){
    window.cemAudioStarts.push({loop:this.loop,duration:this.buffer?.duration});
    return start.apply(this,args);
   };
  });
  await page.goto(base+"/solo/");
  assert.equal(await page.locator('meta[name="apple-mobile-web-app-status-bar-style"]').getAttribute("content"),"black-translucent");
  await page.tap("#campaign-confirm");
  await page.locator("#create").tap();
  await page.tap("#talk-skip");
  await page.waitForFunction(()=>window.__cemEngine3?.game?.tick>10);
  const bounds=await page.locator("#arena").boundingBox();
  assert.equal(bounds.y,0);
  assert.equal(bounds.height,390);
  await page.waitForFunction(()=>window.cemAudioStarts.some(entry=>entry.loop&&entry.duration>20));
  await page.locator("#battle-music").tap();
  assert.equal(await page.locator("#battle-music").getAttribute("aria-pressed"),"false");
  await page.locator("#battle-music").tap();
  await page.waitForFunction(()=>window.cemAudioStarts.filter(entry=>entry.loop).length>=2);

  const stick=await page.locator("#stick").boundingBox();
  const jump=await page.locator('[data-action="jump"]').boundingBox();
  const client=await page.context().newCDPSession(page);
  const send=(type,touchPoints=[])=>client.send("Input.dispatchTouchEvent",{type,touchPoints});
  const upRight={x:stick.x+stick.width*.79,y:stick.y+stick.height*.24,id:1};
  await send("touchStart",[upRight]);
  await page.waitForFunction(()=>window.__cemEngine3.input.axis.x>.4&&window.__cemEngine3.input.axis.y<-.4);
  await send("touchStart",[upRight,{x:jump.x+jump.width*.5,y:jump.y+jump.height*.5,id:2}]);
  await page.waitForFunction(()=>window.__cemEngine3.game.players[0].z>25);
  await send("touchCancel");
  await page.waitForFunction(()=>{
   const a=window.__cemEngine3.input.axis;
   return a.x===0&&a.y===0;
  });
  const downLeft={x:stick.x+stick.width*.22,y:stick.y+stick.height*.74,id:3};
  await send("touchStart",[downLeft]);
  await page.waitForFunction(()=>window.__cemEngine3.input.axis.x<-.4&&window.__cemEngine3.input.axis.y>.4);
  await send("touchEnd");
  await page.waitForFunction(()=>{
   const a=window.__cemEngine3.input.axis;
   return a.x===0&&a.y===0;
  });
  await page.evaluate(()=>{
   const g=window.__cemEngine3.game;const [a,b]=g.players;
   Object.assign(a,{x:345,y:376,z:0,vz:0,state:"Idle",face:1,freeze:0,move:null});
   Object.assign(b,{x:421,y:376,z:0});
   g.aiGlobalAttackCooldown=120;
  });
  await page.locator('[data-action="attack"]').tap();
  await page.waitForFunction(()=>window.cemAudioStarts.some(entry=>!entry.loop&&entry.duration>=.14&&entry.duration<.25));
  if(process.env.CEM_SCREENSHOT)await page.screenshot({path:process.env.CEM_SCREENSHOT});
  await send("touchStart",[upRight]);
  await page.waitForFunction(()=>window.__cemEngine3.input.axis.x>.4);
  await page.evaluate(()=>window.dispatchEvent(new Event("blur")));
  await page.waitForFunction(()=>window.__cemEngine3.input.axis.x===0&&window.__cemEngine3.input.axis.y===0);
  await send("touchEnd");
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>document.body.classList.contains("portrait-blocked"));
  await page.setViewportSize({width:844,height:390});
  await page.waitForFunction(()=>!document.body.classList.contains("portrait-blocked"));
  assert.deepEqual(errors,[]);
  console.log("PASS full-viewport solo, diagonal + jump, touch cancel, opposite direction, blur and rotation, punch sample, looping music mute/resume");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
