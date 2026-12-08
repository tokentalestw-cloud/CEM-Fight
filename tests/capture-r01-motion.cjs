// Capture actual review-canvas frames at each engine tick, without timing the renderer.
const fs=require("node:fs");
const path=require("node:path");
const {execFileSync}=require("node:child_process");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3000";
const output=process.env.CEM_ARTIFACTS;
const character=process.env.CEM_PILOT_CHARACTER||"fu";
const [prefix,skins]=({
  fu:["r01",["fu-field","fu-rescue"]],
  sheng:["r02",["sheng-field","sheng-alt"]],
  qi:["r04",["qi-field","qi-alt"]]
})[character];
if(!output)throw new Error("Set CEM_ARTIFACTS to an output directory");
(async()=>{
  fs.mkdirSync(output,{recursive:true});
  const frames=fs.mkdtempSync("/tmp/cem-r01-frames-");
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try{
    const page=await browser.newPage();
    await page.goto(base+"/duel/ui/rig-review/index.html?fighter="+character);
    await page.waitForFunction(()=>document.querySelector("#skin").options.length===2&&document.querySelector("#skin-status").textContent.includes("原型"));
    let number=0;
    for(const id of skins){
      await page.selectOption("#skin",id);
      const label=await page.locator("#skin option:checked").textContent();
      await page.waitForFunction(label=>document.querySelector("#skin-status").textContent.includes(label),label);
      const assets=await page.evaluate(label=>{
        const canvas=document.createElement("canvas");
        canvas.width=600;canvas.height=400;
        const ctx=canvas.getContext("2d");
        const action=document.querySelector("#action");
        const tick=document.querySelector("#tick");
        const frames=[];
        for(const move of ["Attack1","Attack2","Attack3","HeavyAttack","Skill1","Skill2"]){
          action.value=move;
          action.dispatchEvent(new Event("change"));
          for(let age=0;age<=Number(tick.max);age++){
            tick.value=age;
            tick.dispatchEvent(new Event("input"));
            ctx.drawImage(document.querySelector("#hybrid"),0,35);
            ctx.fillStyle="#0c141e";ctx.fillRect(0,0,600,35);
            ctx.fillStyle="#ecf4fd";ctx.font="18px system-ui";
            ctx.fillText(label+"  /  "+action.selectedOptions[0].textContent+"  /  "+age,12,23);
            frames.push(canvas.toDataURL("image/png").split(",")[1]);
          }
        }
        return frames;
      },label);
      for(const data of assets){
        fs.writeFileSync(path.join(frames,String(number++).padStart(5,"0")+".png"),Buffer.from(data,"base64"));
      }
    }
    for(const [rate,name] of [[60,"normal"],[15,"quarter"]]){
      execFileSync("ffmpeg",["-loglevel","error","-y","-framerate",String(rate),"-i",path.join(frames,"%05d.png"),
        "-c:v","libx264","-pix_fmt","yuv420p","-movflags","+faststart",path.join(output,prefix+"-"+name+".mp4")]);
    }
    console.log("Captured",number,"review-rendered frames per speed");
  }finally{
    await browser.close();
    fs.rmSync(frames,{recursive:true,force:true});
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
