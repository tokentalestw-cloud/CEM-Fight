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
  await page.click("#compare");
  const pixelDelta=Number(await page.locator("#comparison").getAttribute("data-mean"));
  assert.ok(pixelDelta<=.5,pixelDelta);
  const isolate=process.env.CEM_DEVICE_ISOLATE==="1";
  const cases=isolate?[
    {background:"inline",buffer:"off",effects:false,hud:false},
    {background:"layered",buffer:"off",effects:false,hud:false},
    {background:"off",buffer:"full",effects:false,hud:false},
    {background:"off",buffer:"tight",effects:false,hud:false},
    {background:"off",buffer:"off",effects:true,hud:false},
    {background:"off",buffer:"off",effects:false,hud:true}
  ]:[
    {background:"inline",buffer:"full",effects:true,hud:true},
    {background:"layered",buffer:"tight",effects:true,hud:true},
    {background:"off",buffer:"off",effects:false,hud:false}
  ];
  for(const {effects,hud,...options} of cases){
   for(const [id,value] of Object.entries(options))await page.selectOption("#"+id,value);
   await page.locator("#effects").setChecked(effects);
   await page.locator("#hud").setChecked(hud);
   await page.click("#run");
   await page.waitForFunction(()=>document.querySelector("#status").textContent==="量測完成",null,{timeout:60000});
  }
  const [download]=await Promise.all([page.waitForEvent("download"),page.click("#export")]);
  const data=JSON.parse(fs.readFileSync(await download.path(),"utf8"));
  assert.equal(data.length,cases.length);
  assert.ok(data.every(run=>run.rounds.length===3&&run.rounds.every(r=>r.frames>0)));
  if(!isolate)assert.equal(data[2].rounds[0].totals.drawImage,0);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({host:os.cpus()[0].model,logicalCPUs:os.cpus().length,load:os.loadavg(),pixelDelta,data},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
