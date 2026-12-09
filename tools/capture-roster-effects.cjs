const {spawnSync}=require("node:child_process");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
 try{
  const page=await browser.newPage();
  await page.goto((process.env.CEM_TEST_URL||"http://localhost:3000")+"/health?renderer=canvas2d&rigCrop=1");
  const result=await page.evaluate(async mode=>{
   const root="/duel/ui/";
   const [{GameLoop},{CameraController},{EffectManager},{createRigPainter,cleanReference},{SkinManager,readSkinCatalog}]=
    await Promise.all(["training/engine","training/render","training/vfx","rig-review/sandbox","rig-review/skins"].map(name=>import(root+name+".mjs")));
   const ids=["sheng","chi","min","wei","yun"];
   const fixtures=await Promise.all(ids.map(async id=>{
    const game=new GameLoop(id,{mode:"duel",lineup:[id,"xiang"]});
    game.map="lawn";
    const [hero,enemy]=game.players;
    Object.assign(hero,{x:420,y:385,face:1});
    Object.assign(enemy,{x:510,y:385,face:-1});
    const canvas=document.createElement("canvas");
    canvas.style.cssText="width:320px;height:166px";document.body.append(canvas);
    const camera=new CameraController(canvas);camera.setQuality(1.4);camera.resize();
    const e=new EffectManager();e.quality=1.4;e.shakeEnabled=false;
    if(mode==="before")e.rosterEffects.add=()=>false;
    const source=new Image();source.src="/duel/art/"+id+"_action.png";await source.decode();
    const wardrobe=new SkinManager({approved:cleanReference(source),character:id});
    const catalog=await readSkinCatalog(id);
    await wardrobe.select(Object.fromEntries(Object.entries(catalog).map(([key,arr])=>[key,arr[0]])));
    const painter=createRigPainter(wardrobe.approved,wardrobe,{character:id});
    camera.reviewSprite=(f,...args)=>f.slot===0?painter.sprite(f,...args):null;
    await camera.preloadLineup(game.players,game.map);
    return {game,hero,enemy,camera,canvas,e,trace:[],ms:[],maxEffects:0};
   }));
   const out=Object.assign(document.createElement("canvas"),{width:960,height:332});
   const ctx=out.getContext("2d"),inputs=(x=0,key=null)=>({x,y:0,held:{},pressed:new Set(key?[key]:[])});
   const frames=[];
   for(let tick=0;tick<245;tick++){
    const move=tick===8?"skill1":tick===77?"skill2":tick===151?"awaken":null;
    fixtures.forEach((f,i)=>{
     const {game,hero,enemy,camera,canvas,e}=f;
     if(move){Object.assign(hero,{x:430,y:385,face:1,energy:hero.maxEnergy});Object.assign(enemy,{x:510,y:385,face:-1});}
     const start=performance.now();
     const ev=game.step(inputs(0,move),inputs());
     for(const h of ev)if(["skill-prep","slash","hit","block"].includes(h.kind))f.trace.push([game.tick,h.kind,h.move??null,h.amount??null]);
     e.add(ev,game.players);
     if(tick%2===0){
      camera.draw(game,[],1,1/30,null,e);
      f.ms.push(performance.now()-start);
      const x=i%3*320,y=Math.floor(i/3)*166;
      ctx.drawImage(canvas,x,y,320,166);ctx.drawImage(camera.overlay,x,y,320,166);
      ctx.fillStyle="#142234";ctx.fillRect(x+5,y+5,84,18);ctx.fillStyle="#fff";ctx.font="12px monospace";
      ctx.fillText(hero.id+" "+hero.state,x+8,y+18);
      f.maxEffects=Math.max(f.maxEffects,e.activeCount);
     }
    });
    if(tick%2===0)frames.push(out.toDataURL("image/jpeg",.76).split(",")[1]);
   }
   return {frames,fixtures:fixtures.map(({hero,enemy,trace,maxEffects,ms})=>{
    const sorted=ms.sort((a,b)=>a-b);
    return {id:hero.id,trace,hp:enemy.hp,maxEffects,meanCpuMs:ms.reduce((sum,v)=>sum+v,0)/ms.length,p95CpuMs:sorted[Math.floor(ms.length*.95)]};
   })};
  },process.argv[3]);
  const render=spawnSync("ffmpeg",["-y","-loglevel","error","-f","image2pipe","-framerate","30","-i","pipe:0","-c:v","libx264","-crf","27","-pix_fmt","yuv420p","-movflags","+faststart",process.argv[2]],
    {input:Buffer.concat(result.frames.map(f=>Buffer.from(f,"base64")))});
  if(render.status!==0)throw new Error(render.stderr.toString());
  console.log(JSON.stringify(result.fixtures));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
