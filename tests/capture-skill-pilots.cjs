const assert=require("node:assert/strict");
const {spawnSync}=require("node:child_process");
const fs=require("node:fs");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3000";
const dir=process.env.CEM_EVIDENCE_DIR||"deployment/duel/rig-review/evidence";
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
 const comparison={};
 const quality=Number(process.env.CEM_CAPTURE_QUALITY)||1.4;
 const r05=process.argv.includes("--r05");
 const r06=process.argv.includes("--r06");
 const r04=process.argv.includes("--r04");
 const r03=process.argv.includes("--r03");
 const r01=process.argv.includes("--r01");
 const r02=process.argv.includes("--r02");
 const r05Opt=process.argv.includes("--r05-opt");
 const remaining=process.argv.includes("--remaining");
 const production=remaining?"r07-r09":r05Opt?"r05":r06?"r06":r02?"r02":r01?"r01":r03?"r03":r04?"r04":r05?"r05":null;
 const prefix=r05Opt?"r05-optimization":production?production+"-production":"polish";
 try{
  for(const version of process.env.CEM_CAPTURE_REVERSE==="1"?["after","before"]:["before","after"]){
   const page=await browser.newPage({viewport:{width:500,height:300}});
   const flag=remaining?"finalArt":r05Opt?"r05Optimize":production?production+"Art":"pilotPolish";
   await page.goto(base+"/health?renderer=canvas2d&pilotMotion=1&"+flag+"="+(version==="before"?0:1));
   for(const id of (remaining?["min","wei","yun"]:r05Opt?["xuan"]:r06?["chi"]:r02?["sheng"]:r01?["fu"]:r03?["xiang"]:r04?["qi"]:r05?["xuan"]:["fu","xiang","xuan","qi"]))for(const key of ["skill1","skill2","awaken"]){
    const result=await page.evaluate(async({id,key,production,version,r05Opt,quality})=>{
     const [{GameLoop},{CameraController},{EffectManager},{createRigPainter,cleanReference},{SkinManager,readSkinCatalog}]=await Promise.all(
       ["training/engine","training/render","training/vfx","rig-review/sandbox","rig-review/skins"].map(name=>import("/duel/ui/"+name+".mjs")));
     {
      const art=new Image();
      art.src="/duel/art/vfx/skill-pilots.webp";
      await art.decode();
      if(production&&(version==="after"||r05Opt)){
       const extra=new Image();extra.src="/duel/art/vfx/"+production+"-production.webp";
       await extra.decode();
      }
     }
     const game=new GameLoop(id,{mode:"duel",lineup:[id,production==="r02"?"fu":"sheng"],map:"lawn"});
     const [hero,target]=game.players;
     Object.assign(hero,{x:350,y:385,face:1});
     Object.assign(target,{x:production==="r07-r09" && id==="wei" && key==="awaken"?490:production==="r06"&&key==="skill1"?535:production==="r03"&&key==="skill2"?535:production==="r05"&&key==="skill1"?565:id==="xiang"&&key==="awaken"?590:id==="xuan"&&key==="skill2"?445:id==="fu"&&key==="skill1"?530:457,y:385,face:-1});
     const canvas=document.createElement("canvas");
     canvas.style.cssText="width:480px;height:260px";
     document.body.append(canvas);
     const camera=new CameraController(canvas);
     camera.setQuality(quality);camera.resize();
     const effects=new EffectManager();
     effects.shakeEnabled=false;
     await camera.preloadLineup(game.players,game.map);
     const source=new Image();
     source.src="/duel/art/"+id+"_action.png";
     await source.decode();
     const approved=cleanReference(source);
     const wardrobe=new SkinManager({approved,character:id});
     const catalog=await readSkinCatalog(id);
     await wardrobe.select(Object.fromEntries(Object.entries(catalog).map(([kind,ids])=>[kind,ids[0]])));
     const painter=createRigPainter(approved,wardrobe,{character:id});
     let targetPainter;
     if(production==="r04"){
      const targetSource=new Image();
      targetSource.src="/duel/art/sheng_action.png";
      await targetSource.decode();
      const approvedTarget=cleanReference(targetSource);
      const targetWardrobe=new SkinManager({approved:approvedTarget,character:"sheng"});
      const targetCatalog=await readSkinCatalog("sheng");
      await targetWardrobe.select(Object.fromEntries(Object.entries(targetCatalog).map(([kind,ids])=>[kind,ids[0]])));
      targetPainter=createRigPainter(approvedTarget,targetWardrobe,{character:"sheng",network:true});
     }
     let rigDraws=0;
     camera.reviewSprite=(f,...args)=>{
      if (f.slot!==0) return targetPainter?.sprite(f,...args)??null;
      const sprite=painter.sprite(f,...args);
      if (sprite?.transient)rigDraws++;
      return sprite;
     };
     const out=Object.assign(document.createElement("canvas"),{width:480,height:260});
     const ctx=out.getContext("2d"),frames=[],events=[],times=[],renderTimes=[];
     for(let warm=0;warm<16;warm++)camera.draw(game,[],1,1/30,null,effects);
     let best=null,pickScore=-1,peakProjectiles=0,rootAge=0,lastImpact=-999,slamTick=-999,slamFrame=null;
     const input=key=>({x:0,y:0,held:{},pressed:new Set(key?[key]:[])});
     const ticks=id==="xiang"&&key==="awaken"?190:124;
     for(let tick=0;tick<ticks;tick++){
      const start=performance.now();
      const counter=production==="r02" && key==="skill2";
      const rewind=production==="r07-r09" && id==="min" && key==="skill2";
      const playerInput=input(tick===(rewind?49:7)?key:null);
      if(rewind && tick<31)playerInput.x=1;
      if(counter && tick>=42)playerInput.held={guard:true};
      const ev=game.step(playerInput,input(counter && tick===52?"attack":null));
      events.push(...ev.map(e=>[tick,e.kind,e.amount,e.move,e.pulse]));
      if(ev.some(e=>e.kind==="hit"))lastImpact=tick;
      if(ev.some(e=>production==="r02" && e.kind==="slash" && e.move==="awaken" && e.pulse===1 ||
        production==="r06" && e.kind==="hit" && e.vfxKind==="metal_slam"))slamTick=tick;
      effects.add(ev,game.players);
      peakProjectiles=Math.max(peakProjectiles,game.projectiles.length);
      if(tick%2!==0)continue;
      const rendering=performance.now();
      camera.draw(game,[],1,1/30,null,effects);
      const done=performance.now();
      times.push(done-start);
      renderTimes.push(done-rendering);
      if(r05Opt)continue;
      ctx.drawImage(canvas,0,0,480,260);
      ctx.drawImage(camera.overlay,0,0,480,260);
      const frame=out.toDataURL("image/jpeg",.81).split(",")[1];
      frames.push(frame);
      if(slamTick>=0 && tick-slamTick>=4 && !slamFrame)slamFrame=frame;
      if(target.bindKind)rootAge++;
      const active=hero.move && hero.age>=hero.move.start && hero.age<hero.move.activeEnd;
      const traveling=game.projectiles.filter(p=>!p.delay).length;
      const fullyGrown=game.props.some(p=>p.decoy&&p.until-game.tick<248);
      const finalFrame=production==="r07-r09" && (rewind?tick>=58 && tick<=64:
        (id==="min" && key==="awaken" || id==="wei" && key==="awaken" || id==="yun" && key==="skill1") && traveling>0);
      const mature=finalFrame || (production==="r06" && (key==="skill1" && game.projectiles.some(p=>p.kind==="magnetic_blade" && p.age>=6) || key==="awaken" && rootAge>=5 && target.bindKind==="metal")) || (production==="r02" && (key==="skill2" && tick-lastImpact<=4 && lastImpact>60 || key==="awaken" && hero.shieldUntil>game.tick && hero.age>=24 && hero.age<30) || production==="r01" && key==="skill1" && game.projectiles.some(p=>p.kind==="flame_fist" && p.age>=4)) ||
        (production==="r05" && (rootAge>=19 && target.bindKind==="roots" || game.projectiles.some(p=>p.kind==="thorn_field" && p.age>=17))) ||
        (production==="r03" && (key==="skill2" && traveling>=3 || key==="awaken" && traveling>=5)) ||
        (production==="r04" && (rootAge>=15 && target.bindKind==="crystal" || key==="skill2" && tick-lastImpact<=6 && lastImpact>28));
      const score=(mature?25:0)+(fullyGrown?20:0)+(active?4:0)+traveling*4+game.props.filter(p=>p.decoy).length*3+
        Math.min(rootAge,6)*(target.bindKind?.9:0)+(tick-lastImpact<=4?3:0);
      if(score>pickScore){best=frame;pickScore=score;}
     }
     canvas.remove();
     if(!r05Opt&&!best) throw Error("No frame captured");
     times.sort((a,b)=>a-b);
     renderTimes.sort((a,b)=>a-b);
     return {frames,best,slamFrame,events,rigDraws,renderP95:renderTimes[Math.floor(renderTimes.length*.95)],quality,hp:target.hp,peakProjectiles,mean:times.reduce((a,b)=>a+b,0)/times.length,p95:times[Math.floor(times.length*.95)]};
    },{id,key,version,production,r05Opt,quality});
    const {frames,best,slamFrame,...trace}=result;
    assert.ok(trace.rigDraws>0,id+" "+key+" uses rig");
    const name=prefix+"-"+id+"-"+key+"-"+version;
    if(!r05Opt){
     const ff=spawnSync("ffmpeg",["-y","-loglevel","error","-f","image2pipe","-framerate","30","-i","pipe:0",
       "-c:v","libx264","-crf","26","-pix_fmt","yuv420p","-movflags","+faststart",dir+"/"+name+".mp4"],
       {input:Buffer.concat(frames.map(frame=>Buffer.from(frame,"base64")))});
     assert.equal(ff.status,0,ff.stderr?.toString());
     fs.writeFileSync(dir+"/"+name+".jpg",Buffer.from(best,"base64"));
     if(slamFrame)fs.writeFileSync(dir+"/"+name+"-slam.jpg",Buffer.from(slamFrame,"base64"));
    }
    const marker=id+"-"+key;
    comparison[marker]??={};
    comparison[marker][version]=trace;
    if(comparison[marker].before&&comparison[marker].after){
     assert.deepEqual(comparison[marker].after.events,comparison[marker].before.events,marker);
     assert.equal(comparison[marker].after.hp,comparison[marker].before.hp,marker);
    }
    console.log(name,trace.hp,trace.mean.toFixed(2),trace.p95.toFixed(2));
   }
   await page.close();
  }
  fs.writeFileSync(dir+"/"+prefix+"-comparison.json",JSON.stringify(comparison));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
