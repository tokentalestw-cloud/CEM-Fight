const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3159";
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try{
    const a=await browser.newPage(),b=await browser.newPage();
    const errors=[];
    const mixed=process.env.CEM_TEST_MIXED==="1";
    for(const [page,selection] of [[a,{skin:"campus",weapon:"iron",accessory:"pin"}],[b,{skin:mixed?"fu-rescue":[],weapon:"energy",accessory:"invalid"}]]){
      page.on("pageerror",error=>errors.push(error.message));
      const character=mixed&&page===b?"fu":"xiang";
      await page.addInitScript(({value,character})=>{
        localStorage.setItem(character==="fu"?"cem.r01.wardrobe.v1":"cem.r03.wardrobe.v1",JSON.stringify(value));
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
      await page.goto(base+"/duel/?cosmetics=1");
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
    const expected=[{skin:"campus",weapon:"iron",accessory:"pin"},mixed?{skin:"fu-rescue",weapon:"fu-unarmed",accessory:"default"}:{skin:"original",weapon:"energy",accessory:"default"}];
    for(const page of [a,b]){
      await page.waitForFunction(()=>window.__cemEngine3?.game.players.length===2);
      await page.waitForFunction(()=>{
        const {camera,game}=window.__cemEngine3;
        return game.players.every(fighter=>camera.reviewSprite?.(fighter,camera.animation(fighter.id),
          fighter.x,fighter.y,0,1,{e:0,f:0},1,1)?.transient);
      });
      const cosmetics=await page.evaluate(()=>window.__cemEngine3.game.players.map(player=>player.cosmetics));
      assert.deepEqual(cosmetics,expected);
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
