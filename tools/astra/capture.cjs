// Deterministic input replay at 60 simulation ticks/sec. Render independent 1080p frames.
const {chromium}=require('playwright'),{spawn,execFileSync}=require('node:child_process');
const fs=require("node:fs"),{once}=require('node:events');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 const p=await browser.newPage({viewport:{width:1920,height:1080}});
 p.on('pageerror',e=>console.error(e));
 await p.goto((process.env.CEM_TEST_URL||'http://localhost:3000')+'/health');
 const cuts=await p.evaluate(async src=>{
   history.replaceState(null,"","/training/");
   const {GameLoop}=await import('/duel/ui/training/engine.mjs');
   const {CameraController,EffectManager}=await import('/duel/ui/training/render.mjs');
   const {cuts,next}=await import('data:text/javascript,'+encodeURIComponent(src));
   const canvas=document.createElement('canvas');document.body.replaceChildren(canvas);canvas.style.cssText='width:1920px;height:1080px';
   const cam=new CameraController(canvas),effects=new EffectManager();
   cam.astra.capture=true;cam.resize();
   const output=document.createElement('canvas');output.width=1920;output.height=1080;
   const ctx=output.getContext('2d');
   let g,acc=0;
   window.sounds=[];
   window.frame=(ci,i,index)=>{
     const cut=cuts[ci];
     if(!i){g=new GameLoop(cut.id,cut);g.freeHealth=false;cam.astra.reset();acc=0;}
     acc+=2.5*cam.astra.rate;
     while(acc>=1){
       acc--;
       const events=next(g,cut);
       for(const e of events)if(['hit','block','slash','footstep'].includes(e.kind))sounds.push([index/24,e.kind,e.move,e.power,e.pulse]);
       cam.astra.events(events,g.players);
     }
     cam.draw(g,null,1,1/24,null,effects);
     ctx.drawImage(cam.gpuCanvas,0,0);ctx.drawImage(cam.overlay,0,0);
     return output.toDataURL('image/jpeg',.94).split(',')[1];
   };
   return cuts;
 },fs.readFileSync(__dirname+'/cuts.mjs','utf8'));
 const encoder=spawn("ffmpeg",['-v','error','-y','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','-','-pix_fmt','yuv420p','-c:v','libx264','-threads','2','-preset','veryfast','-crf','17','/tmp/astra-silent.mp4'],{stdio:['pipe','ignore','inherit']});
 let index=0;
 for(let k=0;k<cuts.length;k++)for(let i=0;i<cuts[k].frames;i++){
   const data=Buffer.from(await p.evaluate(args=>frame(...args),[k,i,index]),'base64');
   if(index%16===0){
     console.log(index,new Date().toISOString());fs.writeFileSync('/tmp/astra-'+index+'.jpg',data);
   }
   if(!encoder.stdin.write(data))await once(encoder.stdin,'drain');
   index++;
 }
 encoder.stdin.end();if((await once(encoder,'exit'))[0])throw Error('encode');
 const pcm=await p.evaluate(async n=>{
   const {punchSamples,transient}=await import('/duel/ui/training/audio.mjs');
   const ctx=new OfflineAudioContext(1,n*2000,48000),samples=punchSamples(ctx);
   const bus=ctx.createGain();bus.gain.value=.61;bus.connect(ctx.destination);
   for(const [at,kind,key,power,pulse] of sounds){
     if(kind==='footstep'){if(power>=3)transient(ctx,bus,'land',at);continue;}
     if(kind==='slash'){transient(ctx,bus,key==='awaken'&&!pulse?'blast':'swoosh',at);continue;}
     const source=ctx.createBufferSource();source.buffer=samples[power>=5?4:0];source.connect(bus);source.start(at);
   }
   const bytes=new Uint8Array((await ctx.startRendering()).getChannelData(0).buffer);
   let s='';for(let j=0;j<bytes.length;j+=16384)s+=String.fromCharCode(...bytes.subarray(j,j+16384));
   return btoa(s);
 },index);
 fs.writeFileSync('/tmp/astra.f32',Buffer.from(pcm,'base64'));
 execFileSync('ffmpeg',['-y','-v','error','-i','/tmp/astra-silent.mp4','-f','f32le','-ar','48000','-ac','1','-i','/tmp/astra.f32','-i','assets/audio/campus-rush.mp3','-filter_complex','[2:a]volume=0.24[bg];[1:a][bg]amix=duration=first:normalize=0,alimiter=limit=0.94[a]','-map','0:v','-map','[a]','-c:v','copy','-c:a','aac','-movflags','+faststart',process.argv[2]||'astra.mp4']);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
