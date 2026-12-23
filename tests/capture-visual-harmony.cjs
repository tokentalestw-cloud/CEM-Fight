const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");

const base = process.env.CEM_TEST_URL || "http://localhost:3000";
const output = process.env.CEM_EVIDENCE_DIR || "/tmp/cem-visual-harmony";
const polish = process.argv.includes("--41");
const rollout = polish || process.argv.includes("--rollout");
const heroes = rollout ? ["fu","sheng","xiang","qi","xuan","chi","min","wei","yun"] : ["fu","xiang","xuan"];
const moves = ["skill1", "skill2", "awaken"];

async function mobilePilot(browser) {
  for(const [width,height,chapter,stage] of [[844,390,2,5],[667,375,1,0],[812,375,2,1]]){
    const page = await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2});
    try{
      const errors=[];
      page.on("pageerror",error=>errors.push(error.message));
      await page.goto(base+`/solo/?chapter=${chapter}&stage=${stage}&betaDebug=1&visualHarmony=${polish?41:1}&renderer=canvas2d`);
      await page.tap('[data-fighter="xiang"]');
      await page.tap("#campaign-confirm");
      await page.tap("#create");
      if(chapter===1)await page.tap("#talk-skip");
      await page.waitForFunction(()=>window.__cemEngine3?.camera.harmony && document.querySelector(".visual-harmony #touch"));
      if (polish) {
        await page.waitForFunction(()=>window.__cemEngine3?.camera._commands.some(command=>command.transient));
      }
      if (chapter===2 && stage===5) await page.tap("#skip-intro");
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
  return page.evaluate(async ({hero, chapter, stage, wave, move, pilot, shots, skin, tour, phase, enemyPose, compare41}) => {
    const [{ GameLoop }, { CameraController }, { EffectManager }] = await Promise.all(
      ["engine", "render", "vfx"].map(name => import("/duel/ui/training/" + name + ".mjs"))
    );
    const game = new GameLoop(hero, {mode:"solo",chapter,stageIndex:stage,debugBossPhase:phase});
    if ((chapter===1 && stage>0) || wave) game._spawnSoloStage(stage,wave);
    if (phase && chapter===1) {
      game.players[1].hp = Math.floor(game.players[1].maxHp*.19);
      game.step();
    }
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "width:844px;height:390px";
    document.body.append(canvas);
    const camera = new CameraController(canvas);
    camera.setQuality(compare41 || enemyPose ? 2 : move ? 1.5 : 1);
    camera.resize();
    await camera.preloadLineup(game.players,game.map);
    if (enemyPose) {
      const {profiles}=await import("/duel/ui/training/moves.mjs");
      const enemy=game.players[1];
      enemy.state=enemyPose;
      if(enemyPose==="Attack1"){
        enemy.move=profiles[enemy.id].moves.Attack1;
        enemy.moveKey="Attack1";
        enemy.age=enemy.move.start;
      }
    }
    const effects = new EffectManager();
    effects.shakeEnabled = false;
    if (skin || (compare41 && move)) {
      const [{SkinManager,readSkinCatalog},{cleanReference,createRigPainter}] = await Promise.all(
        ["skins","sandbox"].map(name=>import("/duel/ui/rig-review/"+name+".mjs"))
      );
      const catalog = await readSkinCatalog(hero);
      const image=new Image();
      image.src="/duel/art/"+hero+"_action.png";
      await image.decode();
      const wardrobe=new SkinManager({approved:cleanReference(image),character:hero});
      if (!await wardrobe.select({skin:skin??catalog.skin[0],weapon:catalog.weapon[0],accessory:catalog.accessory[0]})) throw new Error("Skin could not load "+skin);
      const rig=createRigPainter(wardrobe.approved,wardrobe,{character:hero,network:true});
      camera.reviewSprite=(f,...args)=>f.slot===0?rig.sprite(f,...args):null;
    }
    const rewind=hero==="min" && move==="skill2";
    if (move) {
      Object.assign(game.players[0], {x:340,y:373,face:1});
      Object.assign(game.players[1], {x:rewind?690:500,y:373,face:-1});
    }
    for(let i=0;i<12;i++) camera.draw(game,[],1,1/30,null,effects);
    const flag=new URLSearchParams(location.search).get("visualHarmony");
    if(Boolean(camera.harmony) !== (flag!=="0") || (flag==="41" && !camera.harmony?.polish)) {
      throw new Error("Incorrect visual mode or missing backdrop");
    }
    if (pilot && game.players.some(f => {
      const replacement=camera.harmony.enemies[f.enemyArt];
      return replacement && !camera.fighterAnimation(f).enemyImage?.src.endsWith(replacement);
    })) throw new Error("Missing painted enemy");
    const out = Object.assign(document.createElement("canvas"),{width:844,height:390});
    const ctx = out.getContext("2d");
    const frames = [], trace = [], participants = game.players.map(f=>f.id);
    const ticks = move ? 126 : tour ? 72 : 1;
    for(let i=0;i<ticks;i++){
      const command = tour && i===12 ? "jump" : i===(rewind?48:7) ? move : null;
      const x = rewind && i<30 ? -1 : tour && i<32 ? 1 : 0;
      const events=(move || tour) ? game.step({x,y:0,held:{},pressed:new Set(command?[command]:[])}) : [];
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
    const enemyClip=enemyPose ? camera._details.find(detail=>detail.f.slot===1)?.clipInfo?.pose : null;
    return {frames,trace,hp,participants,enemyClip};
  },{...options,compare41:polish});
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
      await page.goto(base+"/health?renderer=canvas2d&visualHarmony="+(polish?(pilot?41:1):Number(pilot)));
      return page;
    }));
    const [old,updated]=pages;
    const only=process.argv.find(arg=>arg.startsWith("--only="))?.split("=")[1];
    if ((process.argv.includes("--audit") || rollout) && !only && !process.argv.includes("--clips-only")) {
      const tourBefore=[],tourAfter=[];
      const waves=await old.evaluate(async()=>{
        const {CH2_STAGES}=await import("/duel/ui/training/chapter2-data.mjs");
        return CH2_STAGES.map(stage=>stage.waves?.length || 1);
      });
      for(const chapter of [1,2])for(let stage=0;stage<6;stage++){
        for(let wave=0;wave<(chapter===2?waves[stage]:1);wave++){
          const tour=rollout && wave===0;
          const options={hero:"xiang",chapter,stage,wave,tour,shots:true};
          const result=await sample(old,{...options,pilot:false});
          const name=wave ? `audit-${chapter}-${stage+1}-wave${wave+1}` : `audit-${chapter}-${stage+1}`;
          fs.writeFileSync(path.join(output,name+"-before.jpg"),Buffer.from(result.frames[0],"base64"));
          if (rollout) {
            const candidate=await sample(updated,{...options,pilot:true});
            assert.deepEqual(candidate.hp,result.hp);
            assert.deepEqual(candidate.trace,result.trace);
            if(tour){tourBefore.push(...result.frames);tourAfter.push(...candidate.frames);}
            fs.writeFileSync(path.join(output,name+"-after.jpg"),Buffer.from(candidate.frames[0],"base64"));
          }
        }
      }
      if(rollout){
        writeClip(tourBefore,"stage-tour-before");
        writeClip(tourAfter,"stage-tour-after");
        for(const chapter of [1,2])for(const [pilot,page] of [[false,old],[true,updated]]){
          const shot=await sample(page,{hero:"xiang",chapter,stage:5,wave:0,pilot,phase:3,shots:true});
          if(chapter===1)assert.ok(shot.participants.includes("george") && shot.participants.includes("tr"));
          fs.writeFileSync(path.join(output,`boss-${chapter}-phase3-${pilot?"after":"before"}.jpg`),Buffer.from(shot.frames[0],"base64"));
        }
      }
    }
    if (polish) {
      const poses={Attack1:"attack",HitLight:"hit",Knockdown:"down",GetUp:"rise"};
      for(const [enemyPose,label] of Object.entries(poses)){
        for(const [pilot,page] of [[false,old],[true,updated]]){
          const sampleResult = await sample(page,{hero:"xiang",chapter:2,stage:0,wave:0,pilot,enemyPose,shots:true});
          if(pilot)assert.match(sampleResult.enemyClip ?? "",new RegExp(label+"\\.webp$"));
          fs.writeFileSync(path.join(output,`bamboo-${label}-${pilot?"after":"before"}.jpg`),Buffer.from(sampleResult.frames[0],"base64"));
        }
      }
    }
    const report = {};
    for(const [index,hero] of heroes.entries()){
      if(only && only!==hero)continue;
      if(rollout){
        const skinIds=await updated.evaluate(async id=>{
          const {readSkinCatalog}=await import("/duel/ui/rig-review/skins.mjs");
          return (await readSkinCatalog(id)).skin;
        },hero);
        for(const [n,skin] of skinIds.entries()){
          const opts={hero,chapter:2,stage:index%5,wave:0,skin,shots:true};
          for(const [version,page] of [[false,old],[true,updated]]){
            const sampleResult=await sample(page,{...opts,pilot:version});
            fs.writeFileSync(path.join(output,`skin-${hero}-${n}-${version?"after":"before"}.jpg`),
              Buffer.from(sampleResult.frames[0],"base64"));
          }
        }
      }
      const before = [], after = [];
      for(const move of moves){
        const opts={hero,chapter:2,stage:rollout?index%5:0,wave:rollout?0:2,move,shots:true};
        const a=await sample(old,{...opts,pilot:false});
        const b=await sample(updated,{...opts,pilot:true});
        assert.deepEqual(a.trace,b.trace);
        assert.deepEqual(a.hp,b.hp);
        const matching=([tick,kind,key,amount,sourceSlot])=>tick>7 && key===move && (sourceSlot==null || sourceSlot===0);
        const hits=b.trace.filter(event=>matching(event) && event[1]==="hit").sort((a,b)=>b[3]-a[3]);
        const moment=hits[0] ?? b.trace.find(event=>matching(event) && ["slash","support"].includes(event[1]));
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
    console.log(`PASS ${Object.keys(report).length} comparisons with identical event traces and end HP`);
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
