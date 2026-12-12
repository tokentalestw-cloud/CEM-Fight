const assert=require("node:assert/strict");
const fs=require("node:fs");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3000";
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base+"/training/?p1=xuan");
  await page.waitForFunction(()=>window.__cemEngine3?.game?.players[0]?.id==="xuan");
  const report=await page.evaluate(async()=>{
   const {sceneArt,setSceneMaterial,cleanArtPixels}=await import("/duel/ui/training/scene-art.mjs");
   const {harmonyStages}=await import("/duel/ui/training/visual-harmony.mjs");
   const {CH2_ENEMIES,CH2_BOSS_ZEPHYR_X}=await import("/duel/ui/training/chapter2-data.mjs");
   const stageEntries=Object.entries(harmonyStages);
   const enemies=[...Object.values(CH2_ENEMIES).map(e=>e.assetRef+".webp"),CH2_BOSS_ZEPHYR_X.art];
   const atlases=["r01","r02","r03","r04","r05","r06","r07-r09"].map(x=>"vfx/"+x+"-production.webp").concat("vfx/skill-pilots.webp");
   const surface=document.createElement("canvas"),ctx=surface.getContext("2d");
   surface.width=960;surface.height=160*Math.ceil(enemies.length/6);
   const info=[];
   const load=async path=>{const img=new Image();img.src="/duel/art/"+path;await img.decode();return img;};
   for(const [i,path] of enemies.entries()){
    const materials=stageEntries.find(([_,m])=>Object.hasOwn(m.enemies,path))?.[1];
    if(!materials)throw Error("missing scene mapping "+path);
    const img=await load(materials.enemies[path]);
    setSceneMaterial(ctx,materials);
    const result=sceneArt(ctx,img,"enemy");
    if(result===img||sceneArt(ctx,img,"enemy")!==result)throw Error("uncached enemy "+path);
    const x=i%6*160,y=Math.floor(i/6)*160;
    ctx.fillStyle=materials.shade;ctx.fillRect(x,y,160,160);
    const ratio=Math.min(145/result.naturalWidth,130/result.naturalHeight);
    ctx.drawImage(result,x+(160-result.naturalWidth*ratio)/2,y+5,result.naturalWidth*ratio,result.naturalHeight*ratio);
    ctx.font="10px sans-serif";ctx.fillStyle="#fff";ctx.fillText(path.split("/").pop(),x+4,y+151,152);
    info.push({path,w:img.naturalWidth,h:img.naturalHeight});
   }
   const enemySheet=surface.toDataURL("image/png");
   surface.width=960;surface.height=240*atlases.length;
   const atlasStats=[];
   for(const [i,path] of atlases.entries()){
    const img=await load(path),kind=path.includes("r05-")?"plant":"effect";
    const temp=document.createElement("canvas");temp.width=img.naturalWidth;temp.height=img.naturalHeight;
    const paint=temp.getContext("2d",{willReadFrequently:true});paint.drawImage(img,0,0);
    const pixels=paint.getImageData(0,0,temp.width,temp.height);
    let transparent=0;for(let j=3;j<pixels.data.length;j+=4)if(pixels.data[j]===0)transparent++;
    if(!transparent)throw Error("opaque atlas "+path);
    const edgePixels=cleanArtPixels(pixels.data,temp.width,temp.height,{plant:kind==="plant"});
    const material=harmonyStages.ch2_stage04;
    setSceneMaterial(ctx,material);
    const cleaned=sceneArt(ctx,img,kind);
    if(cleaned===img||sceneArt(ctx,img,kind)!==cleaned)throw Error("uncached atlas "+path);
    ctx.fillStyle=material.shade;ctx.fillRect(0,i*240,960,240);
    const ratio=Math.min(450/img.naturalWidth,212/img.naturalHeight);
    ctx.drawImage(img,8,i*240+21,img.naturalWidth*ratio,img.naturalHeight*ratio);
    ctx.drawImage(cleaned,488,i*240+21,img.naturalWidth*ratio,img.naturalHeight*ratio);
    ctx.font="13px sans-serif";ctx.fillStyle="#fff";ctx.fillText(path+" ORIGINAL",8,i*240+15);ctx.fillText("STAGE GRADED",488,i*240+15);
    atlasStats.push({path,w:img.naturalWidth,h:img.naturalHeight,edgePixels});
   }
   return {info,atlasStats,enemySheet,atlasSheet:surface.toDataURL("image/png")};
  });
  assert.equal(report.info.length,19);assert.equal(report.atlasStats.length,8);
  console.log("ART ASSETS",JSON.stringify({enemies:report.info,atlases:report.atlasStats}));
  if(process.env.CEM_HUD_SCREENSHOTS){
   const dest=process.env.CEM_HUD_SCREENSHOTS;fs.mkdirSync(dest,{recursive:true});
   for(const [key,name] of [["enemySheet","chapter2-graded-enemies"],["atlasSheet","vfx-before-after"]])fs.writeFileSync(dest+"/"+name+".png",Buffer.from(report[key].split(",")[1],"base64"));
  }
  // R05's decoy is skill1 in the current shared combat rules.
  await page.reload();
  await page.waitForFunction(()=>window.__cemEngine3?.game?.players[0]?.id==="xuan");
  await page.locator('[data-action="skill1"]').tap();
  await page.waitForFunction(()=>window.__cemEngine3.game.props.some(p=>p.decoy));
  if(process.env.CEM_HUD_SCREENSHOTS)await page.screenshot({path:process.env.CEM_HUD_SCREENSHOTS+"/r05-decoy.png"});
  assert.deepEqual(errors,[]);
  console.log("PASS: 19 chapter-two enemy assets, eight production/fallback VFX atlases, cached alpha-safe grade and live R05 decoy");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
