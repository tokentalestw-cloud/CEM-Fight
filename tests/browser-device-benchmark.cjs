const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const {chromium}=require("playwright");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2,acceptDownloads:true});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto((process.env.CEM_TEST_URL||"http://localhost:3000")+"/duel/ui/rig-review/device-benchmark.html");
  for(const options of [{background:"inline",buffer:"full"},{background:"layered",buffer:"tight"},{background:"off",buffer:"off"}]){
   for(const [id,value] of Object.entries(options))await page.selectOption("#"+id,value);
   if(options.buffer==="off"){await page.uncheck("#effects");await page.uncheck("#hud");}
   await page.click("#run");
   await page.waitForFunction(()=>document.querySelector("#status").textContent==="量測完成",null,{timeout:60000});
  }
  const [download]=await Promise.all([page.waitForEvent("download"),page.click("#export")]);
  const data=JSON.parse(fs.readFileSync(await download.path(),"utf8"));
  assert.equal(data.length,3);
  assert.ok(data.every(run=>run.rounds.length===3&&run.rounds.every(r=>r.frames>0)));
  assert.equal(data[2].rounds[0].totals.drawImage,0);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({host:os.cpus()[0].model,logicalCPUs:os.cpus().length,load:os.loadavg(),data},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
