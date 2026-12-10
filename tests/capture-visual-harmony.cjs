const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");

const base = process.env.CEM_TEST_URL || "http://localhost:3000";
const output = process.env.CEM_EVIDENCE_DIR || "/tmp/cem-visual-harmony";
const heroes = ["fu", "xiang", "xuan"];
const moves = ["skill1", "skill2", "awaken"];

async function mobilePilot(browser) {
  for(const [width,height] of [[844,390],[667,375]]){
    const page = await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2});
    try{
      const errors=[];
      page.on("pageerror",error=>errors.push(error.message));
      await page.goto(base+"/solo/?chapter=2&visualHarmony=1&renderer=canvas2d");
      await page.selectOption("#fighter","xiang");
      await page.tap("#create");
      await page.waitForFunction(()=>window.__cemEngine3?.camera.harmony && document.querySelector(".visual-harmony #touch"));
      const skill=page.locator('[data-action="skill1"]');
      const health=await page.evaluate(()=>window.__cemEngine3.game.players[0].hp);
      await skill.tap();
      await page.waitForFunction(()=>window.__cemEngine3.game.players[0].cooldown.skill1>0);
      assert.ok(health>0);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      assert.deepEqual(errors,[]);
      await page.screenshot({path:path.join(output,"mobile-"+width+".jpg"),quality:88});
    }finally{await page.close();}
  }
}

async function sample(page, options) {
  return page.evaluate(async ({hero, chapter, stage, wave, move, pilot, shots}) => {
    const [{ GameLoop }, { CameraController }, { EffectManager }] = await Promise.all(
      ["engine", "render", "vfx"].map(name => import("/duel/ui/training/" + name + ".mjs"))
    );
    const game = new GameLoop(hero, {mode:"solo",chapter,stageIndex:stage});
    if ((chapter===1 && stage>0) || wave) game._spawnSoloStage(stage,wave);
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "width:844px;height:390px";
    document.body.append(canvas);
    const camera = new CameraController(canvas);
    camera.setQuality(1);
    camera.resize();
    await camera.preloadLineup(game.players,game.map);
    const effects = new EffectManager();
    effects.shakeEnabled = false;
    if (move) {
      Object.assign(game.players[0], {x:340,y:373,face:1});
      Object.assign(game.players[1], {x:500,y:373,face:-1});
    }
    for(let i=0;i<12;i++) camera.draw(game,[],1,1/30,null,effects);
    if (Boolean(camera.harmony) !== pilot) throw new Error("Incorrect visual mode or missing backdrop");
    if (pilot && game.players.slice(1).some(f =>
      !camera.fighterAnimation(f).enemyImage.src.includes("/harmony-"))) throw new Error("Missing painted enemy");
    const out = Object.assign(document.createElement("canvas"),{width:844,height:390});
    const ctx = out.getContext("2d");
    const frames = [], trace = [], participants = game.players.map(f=>f.id);
    const ticks = move ? 126 : 1;
    for(let i=0;i<ticks;i++){
      const events=move ? game.step({x:0,y:0,held:{},pressed:new Set(i===7?[move]:[])}) : [];
      trace.push(...events.map(({kind,move,amount,sourceSlot,targetSlot})=>[i,kind,move,amount,sourceSlot,targetSlot]));
      effects.add(events,game.players);
      if (i % 2) continue;
      camera.draw(game,[],1,1/30,null,effects);
      if (shots) {
        ctx.drawImage(canvas,0,0,844,390);
        ctx.drawImage(camera.overlay,0,0,844,390);
        frames.push(out.toDataURL("image/jpeg",.84).split(",")[1]);
      }
    }
    const hp = game.players.map(f=>f.hp);
    canvas.remove();
    camera.gpuCanvas.remove();
    camera.overlay.remove();
    return {frames,trace,hp,participants};
  },options);
}

function writeClip(frames,name) {
  const ff=spawnSync("ffmpeg",["-y","-loglevel","error","-f","image2pipe","-framerate","30","-i","pipe:0",
    "-c:v","libx264","-threads","2","-crf","25","-pix_fmt","yuv420p","-movflags","+faststart",path.join(output,name+".mp4")],
    {input:Buffer.concat(frames.map(frame=>Buffer.from(frame,"base64")))});
  assert.equal(ff.status,0,ff.stderr?.toString());
}

(async()=>{
  fs.mkdirSync(output,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try{
    if (process.argv.includes("--mobile") || process.argv.includes("--mobile-only")) await mobilePilot(browser);
    if (process.argv.includes("--mobile-only")) return;
    const pages=await Promise.all([false,true].map(async pilot=>{
      const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
      await page.goto(base+"/health?renderer=canvas2d&visualHarmony="+Number(pilot));
      return page;
    }));
    const [old,updated]=pages;
    if (process.argv.includes("--audit")) {
      const waves=await old.evaluate(async()=>{
        const {CH2_STAGES}=await import("/duel/ui/training/chapter2-data.mjs");
        return CH2_STAGES.map(stage=>stage.waves?.length || 1);
      });
      for(const chapter of [1,2])for(let stage=0;stage<6;stage++){
        for(let wave=0;wave<(chapter===2?waves[stage]:1);wave++){
          const result=await sample(old,{hero:"xiang",chapter,stage,wave,pilot:false,shots:true});
          const name=wave ? `audit-${chapter}-${stage+1}-wave${wave+1}` : `audit-${chapter}-${stage+1}`;
          fs.writeFileSync(path.join(output,name+".jpg"),Buffer.from(result.frames[0],"base64"));
        }
      }
    }
    const report = {};
    for(const hero of heroes){
      const before = [], after = [];
      for(const move of moves){
        const opts={hero,chapter:2,stage:0,wave:2,move,shots:true};
        const a=await sample(old,{...opts,pilot:false});
        const b=await sample(updated,{...opts,pilot:true});
        assert.deepEqual(a.trace,b.trace);
        assert.deepEqual(a.hp,b.hp);
        const moment=b.trace.find(([tick,kind,key])=>tick>7 && key===move && (kind==="hit" || kind==="slash"));
        assert.ok(moment,`${hero} ${move} did not emit an active event`);
        const picked=Math.min(b.frames.length-1,Math.floor(moment[0]/2)+2);
        fs.writeFileSync(path.join(output,`${hero}-${move}-before.jpg`),Buffer.from(a.frames[picked],"base64"));
        fs.writeFileSync(path.join(output,`${hero}-${move}-after.jpg`),Buffer.from(b.frames[picked],"base64"));
        before.push(...a.frames);after.push(...b.frames);
        report[`${hero}-${move}`]={hp:b.hp,participants:b.participants,activeTick:moment[0],events:b.trace.length};
      }
      writeClip(before,hero+"-before");
      writeClip(after,hero+"-after");
    }
    fs.writeFileSync(path.join(output,"parity.json"),JSON.stringify(report,null,2)+"\n");
    console.log("PASS nine pilot comparisons with identical event traces and end HP");
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
