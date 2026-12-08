const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3000";
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  const errors=[];page.on("pageerror",error=>errors.push(error.message));
  await page.goto(base+"/training/?r07rig=1&rigMode=baked&rigCrop=1");
  await page.waitForFunction(()=>["ready","budget"].includes(window.__cemEngine3?.camera.reviewSkinStats?.().bake?.state));
  const result=await page.evaluate(async()=>{
    const {createRigPainter,cleanReference}=await import("/duel/ui/rig-review/sandbox.mjs");
    const {SkinManager}=await import("/duel/ui/rig-review/skins.mjs");
    const {pilotRigs}=await import("/duel/ui/rig-review/pilot-rigs.mjs");
    const {GameLoop}=await import("/duel/ui/training/engine.mjs");
    const image=new Image();image.src="/duel/art/min_action.png";await image.decode();
    const source=cleanReference(image);
    const wardrobe=new SkinManager({approved:source,character:"min"});
    await wardrobe.select({skin:"min-alt",weapon:"min-equipment",accessory:"default"});
    const live=createRigPainter(source,wardrobe,{character:"min"});
    const baked=createRigPainter(source,wardrobe,{character:"min",baked:true});
    await baked.prepareBake();
    const status={...baked.bakeStatus};
    const args=[{stature:()=>1},230,270,0,1,{e:0,f:0},1,1];
    const canvas=Object.assign(document.createElement("canvas"),{width:460,height:340});
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    function read(command){
      const {quad:q,srcRect:s}=command;
      ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,460,340);
      ctx.setTransform((q[2]-q[0])/s.w,0,0,(q[5]-q[1])/s.h,q[0],q[1]);
      ctx.drawImage(command.image,s.x,s.y,s.w,s.h,0,0,s.w,s.h);
      return ctx.getImageData(0,0,460,340).data;
    }
    const samples=[];
    for(const face of [1,-1])for(const state of ["Idle","GuardLoop","Attack1"]){
      const f={...pilotRigs.min.fighter(state,0),face};
      const packed=baked.sprite(f,...args);
      if(!packed.baked)continue;
      const before=read(live.sprite(f,...args)),after=read(packed);
      samples.push({state,face,mean:before.reduce((sum,value,i)=>sum+Math.abs(value-after[i]),0)/before.length});
    }
    const f=pilotRigs.min.fighter("RunLoop",12);
    const dynamicIsLive=!baked.sprite(f,...args).baked;
    const parity=painter=>{
      const game=new GameLoop("min",{mode:"duel"});
      const [one,two]=game.players;
      Object.assign(one,{x:470,y:375,face:1,energy:one.maxEnergy});
      Object.assign(two,{x:535,y:375,face:-1});
      const input=key=>({x:0,y:0,held:{},pressed:new Set(key?[key]:[])});
      const trace=[];
      for(let tick=0;tick<160;tick++){
        for(const e of game.step(input(tick===2?"skill1":tick===70?"attack":null),input())){
          trace.push([tick,e.kind,e.amount??null,e.targetSlot??null]);
        }
        if(painter)painter.sprite(one,...args);
      }
      return [trace,two.hp,one.energy,game.tick];
    };
    const baseline=parity(null);
    const combatParity=[live,baked].every(painter=>JSON.stringify(parity(painter))===JSON.stringify(baseline));
    const pending=baked.prepareBake();
    baked.clearBake();
    const cancelled=!(await pending)&&baked.bakeStatus.state==="idle"&&baked.bakeStatus.bytes===0;
    return {samples,status,dynamicIsLive,combatParity,cancelled};
  });
  assert.ok(result.samples.length>=4,result);
  assert.ok(result.samples.every(sample=>sample.mean<.10),result);
  assert.ok(result.status.bytes<=8*1024*1024&&result.status.packed>0);
  assert.ok(result.dynamicIsLive&&result.combatParity&&result.cancelled);
  await page.locator(".lab-settings summary").click();
  await page.selectOption("#rig-skin","min-alt");
  await page.waitForFunction(()=>window.__cemEngine3.camera.reviewSkinStats().ids[0]==="min-alt"&&
     ["ready","budget"].includes(window.__cemEngine3.camera.reviewSkinStats().bake.state));
  await page.waitForFunction(()=>window.__cemEngine3.camera.reviewSkinStats().rendered==="baked");
  const switched=await page.evaluate(()=>window.__cemEngine3.camera.reviewSkinStats());
  await page.selectOption("#rig-mode","atlas");
  await page.waitForFunction(()=>window.__cemEngine3.camera.reviewSkinStats().rendered==="atlas");
  assert.equal(await page.evaluate(()=>window.__cemEngine3.camera.reviewSkinStats().bake.bytes),0);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({...result,switched},null,2));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
