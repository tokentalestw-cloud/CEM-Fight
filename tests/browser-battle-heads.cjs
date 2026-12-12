const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const assert=require("node:assert/strict");
const base=process.env.CEM_TEST_URL||"http://localhost:3000";
const output=process.env.CEM_EVIDENCE_DIR||"/tmp";
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
 try{
  const page=await b.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  page.setDefaultTimeout(15000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  for(const mode of ["classic","large"]){
    await page.goto(base+"/training/?visualHarmony=60&p1=xiang&heads="+mode);
    await page.waitForFunction(()=>window.__cemEngine3?.camera._commands.filter(c=>c.transient).length===2);
    await page.waitForTimeout(300);
    await page.screenshot({path:output+"/head-"+mode+".jpg",quality:95});
  }
  for(const id of ["xiang","fu","sheng","qi","xuan","chi","min","wei","yun"]){
    await page.selectOption("#character",id);
    await page.waitForFunction(id=>window.__cemEngine3.game.players[0].id===id &&
      window.__cemEngine3.camera._commands.filter(c=>c.transient).length===2,id);
    await page.waitForTimeout(220);
    await page.screenshot({path:output+"/big-"+id+".jpg",quality:95});
    await page.keyboard.down("ArrowLeft");
    await page.waitForFunction(()=>window.__cemEngine3.game.players[0].face===-1);
    await page.keyboard.up("ArrowLeft");
    await page.tap('[data-action="skill1"]');
    await page.waitForFunction(()=>window.__cemEngine3.game.players[0].cooldown.skill1>0);
    if(id==="min")await page.screenshot({path:output+"/min-skill.jpg",quality:95});
    console.log("PASS",id);
  }
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
