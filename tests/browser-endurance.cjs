const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox']});
 try {
 const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 await p.goto((process.env.CEM_TEST_URL || 'http://127.0.0.1:3000')+'/training/');
 await p.getByText('訓練設定',{exact:true}).click();
 await p.selectOption('#opponent','cpu');
 await p.locator('#debug').check();
 await p.getByText('訓練設定',{exact:true}).click();
 await p.waitForFunction(()=>!!document.querySelector('canvas').dataset.tick);
 await p.evaluate(()=>{
   const times=[];window.testFrames=times;
   let old=performance.now();
   requestAnimationFrame(function sample(now){times.push(now-old);old=now;requestAnimationFrame(sample)});
 });
 const started=Date.now();
 const initial=+(await p.locator('#canvas').getAttribute('data-tick'));
 const combo=['ArrowRight','j','u','i','Space','j','l','ArrowLeft','k','p','j'];
 const elapsed=Number(process.env.DURATION_MS||300000);
 let i=0;
 while(Date.now()-started<elapsed){
  const key=combo[i++%combo.length];
  await p.keyboard.down(key);await p.waitForTimeout(140);await p.keyboard.up(key);
  await p.waitForTimeout(52);
 }
 const result=await p.evaluate(()=>{
  const t=window.testFrames.slice(2), d=t.reduce((a,b)=>a+b,0);
  t.sort((a,b)=>a-b);
  return {frames:t.length,meanFps:t.length*1000/d,p99Ms:t[Math.floor(.99*t.length)],over33:t.filter(v=>v>33.34).length,
   ticks:+document.querySelector('canvas').dataset.tick,
   state:document.querySelector('canvas').dataset.state};
 });
 if(errors.length)throw Error(errors.join('\n'));
 if(result.ticks-initial<elapsed*.052)throw Error(JSON.stringify(result));
 console.log(JSON.stringify({...result,simTicks:result.ticks-initial,seconds:(Date.now()-started)/1000,errors}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
