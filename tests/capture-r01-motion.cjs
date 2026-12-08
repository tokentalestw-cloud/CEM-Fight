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
  qi:["r04",["qi-field","qi-alt"]],
  xiang:["r03",["original","adventure"]],
  xuan:["r05",["xuan-field","xuan-alt"]],
  chi:["r06",["chi-field","chi-alt"]],
  min:["r07",["min-field","min-alt"]],
  wei:["r08",["wei-field","wei-alt"]],
  yun:["r09",["yun-field","yun-alt"]]
})[character];
const moves=(process.env.CEM_MOTION_MOVES||"Attack1,Attack2,Attack3,HeavyAttack,Skill1,Skill2").split(",");
const costumes=process.env.CEM_MOTION_ALT_ONLY==="1"?skins.slice(-1):skins;
if(!output)throw new Error("Set CEM_ARTIFACTS to an output directory");
(async()=>{
  fs.mkdirSync(output,{recursive:true});
  const frames=fs.mkdtempSync("/tmp/cem-r01-frames-");
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try{
    const page=await browser.newPage();
    await page.goto(base+"/duel/ui/rig-review/index.html?fighter="+character);
    await page.waitForFunction(()=>{
      const skin=document.querySelector("#skin");
      return skin.options.length>=2&&document.querySelector("#skin-status").textContent.includes(skin.selectedOptions[0].textContent);
    });
    let number=0;
    for(const id of costumes){
      await page.selectOption("#skin",id);
      const label=await page.locator("#skin option:checked").textContent();
      await page.waitForFunction(label=>document.querySelector("#skin-status").textContent.includes(label),label);
      const assets=await page.evaluate(({label,moves})=>{
        const canvas=document.createElement("canvas");
        canvas.width=600;canvas.height=400;
        const ctx=canvas.getContext("2d");
        const action=document.querySelector("#action");
        const tick=document.querySelector("#tick");
        const frames=[];
        for(const move of moves){
          action.value=move;
          action.dispatchEvent(new Event("change"));
          for(let age=0;age<=Number(tick.max);age++){
            tick.value=age;
            tick.dispatchEvent(new Event("input"));
            ctx.drawImage(document.querySelector("#hybrid"),0,35);
            ctx.fillStyle="#0c141e";ctx.fillRect(0,0,600,35);
            ctx.fillStyle="#ecf4fd";ctx.font="18px system-ui";
            ctx.fillText(label+"  /  "+action.selectedOptions[0].textContent+"  /  "+age,12,23);
            frames.push(canvas.toDataURL("image/webp",.9).split(",")[1]);
          }
        }
        return frames;
      },{label,moves});
      for(const data of assets){
        fs.writeFileSync(path.join(frames,String(number++).padStart(5,"0")+".webp"),Buffer.from(data,"base64"));
      }
    }
    if(process.env.CEM_MOTION_CLOSEUP==="1"){
      await page.selectOption("#action","Skill1");
      await page.locator("#tick").evaluate(el=>{
        el.value=Math.min(8,Number(el.max));
        el.dispatchEvent(new Event("input"));
      });
      await page.locator("#hybrid").screenshot({path:path.join(output,prefix+"-closeup.png")});
    }
    for(const [rate,name] of [[60,"normal"],[15,"quarter"]]){
      execFileSync("ffmpeg",["-loglevel","error","-y","-framerate",String(rate),"-i",path.join(frames,"%05d.webp"),
        "-c:v","libx264","-pix_fmt","yuv420p","-movflags","+faststart",path.join(output,prefix+"-"+name+".mp4")]);
    }
    console.log("Captured",number,"review-rendered frames per speed");
  }finally{
    await browser.close();
    fs.rmSync(frames,{recursive:true,force:true});
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
