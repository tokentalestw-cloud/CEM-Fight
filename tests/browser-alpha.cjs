const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://127.0.0.1:3000";
const output=process.env.CEM_SCREENSHOTS;
const shot=(page,name)=>output&&page.screenshot({path:output+"/CEM-Fight-Alpha-"+name+".png"});

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:["--no-sandbox"]});
 try{
  const errors=[];
  for(const [width,height] of [[667,375],[844,390],[932,430]]){
   const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2});
   page.on("pageerror",error=>errors.push(String(error)));
   await page.goto(base+"/alpha/");
   await page.locator('[data-mode="free"]').click();
   const cards=page.locator("#alpha-cards button");
   assert.equal(await cards.count(),9);
   for(let i=0;i<9;i++){
    await cards.nth(i).click();
    assert.equal(await cards.nth(i).getAttribute("aria-pressed"),"true");
    assert.equal(await page.locator("#alpha-profile li").count(),4);
   }
   const imgs=await cards.locator("img").evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode().then(()=>i.naturalWidth))));
   assert.ok(imgs.every(Boolean));
   await page.locator('[data-id="xiang"]').click();
   if(width===844) await shot(page,"Roster");
   await page.locator("#select-map").click();
   await page.locator('[data-map="lawn"]').click();
   await page.locator("#match-panel").waitFor({state:"hidden"});
   const positions=await page.locator("#touch button").evaluateAll(nodes=>nodes.map(e=>{
    const r=e.getBoundingClientRect();
    return {x:r.x,y:r.y,right:r.right,bottom:r.bottom};
   }));
   assert.ok(positions.every(r=>r.x>=0&&r.y>=0&&r.right<=width&&r.bottom<=height));
   assert.equal(await page.locator("#arena-title").isVisible(),false);
   await page.locator("#pause").click();
   assert.equal(await page.locator("#match-message").innerText(),"已暫停");
   await page.locator("#resume").click();
   if(width===844){
    await page.waitForTimeout(1100);
    await page.keyboard.press("i");
    await page.waitForTimeout(340);
    await shot(page,"FFA");
    // Exercise the actual settlement and retry paths without waiting for a full AI match.
    await page.evaluate(()=>{
     for(const fighter of window.__cemEngine3.game.players.slice(1)){
      fighter.hp=0;fighter.state="Defeat";
     }
    });
    await page.waitForFunction(()=>/作戰|平手/.test(document.querySelector("#match-message").textContent),{},{timeout:45000});
    await page.locator("#retry").click();
    await page.locator("#match-panel").waitFor({state:"hidden"});
   }
   await page.close();
  }
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  page.on("pageerror",error=>errors.push(String(error)));
  await page.goto(base+"/training/");
  await page.locator(".lab-settings summary").click();
  await page.locator("#debug").check();
  await page.locator(".lab-settings summary").click();
  const canvas=page.locator("#canvas");
  await page.waitForFunction(()=>document.querySelector("#canvas").dataset.tick>10);
  const start=Number(await canvas.getAttribute("data-x"));
  const stick=await page.locator("#stick").boundingBox(),jump=await page.locator('[data-action="jump"]').boundingBox(),
    atk=await page.locator('[data-action="attack"]').boundingBox();
  const client=await page.context().newCDPSession(page);
  const first={x:stick.x+stick.width*.81,y:stick.y+stick.height*.5,id:1};
  const second={x:jump.x+jump.width/2,y:jump.y+jump.height/2,id:2};
  await client.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[first]});
  await page.waitForTimeout(150);
  await client.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[first,second]});
  await page.waitForFunction(()=>+document.querySelector("#canvas").dataset.z>20);
  assert.ok(+await canvas.getAttribute("data-x")>start+8);
  await client.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  await page.waitForFunction(()=>+document.querySelector("#canvas").dataset.z===0&&document.querySelector("#canvas").dataset.state==="Idle");
  await client.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[first]});
  await client.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[first,{x:atk.x+atk.width/2,y:atk.y+atk.height/2,id:2}]});
  await page.waitForFunction(()=>/Attack/.test(document.querySelector("#canvas").dataset.state));
  await client.send("Input.dispatchTouchEvent",{type:"touchCancel",touchPoints:[]});
  await page.waitForFunction(()=>document.querySelector("#canvas").dataset.state==="Idle");
  const settled=await canvas.getAttribute("data-x");await page.waitForTimeout(240);
  assert.equal(await canvas.getAttribute("data-x"),settled);
  await page.locator(".lab-settings summary").click();
  await page.locator("#reset").click();
  await page.locator("#debug").uncheck();
  await page.locator(".lab-settings summary").click();
  await page.keyboard.press("i");
  await page.waitForTimeout(320);
  await shot(page,"Mobile");
  assert.deepEqual(errors,[]);
  console.log("PASS: 9 original portraits, 3 landscape sizes, FFA result/retry, pause, two concurrent touch actions and cancellation, training reset");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
