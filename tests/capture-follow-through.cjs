const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const fs=require("node:fs"),assert=require("node:assert/strict");
const {spawnSync}=require("node:child_process");
const base=process.env.CEM_TEST_URL||"http://localhost:3000";
const dir=process.env.CEM_EVIDENCE_DIR||"/tmp/motion63";
fs.mkdirSync(dir,{recursive:true});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try{
    for(const [rev,label] of [["62","6.2"],["63","6.3"]]){
      const all=[];
      for(const hero of ["xiang","fu","yun"]){
        const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2});
        await p.goto(base+"/training/?visualHarmony=60&p1="+hero+"&p2=sheng&motion="+rev);
        await p.waitForFunction(()=>window.__cemEngine3?.camera._commands.filter(c=>c.transient).length===2);
        const {frames,trace}=await p.evaluate(async ({hero,label})=>{
          const {camera}=window.__cemEngine3;
          const {GameLoop}=await import("/duel/ui/training/engine.mjs");
          const {EffectManager}=await import("/duel/ui/training/vfx.mjs");
          const game=new GameLoop(hero,{mode:"duel",lineup:[hero,"sheng"]});
          const effects=new EffectManager();
          effects.shakeEnabled=false;
          game.map="lawn";
          const [a,b]=game.players;
          Object.assign(a,{x:310,y:370,face:1,cosmetics:{}});
          Object.assign(b,{x:505,y:370,face:-1,cosmetics:{}});
          const canvas=Object.assign(document.createElement('canvas'),{width:640,height:352});
          const ctx=canvas.getContext("2d"),frames=[],trace=[];
          const input=(x=0,key=null)=>({x,y:0,held:{run:!!x},pressed:new Set(key?[key]:[])});
          for(let i=0;i<98;i++){
            const events=game.step(input(i<28?1:0,i===32?"attack":i===63?"skill1":null),input());
            effects.add(events,game.players);
            trace.push([a.state,a.age,a.x,a.hp,b.state,b.hp,...events.map(e=>[e.kind,e.amount??null])]);
            camera.draw(game,[],1,1/60,null,effects);
            for(const layer of [camera.canvas,camera.overlay])ctx.drawImage(layer,415,288,720,396,0,0,640,352);
            ctx.fillStyle="#111d2add";ctx.fillRect(0,0,640,35);
            ctx.fillStyle="#fff";ctx.font="bold 17px sans-serif";
            ctx.fillText("CEM  /  "+label+"     "+({xiang:"R03",fu:"R01",yun:"R09"})[hero]+"     "+a.state+"   "+a.age,14,24);
            frames.push(canvas.toDataURL("image/jpeg",.92).split(",")[1]);
          }
          return {frames,trace};
        },{hero,label});
        console.log(rev,hero,[...new Set(trace.map(row=>row[0]))],trace.at(-1)[5]);
        if(rev==="62")fs.writeFileSync(dir+"/"+hero+".json",JSON.stringify(trace));
        else assert.deepEqual(trace,JSON.parse(fs.readFileSync(dir+"/"+hero+".json")));
        all.push(...frames.map(s=>Buffer.from(s,"base64")));
        await p.close();
      }
      const proc=spawnSync("ffmpeg",["-v","error","-y","-f","image2pipe","-framerate","15","-i","pipe:0","-threads","2","-c:v","libx264","-crf","16","-pix_fmt","yuv420p",dir+"/"+rev+".mp4"],{input:Buffer.concat(all)});
      assert.equal(proc.status,0,proc.stderr.toString());
    }
    const join=spawnSync("ffmpeg",["-y","-v","error","-i",dir+"/62.mp4","-i",dir+"/63.mp4","-filter_complex","hstack","-threads","2","-c:v","libx264","-crf","18","-movflags","+faststart",dir+"/motion.mp4"]);
    assert.equal(join.status,0,join.stderr.toString());
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
