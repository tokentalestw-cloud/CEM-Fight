const assert=require("node:assert/strict");
const fs=require("node:fs");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3000";
const output=process.env.CEM_EVIDENCE_DIR||"/tmp/depth6";
fs.mkdirSync(output,{recursive:true});

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try{
    const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.setDefaultTimeout(10000);
    const images=[];
    for(const [id,width] of [["xiang",844],["fu",667],["yun",932]]){
      let before;
      await page.setViewportSize({width,height:width===667?375:390});
      for(const flag of [41,60]){
        await page.goto(base+"/solo/?visualHarmony="+flag);
        if(flag===60)await page.waitForFunction(()=>document.querySelectorAll("#campaign-fighters [data-hd]").length===3);
        await page.tap('[data-fighter="'+id+'"]');
        if(id==="xiang")await page.screenshot({path:output+"/select-"+flag+".jpg",quality:90});
        await page.tap("#campaign-confirm");
        await page.tap("#create");
        await page.tap("#talk-skip");
        await page.waitForFunction(()=>window.__cemEngine3?.camera._commands.some(c=>c.transient));
        if(id==="xiang")await page.screenshot({path:output+"/combat-"+flag+".jpg",quality:90});
        if(flag===60){
          const covered=await page.evaluate(()=>{
            const camera=window.__cemEngine3.camera;
            const area=camera.canvas.getBoundingClientRect();
            const button=document.querySelector('[data-action="skill1"]');
            const r=button.getBoundingClientRect();
            const visibility=camera.updateControlVisibility;
            visibility((r.left+r.width/2-area.left)/area.width,(r.top+r.height/2-area.top)/area.height,.001,.001);
            visibility();
            const dim=button.classList.contains("over-actor");
            visibility(.1,.1,.01,.01);
            visibility();
            return dim && !button.classList.contains("over-actor");
          });
          assert.ok(covered);
        }
        const result=await page.evaluate(async id=>{
          const {camera}=window.__cemEngine3;
          const {rigSurface}=await import("/duel/ui/rig-review/sandbox.mjs");
          const [ox,oy]=rigSurface(id,0);
          const {GameLoop}=await import("/duel/ui/training/engine.mjs");
          const {EffectManager}=await import("/duel/ui/training/vfx.mjs");
          const game=new GameLoop(id,{mode:"solo",chapter:1,stageIndex:0});
          const effects=new EffectManager();
          const f=game.players[0];
          Object.assign(f,{x:400,y:375,face:1,cosmetics:window.__cemEngine3.game.players[0].cosmetics});
          Object.assign(game.players[1],{x:467,y:375,face:-1});
          const trace=[],states=new Set();
          let snap;
          for(let i=0;i<150;i++){
            const action=({4:"attack",40:"skill1",100:"jump"})[i];
            const events=game.step({x:i>120?-1:0,y:0,held:{},pressed:new Set(action?[action]:[])});
            states.add(f.state);
            trace.push([f.x,f.y,f.z,f.state,f.hp,game.players[1].hp,...events.map(e=>[e.kind,e.amount,e.targetSlot])]);
            effects.add(events,game.players);
            if(i%3===0)camera.draw(game,[],1,.05,null,effects);
            if(i===0){
              const c=camera._commands.find(c=>c.transient);
              const out=document.createElement("canvas");
              out.width=390;out.height=320;
              const ctx=out.getContext("2d");
              ctx.drawImage(c.image,({xiang:265,fu:245,yun:70})[id]+ox-110,oy-45,390,320,0,0,390,320);
              snap=out.toDataURL();
            }
          }
          return {trace,snap,states:[...states]};
        },id);
        if(flag===41)before=result;
        else{
          assert.deepEqual(result.trace,before.trace);
          assert.notEqual(result.snap,before.snap);
          assert.ok(result.states.includes("Skill1") && result.states.includes("Attack1"));
          console.log(id,result.states);
        }
        images.push(result.snap);
        await page.tap('[data-action="skill1"]');
        await page.waitForFunction(()=>window.__cemEngine3.game.players[0].cooldown.skill1>0);
      }
    }
    const sheet=await page.evaluate(async urls=>{
      const canvas=document.createElement("canvas");
      canvas.width=1170;canvas.height=680;
      const ctx=canvas.getContext("2d");
      ctx.fillStyle="#28364a";ctx.fillRect(0,0,1170,680);
      ctx.fillStyle="#d9efff";ctx.font="bold 20px sans-serif";
      for(const [i,url] of urls.entries()){
        const image=new Image();image.src=url;await image.decode();
        const x=Math.floor(i/2)*390,y=i%2*340;
        ctx.drawImage(image,x,y+20);
        ctx.fillText(["R03","R01","R09"][i>>1]+(i%2?"   /   6.0":"   /   5.1"),x+20,y+28);
      }
      return canvas.toDataURL("image/jpeg",.95);
    },images);
    fs.writeFileSync(output+"/poses.jpg",Buffer.from(sheet.split(",")[1],"base64"));
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
