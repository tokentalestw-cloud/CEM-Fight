const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3000";

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true});
  const errors=[]; page.on("pageerror",error=>errors.push(error.message));
  await page.goto(base+"/training/?r01rig=1&rigCrop=1&staticBackground=1"+(process.env.CEM_DEPTH_CAST==="1"?"&visualHarmony=60":""));
  await page.waitForFunction(()=>window.__cemEngine3?.camera.reviewSkinStats&&window.__cemEngine3.camera.staticBackgroundImage);
  const result=await page.evaluate(async()=>{
   const root="/duel/ui/";
   const [{GameLoop},{pilotRigs},{actions,reviewFighter},{readSkinCatalog,SkinManager},{createRigPainter,cleanReference}]=await Promise.all([
    import(root+"training/engine.mjs"),import(root+"rig-review/pilot-rigs.mjs"),import(root+"rig-review/actions.mjs"),
    import(root+"rig-review/skins.mjs"),import(root+"rig-review/sandbox.mjs")
   ]);
   const ids=["fu","sheng","xiang","qi","xuan","chi","min","wei","yun"];
   let states=0,outfits=0,cropped=0,faces=0;
   const ledger={};
   const input=(...pressed)=>({x:0,y:0,held:{guard:pressed.includes("guard")},pressed:new Set(pressed)});
   const actor=()=>({stature:()=>1});
   function fight(character,move,scenario,draw){
    const game=new GameLoop(character,{mode:"duel"});
    const [p1,p2]=game.players;
    Object.assign(p1,{x:470,y:375,face:1,energy:p1.maxEnergy});
    Object.assign(p2,{x:535,y:375,face:-1,hp:scenario==="ko"?1:p2.hp});
    const logs=[];
    let castTick=null;
    for(let i=0;i<180;i++){
     const event=game.step(i===5?input(move):input(),scenario==="guard"?input("guard"):input());
     if(p1.moveKey===move&&p1.move&&castTick===null)castTick=game.tick;
     if(draw)draw(p1);
     for(const e of event)logs.push([game.tick,e.kind,e.amount??null,e.sourceSlot??null,e.targetSlot??null]);
     if(game.result!==null)break;
    }
    return {logs,castTick,result:game.result,hp:p2.hp,energy:p1.energy,tick:game.tick};
   }
   const matrix={e:0,f:0};
   const makeCanvas=(w,h)=>Object.assign(document.createElement("canvas"),{width:w,height:h});
   function pixels(command,full){
    const image=command.image;
    const w=image.width,h=image.height;
    const ctx=makeCanvas(w,h).getContext("2d",{willReadFrequently:true});
    if(full)ctx.drawImage(image,0,0);
    else{
     const {x,y,w,h}=command.srcRect;
     ctx.drawImage(image,x,y,w,h,x,y,w,h);
    }
    return ctx.getImageData(0,0,w,h).data;
   }
   for(const id of ids){
    const image=new Image();image.src="/duel/art/"+id+"_action.png";await image.decode();
    const wardrobe=new SkinManager({approved:cleanReference(image),character:id});
    const catalog=await readSkinCatalog(id);
    const painter=createRigPainter(wardrobe.approved,wardrobe,{character:id,network:true});
    const pilot=pilotRigs[id];
    const make=pilot?.fighter??reviewFighter;
    const clips=pilot?.actions??actions;
    const scenarios=[["attack","hit"],["attack","guard"],["attack","ko"],["skill1","hit"],["skill2","hit"],["awaken","hit"]];
    const baseline=scenarios.map(([move,test])=>fight(id,move,test));
    if(!baseline[1].logs.some(entry=>entry[1]==="block"))throw new Error(id+" guard scenario never blocked");
    if(baseline.slice(3).some(trace=>trace.castTick===null))throw new Error(id+" skill scenario never cast");
    ledger[id]={skins:[],results:baseline.map(({logs,...rest})=>({...rest,events:logs.length}))};
    for(const skin of catalog.skin){
     await wardrobe.select({skin,weapon:catalog.weapon[0],accessory:catalog.accessory[0]});
     outfits++;
     for(const [state,clip] of Object.entries(clips)){
      const f=make(state,Math.floor(clip.ticks/2));
      f.face=states%2?-1:1;
      const command=painter.sprite(f,actor(),0,0,0,1,matrix,1,1);
      if(!command?.transient)throw new Error(id+" "+state+" missed rig");
      states++;
      if(command.srcRect&&command.srcRect.w*command.srcRect.h<command.image.width*command.image.height)cropped++;
      if((command.quad[2]-command.quad[0])*f.face<=0)throw new Error("Mirroring failed");
      faces++;
      if(["Attack1","Skill3","Knockdown"].includes(state)){
       const actual=pixels(command,false),expected=pixels(command,true);
       if(actual.some((value,index)=>value!==expected[index]))throw new Error(id+" crop lost coverage in "+state);
      }
     }
     const candidate=scenarios.map(([move,test])=>fight(id,move,test,
      f=>painter.sprite(f,actor(),f.x,f.y,f.z,1,matrix,1,1)));
     if(JSON.stringify(candidate)!==JSON.stringify(baseline))throw new Error(id+" combat diverged");
     ledger[id].skins.push(skin);
    }
   }
   return {states,outfits,cropped,faces,ledger,staticLayer:!!window.__cemEngine3.camera.staticBackgroundImage};
  });
  assert.equal(result.states,629);
  assert.equal(result.outfits,19);
  assert.equal(result.cropped,result.states);
  assert.ok(result.staticLayer);
  for(const data of Object.values(result.ledger)){
   assert.equal(data.results[2].result,0);
   assert.equal(data.results[2].hp,0);
  }
  const backgroundDelta=await page.evaluate(()=>{
   const {camera,game,effects}=window.__cemEngine3;
   const layer=camera.staticBackground;
   const main=camera.canvas;
   const temp=document.createElement("canvas");
   temp.width=main.width;
   temp.height=main.height;
   const ctx=temp.getContext("2d",{willReadFrequently:true});
   camera.draw(game,[],1,0,null,effects);
   ctx.drawImage(main,0,0);
   const separated=ctx.getImageData(0,0,temp.width,temp.height).data;
   const source=camera.staticBackgroundImage;
   camera.staticBackground=null;camera.staticBackgroundImage=null;
   try{camera.draw(game,[],1,0,null,effects);}
   finally{camera.staticBackground=layer;camera.staticBackgroundImage=source;}
   ctx.clearRect(0,0,temp.width,temp.height);ctx.drawImage(main,0,0);
   const inline=ctx.getImageData(0,0,temp.width,temp.height).data;
   return inline.reduce((sum,value,i)=>sum+Math.abs(value-separated[i]),0)/inline.length;
  });
  assert.ok(backgroundDelta<.5,"static background mean pixel difference "+backgroundDelta);
  result.backgroundDelta=backgroundDelta;
  await page.locator(".lab-settings summary").click();
  await page.selectOption("#character","min");
  await page.waitForURL(/r07rig=1/);
  await page.waitForFunction(()=>window.__cemEngine3?.game.players[0].id==="min"&&window.__cemEngine3?.camera.reviewSkinStats);
  assert.match(page.url(),/rigCrop=1/);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify(result,null,2));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
