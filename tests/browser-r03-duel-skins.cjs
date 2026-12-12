const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3159";
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try{
    const a=await browser.newPage(),b=await browser.newPage();
    const errors=[];
    const lowSurface=process.env.CEM_RIG_SURFACE==="low";
    const mixed=process.env.CEM_TEST_MIXED==="1";
    const expansion=process.env.CEM_TEST_R02_R04==="1";
    const campus=process.env.CEM_TEST_CAMPUS==="1";
    const [idA,idB]=campus?["min","wei"]:expansion?["sheng","qi"]:["xiang",mixed?"fu":"xiang"];
    for(const [page,selection] of [[a,campus?{skin:"min-alt",weapon:"unknown"}:expansion?{skin:"sheng-alt",weapon:"unknown"}:{skin:"campus",weapon:"iron",accessory:"pin"}],
      [b,{skin:campus?"wei-alt":expansion?"qi-alt":mixed?"fu-rescue":[],weapon:"energy",accessory:"invalid"}]]){
      page.on("pageerror",error=>errors.push(error.message));
      const character=page===a?idA:idB;
      await page.addInitScript(({value,character})=>{
        localStorage.setItem("cem."+({fu:"r01",sheng:"r02",xiang:"r03",qi:"r04",min:"r07",wei:"r08"})[character]+".wardrobe.v1",JSON.stringify(value));
        window.WebSocket=class extends WebSocket {
          constructor(...args){
            super(...args);
            window.testSocket=this;
            this.addEventListener("message",event=>{
              const message=JSON.parse(event.data);
              if(message.type==="room"&&message.rejoined)window.testRejoined=true;
            });
          }
        };
      },{value:selection,character});
      await page.goto(base+"/duel/?cosmetics=1&pilotMotion="+(process.env.CEM_PILOT_MOTION==="0"?0:1)+(lowSurface?"&rigSurface=low":""));
      await page.selectOption("#fighter",character);
    }
    await a.click("#create");
    const code=(await a.locator("#roomCode").textContent({timeout:5000}).then(async text=>{
      if(!/\d{4}/.test(text)){
        await a.waitForFunction(()=>/\d{4}/.test(document.querySelector("#roomCode").textContent));
        return a.locator("#roomCode").textContent();
      }
      return text;
    })).match(/\d{4}/)[0];
    await b.fill("#code",code);
    await b.click("#join");
    const expected=campus?[{skin:"min-alt",weapon:"min-equipment",accessory:"default"},{skin:"wei-alt",weapon:"wei-equipment",accessory:"default"}]:expansion?[{skin:"sheng-alt",weapon:"sheng-equipment",accessory:"default"},{skin:"qi-alt",weapon:"qi-equipment",accessory:"default"}]:[{skin:"campus",weapon:"iron",accessory:"pin"},mixed?{skin:"fu-rescue",weapon:"fu-unarmed",accessory:"default"}:{skin:"original",weapon:"energy",accessory:"default"}];
    for(const page of [a,b]){
      await page.waitForFunction(()=>window.__cemEngine3?.game.players.length===2);
      try {
        await page.waitForFunction(()=>{
          const {camera,game}=window.__cemEngine3;
          return game.players.every(fighter=>camera.reviewSprite?.(fighter,camera.animation(fighter.id),
            fighter.x,fighter.y,0,1,{e:0,f:0},1,1)?.transient);
        });
      } catch (error) {
        const state=await page.evaluate(()=>{
          const current=window.__cemEngine3;
          return {
            transport:window.testSocket?.readyState, shared:current?.game.sharedCore,
            hasPainter:typeof current?.camera.reviewSprite==="function",
            resources:current?.camera.reviewRigResources?.(),
            fighters:current?.game.players.map(({id,slot,state,cosmetics})=>({id,slot,state,cosmetics}))
          };
        });
        console.error(JSON.stringify({peer:page===a?"host":"guest",state,errors}));
        throw error;
      }
      const cosmetics=await page.evaluate(()=>window.__cemEngine3.game.players.map(player=>player.cosmetics));
      assert.deepEqual(cosmetics,expected);
      if(lowSurface){
        const resources=await page.evaluate(()=>window.__cemEngine3.camera.reviewRigResources());
        assert.equal(resources.length,2);
        assert.ok(resources.every(r=>r.workingBytes>0&&r.workingBytes<2_000_000));
      }
    }
    await b.evaluate(()=>{
      window.disconnectedSocket=window.testSocket;
      window.testSocket.close();
    });
    await b.waitForFunction(()=>window.testSocket!==window.disconnectedSocket&&window.testSocket.readyState===1);
    await b.waitForFunction(()=>window.testRejoined===true);
    assert.deepEqual(await b.evaluate(()=>window.__cemEngine3.game.players.map(player=>player.cosmetics)),expected);
    assert.deepEqual(errors,[]);
    console.log("PASS: both peers render both validated skins and keep original IDs after reconnect");
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
