const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://127.0.0.1:3000";
const duration=Number(process.env.CEM_MOTION_MS||301000);

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--enable-precise-memory-info"]});
 try{
  for(const count of [2,4]){
   const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true});
   const errors=[];page.on("pageerror",e=>errors.push(e.message));
   await page.goto(base+"/training/?r03rig=1&renderer=canvas2d");
   await page.waitForFunction(()=>window.__cemEngine3?.camera.reviewSprite);
   const result=await page.evaluate(async({count,duration})=>{
    const {GameLoop}=await import("/duel/ui/training/engine.mjs");
    const {game,camera,input}=window.__cemEngine3;
    if(count===4){
     const match=new GameLoop("xiang",{mode:"free",lineup:["xiang","fu","sheng","qi"]});
     game.players=match.players;game.mode="free";
    }
    document.querySelector("#rig-enable").checked=true;
    document.querySelector("#sound").checked=false;
    document.querySelector("#music").checked=false;
    const samples=[],draw=[],states=new Set();
    let used=0,bufferBytes=0;
    const provider=camera.reviewSprite;
    camera.reviewSprite=function(...args){
     const command=provider(...args);
     if(command){used++;bufferBytes=command.image.width*command.image.height*4;}
     states.add(args[0].state);
     return command;
    };
    const original=camera.draw;
    camera.draw=function(...args){
     const t=performance.now();
     original.apply(this,args);
     draw.push(performance.now()-t);
    };
    input.read=()=>{
     const phase=game.tick%155,dir=(Math.floor(game.tick/155)%2===0)?1:-1;
     return {x:phase<72?dir:0,y:0,held:{run:phase>=29&&phase<72},
       pressed:new Set(phase===92?[["attack","skill1","skill2","awaken"][Math.floor(game.tick/155)%4]]:[])};
    };
    const began=performance.now(),initialTick=game.tick;
    const heapStart=performance.memory?.usedJSHeapSize;
    let last=began,peak=heapStart;
    await new Promise(resolve=>requestAnimationFrame(function sample(now){
     samples.push(now-last);last=now;
     peak=Math.max(peak,performance.memory?.usedJSHeapSize);
     if(now-began<duration)requestAnimationFrame(sample);else resolve();
    }));
    const percentile=(values,q)=>values.sort((a,b)=>a-b)[Math.ceil(values.length*q)-1];
    return {actors:game.players.length,seconds:(last-began)/1000,fps:samples.length*1000/(last-began),
     p95:percentile(samples,.95),p99:percentile(samples,.99),long:samples.filter(ms=>ms>33.34).length,
     drawP95:percentile(draw,.95),heapStart,heapEnd:performance.memory?.usedJSHeapSize,heapPeak:peak,bufferBytes,rigFrames:used,
     ticks:game.tick-initialTick,states:[...states].sort()};
   },{count,duration});
   assert.equal(result.actors,count);
   assert.ok(result.rigFrames>0&&result.states.includes("RunStop")&&result.states.includes("Walk")&&result.states.includes("Attack1"));
   assert.deepEqual(errors,[]);
   console.log(JSON.stringify(result));
   await page.close();
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
