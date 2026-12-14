const {chromium}=require('playwright');
const fs=require('node:fs');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
  try{
    const page=await browser.newPage();
    await page.goto((process.env.CEM_TEST_URL||'http://localhost:3000')+'/health');
    const maps=await page.evaluate(async()=> (await import('/duel/ui/astra/reference.mjs')).bake());
    for(const [index,key] of ['skin','cloth'].entries()){
      const bytes=Buffer.from(maps[index],'base64');
      if(bytes.toString('ascii',8,12)!=='WEBP')throw Error(key);
      fs.writeFileSync('assets/astra-'+key+'.webp',bytes);
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
