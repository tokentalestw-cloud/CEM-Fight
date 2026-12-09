const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3198";

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try{
    const pages=await Promise.all([0,1].map(()=>browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})));
    const errors=[];
    for(const page of pages){
      page.on("pageerror",e=>errors.push(e.message));
      await page.addInitScript(()=>{
        const Native=window.WebSocket;
        window.WebSocket=class extends Native {
          constructor(...args){
            super(...args);
            window.testSocket=this;
            this.addEventListener("message",({data})=>{
              const message=JSON.parse(data);
              if(message.type==="room"&&message.rejoined)window.testRejoined=true;
            });
          }
        };
      });
      await page.goto(base+"/duel/");
    }
    const [a,b]=pages;
    await a.selectOption("#fighter","xiang");
    await a.tap("#create");
    await a.waitForFunction(()=>/\d{4}/.test(document.querySelector("#roomCode").textContent));
    await b.fill("#code",(await a.locator("#roomCode").textContent()).match(/\d{4}/)[0]);
    await b.tap("#join");
    for(const p of pages)await p.waitForFunction(()=>window.__cemEngine3?.game.sharedCore);
    await a.locator('[data-action="skill2"]').tap();
    for(const p of pages)await p.waitForFunction(()=>{
      const blades=window.__cemEngine3.game.projectiles.filter(p=>p.kind==="floating_blade");
      return blades.map(p=>p.visualLane).sort((a,b)=>a-b).join(",")==="-1,0,1";
    });
    await a.waitForFunction(()=>window.__cemEngine3.game.projectiles.length===0 &&
      !window.__cemEngine3.game.players[0].moveKey);
    await a.locator('[data-action="awaken"]').tap();
    for(const p of pages)await p.waitForFunction(()=>{
      const blades=window.__cemEngine3.game.projectiles.filter(p=>p.kind?.startsWith("skyblade"));
      const waves=blades.reduce((counts,p)=>{
        if(Number.isInteger(p.visualWave))counts[p.visualWave]++;
        return counts;
      },[0,0,0,0]);
      return blades.length===24&&blades.every(p=>p.vx>0&&p.vz<0)&&blades.some(p=>p.delay>0)&&
        waves.join(",")==="7,7,7,3";
    });
    await b.evaluate(()=>window.testSocket.close());
    await b.waitForFunction(()=>window.testRejoined===true&&window.__cemEngine3?.game.sharedCore&&
      window.__cemEngine3.game.projectiles.some(p=>p.kind?.startsWith("skyblade")&&p.vz<0));
    await a.waitForFunction(()=>window.__cemEngine3.game.projectiles.length===0);
    assert.deepEqual(errors,[]);
    console.log("PASS shared server, mirrored client projectile state, active-volley reconnect, cleanup");
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
