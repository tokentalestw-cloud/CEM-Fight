// Exercise public routes without opt-in flags or saved progress.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const assert=require("node:assert/strict");
const base=process.env.CEM_TEST_URL||"http://localhost:3000";
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
 try{
  const errors=[];
  async function mobile(){
   const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2});
   page.setDefaultTimeout(45000);
   page.on("pageerror",e=>errors.push(e.message));
   page.on("response",r=>{if(r.status()>=400&&!r.url().endsWith("favicon.ico"))errors.push([r.status(),r.url()])});
   return page;
  }
  const p=await mobile();
  const rig=async(page,count)=>page.waitForFunction(n=>{
    const c=window.__cemEngine3?.camera;
    return c?.canvas.dataset.renderer==="three" && c.astra.renderer.info.render.triangles>5000 &&
      c.astra.live.items.shade.count>=n*3;
  },count);
  const shoot=async name=>{if(process.env.CEM_RELEASE_SHOTS)await p.screenshot({path:process.env.CEM_RELEASE_SHOTS+"/"+name+".jpg",quality:90})};
  await p.goto(base+"/");
  await p.tap("a.mode.feature");
  await p.waitForURL("**/solo/");
  await p.waitForFunction(()=>document.querySelectorAll("#campaign-fighters [data-hd]").length===3);
  await p.tap('[data-fighter="xiang"]');
  await p.tap("#campaign-confirm");
  await p.tap("#create");
  await p.tap("#talk-skip");
  await rig(p,1);
  await p.tap('[data-action="skill1"]');
  await p.waitForFunction(()=>window.__cemEngine3.game.players[0].cooldown.skill1>0);
  await shoot("solo");
  console.log("PASS home, solo, live R03 rig, skill");
  await p.goto(base+"/training/");
  await rig(p,2);
  const counts=await p.evaluate(async()=>{
    const {camera,game}=window.__cemEngine3;
    let calls=0;
    const a=camera.animation(game.players[0].id);
    const original=a.emitCharacterQuads;
    a.emitCharacterQuads=function(...args){calls++;return original.apply(this,args)};
    const start=game.tick;
    while(game.tick-start<10)await new Promise(requestAnimationFrame);
    a.emitCharacterQuads=original;
    return calls;
  });
  assert.equal(counts,0);
  await shoot("training");
  console.log("PASS training, no redundant atlas draws",counts);
  await p.goto(base+"/alpha/");
  for(const s of ["[data-mode=free]","[data-id=yun]","#select-map","[data-map=lawn]"])await p.tap(s);
  await rig(p,4);
  await shoot("four");
  console.log("PASS free battle, four rigs");
  const b=await mobile();
  for(const [peer,id] of [[p,"fu"],[b,"xiang"]]){
    await peer.goto(base+"/duel/");
    await peer.selectOption("#fighter",id);
  }
  await p.tap("#create");
  await p.waitForFunction(()=>/\d{4}/.test(document.querySelector("#roomCode").textContent));
  const code=(await p.locator("#roomCode").textContent()).match(/\d{4}/)[0];
  await b.fill("#code",code);await b.tap("#join");
  await Promise.all([rig(p,2),rig(b,2)]);
  await p.keyboard.down("ArrowRight");
  await p.waitForTimeout(450);
  await p.keyboard.up("ArrowRight");
  await p.tap('[data-action="skill1"]');
  await Promise.all([p,b].map(peer=>peer.waitForFunction(()=>window.__cemEngine3.game.players.some(f=>f.cooldown.skill1>0))));
  console.log("PASS room, both clients show two rigs and skill cooldown");
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
