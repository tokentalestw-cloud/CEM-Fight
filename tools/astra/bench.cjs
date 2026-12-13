// Wall clock frames including compositor throttling. Run without recording or other browsers.
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
   const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
   p.on('pageerror',e=>console.error(e));
   for(const path of ['training','alpha']){
     await p.goto((process.env.CEM_TEST_URL||'http://localhost:3000')+'/'+path+'/');
     if(path==='alpha')for(const s of ['[data-mode=free]','[data-id=xiang]','#select-map','[data-map=lawn]'])await p.tap(s);
     await p.waitForFunction(()=>window.__cemEngine3?.camera.astra?.framed);
     console.log(path,await p.evaluate(async()=>{
       const {camera,game}=window.__cemEngine3, world=camera.astra;
       const next=()=>new Promise(requestAnimationFrame);
       for(let i=0;i<8;i++)await next();
       let start=await next(),last=start,samples=[];
       do{
         if(samples.length%24===0)dispatchEvent(new KeyboardEvent('keydown',{code:'KeyJ'}));
         if(samples.length%24===4)dispatchEvent(new KeyboardEvent('keyup',{code:'KeyJ'}));
         const now=await next();samples.push(now-last);last=now;
       }while(last-start<5500);
       const n=samples.length;
       console.assert(world.renderer.info.render.triangles>5000);
       return {actors:game.players.length,software:world.software,width:world.renderer.domElement.width,height:world.renderer.domElement.height,
         n,fps:n*1000/(last-start),ms:(last-start)/n,p95:samples.sort((a,b)=>a-b)[Math.ceil(n*.95)-1],calls:world.renderer.info.render.calls};
     }));
   }
 }finally{await browser.close()}
})();
