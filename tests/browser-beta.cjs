const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://127.0.0.1:3117";
const art=process.env.CEM_ARTIFACTS;
const options={viewport:{width:844,height:390},isMobile:true,hasTouch:true,ignoreHTTPSErrors:true};
const ids=["fu","sheng","xiang","qi","xuan","chi","min","wei","yun"];
const maps=["lawn","cafeteria","library","plum","materials","delta"];
const names=["福哥","阿盛","阿祥","阿棋","小萱","小綺","阿民","薇薇","小雲"];
const wait=(page,test,arg)=>page.waitForFunction(test,arg,{timeout:45000});

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
 const errors=[];
 const page=async(opts={})=>{
   const p=await browser.newPage({...options,...opts});
   p.on("pageerror",e=>errors.push(e.message));
   p.on("requestfailed",r=>{if(!String(r.failure()?.errorText).includes("ERR_ABORTED"))errors.push(r.url()+" "+r.failure()?.errorText);});
   p.on("response",r=>{if(r.status()>=400)errors.push(r.status()+" "+r.url());});
   return p;
 };
 try{
  if(process.env.CEM_BETA_ONLINE_ONLY!=="1"){
  const p=await page();
  for(const route of ["/solo/","/alpha/","/duel/","/training/","/characters/"]){
   await p.goto(base+"/");
   await p.locator(`a[href="${route}"]`).click();
   assert.equal(new URL(p.url()).pathname,route);
  }
  await p.waitForSelector("#roster button");
  for(let i=0;i<9;i++){
   await p.locator("#roster button").nth(i).click();
   assert.equal(await p.locator("#name").innerText(),names[i]);
   await p.locator("#action").click();
   await p.locator("#pose").evaluate(img=>img.decode());
   await p.locator("#idle").click();
   await p.locator("#pose").evaluate(img=>img.decode());
  }
  console.log("PASS five homepage routes and nine profiles, action and idle artwork");

  for(let i=0;i<maps.length;i++){
   await p.goto(base+"/alpha/");
   const mode=["versus","teams","free"][i%3];
   await p.locator(`[data-mode=${mode}]`).click();
   await p.locator(`[data-id=${ids[i]}]`).click();
   await p.locator("#select-map").click();
   await p.locator(`[data-map=${maps[i]}]`).click();
   await wait(p,({map,mode})=>{
    const {game:g,camera}=window.__cemEngine3??{};
    return g?.mode===mode&&g.map===map&&g.tick>7&&camera.maps[map]?.naturalWidth>0;
   },{map:maps[i],mode});
   const matchState=await p.evaluate(()=>window.__cemEngine3.game.players.map(f=>f.team));
   assert.equal(matchState.length,mode==="versus"?2:4);
   assert.equal(new Set(matchState).size,mode==="free"?4:2);
   const x=await p.evaluate(()=>window.__cemEngine3.game.players[0].x);
   await p.keyboard.down("w");
   await wait(p,x=>window.__cemEngine3.game.players[0].x>x+10,x);
   await p.keyboard.up("w");
   if(art&&i===2)await p.screenshot({path:art+"/four.png"});
   await p.locator("#pause").click();
   const paused=await p.evaluate(()=>window.__cemEngine3.game.tick);
   await p.waitForTimeout(170);
   assert.equal(await p.evaluate(()=>window.__cemEngine3.game.tick),paused);
   await p.locator("#resume").click();
   await p.evaluate(()=>{
    const game=window.__cemEngine3.game,team=game.players[0].team;
    for(const foe of game.players)if(foe.team!==team){foe.hp=0;foe.state="Defeat";}
   });
   await p.locator("#retry").waitFor({state:"visible"});
   await p.locator("#retry").click();
   await wait(p,()=>window.__cemEngine3.game.tick>4&&window.__cemEngine3.game.result===null);
  }
  console.log("PASS six playable maps, 1v1, 2v2, FFA, movement, pause, results and restart");

  await p.goto(base+"/solo/?stage=5");
  await p.click("#campaign-confirm");
  await p.locator("#create").click();
  await p.click("#talk-skip");
  await wait(p,()=>window.__cemEngine3?.game?.soloStageIndex===0);
  for(let i=1;i<=5;i++){
   await p.evaluate(()=>window.__cemEngine3.game.players.slice(1).forEach(f=>{f.hp=0;f.state="Defeat";}));
   await p.click("#result-continue");
   await p.click("#talk-skip");
   await wait(p,i=>window.__cemEngine3.game.soloStageIndex===i,i);
  }
  await p.evaluate(()=>{const a=window.__cemEngine3.game.players[1];a.hp=Math.ceil(a.maxHp/5);});
  await wait(p,()=>window.__cemEngine3.game.players.length===4);
  if(art)await p.screenshot({path:art+"/boss.png"});
  await p.evaluate(()=>window.__cemEngine3.game.players.slice(1).forEach(f=>{f.hp=0;f.state="Defeat";}));
  await wait(p,()=>window.__cemEngine3.game.result===0);
  await p.click("#result-exit");
  await p.click("#ch1-stage-grid [data-stage-index='0']");
  await p.locator("#create").click();
  await p.click("#talk-skip");
  await wait(p,()=>window.__cemEngine3.game.soloStageIndex===0);
  await p.evaluate(()=>{window.__cemEngine3.game.players[0].hp=0;});
  await wait(p,()=>window.__cemEngine3.game.result===1);
  console.log("PASS solo locked entry, each stage transition, HY 20% reinforcements, victory, restart and defeat (QA state fixtures)");

  for(const id of ids){
   await p.goto(base+"/training/?p1="+id);
   await wait(p,id=>window.__cemEngine3?.game?.players[0].id===id,id);
   const active=(name)=>wait(p,name=>window.__cemEngine3.game.players[0].state===name,name);
   const setup=()=>p.evaluate(()=>{
    const [a,b]=window.__cemEngine3.game.players;
    Object.assign(a,{x:337,y:372,z:0,vz:0,vx:0,face:1});
    Object.assign(b,{x:482,y:372,z:0,vz:0,vx:0,invul:0});
   });
   await p.keyboard.press("j");await active("Attack1");await active("Idle");
   await p.keyboard.press("h");await active("HeavyAttack");await active("Idle");
   await p.keyboard.down("j");await p.waitForTimeout(490);await p.keyboard.up("j");
   await active("HeavyAttack");await active("Idle");
   await p.keyboard.press("Space");await active("JumpRise");await active("Idle");
   await p.keyboard.press("l");await active("Dodge");await active("Idle");
   await p.keyboard.down("k");await active("GuardLoop");await p.keyboard.up("k");await active("Idle");
   for(const [key,state] of [["u","Skill1"],["i","Skill2"],["p","Skill3"]]){
    await setup();await p.keyboard.press(key);await active(state);await active("Idle");
   }
   if(id==="xiang"&&art)await p.screenshot({path:art+"/training.png"});
  }
  console.log("PASS all nine played via browser: normal, heavy, charge-release, jump, dodge, guard and three skills");

  }

  const a=await page(),b=await page();
  let spliced=null,rejoined=false;
  await a.routeWebSocket("**/duel/ws", socket=>{
   const server=socket.connectToServer();
   if(!spliced)spliced=socket;
   server.onMessage(message=>{
    if(typeof message==="string"&&JSON.parse(message).rejoined)rejoined=true;
    socket.send(message);
   });
  });
  await Promise.all([a.goto(base+"/duel/"),b.goto(base+"/duel/")]);
  await a.locator("#create").click();
  await wait(a,()=>window.__cemEngine3?.netSession?.code);
  const room=await a.evaluate(()=>window.__cemEngine3.netSession.code);
  await b.locator("#code").fill(room);await b.locator("#join").click();
  await wait(a,()=>window.__cemEngine3.game.players.length===2);
  for(const [side,p] of [[1,a],[-1,b]]){
    await wait(p,sign=>window.__cemEngine3?.camera.astra?.side===sign,side);
    assert.ok(await p.evaluate(sign=>{
      const world=window.__cemEngine3.camera.astra;
      return (world.focus.x-world.camera.position.x)*sign>0;
    },side));
  }
  const other=await b.evaluate(()=>window.__cemEngine3.game.players[1].x);
  await b.keyboard.down("w");
  await wait(a,old=>window.__cemEngine3.game.players[1].x<old-10,other);
  await b.keyboard.up("w");
  console.log("PASS opposite team cameras and mirrored P2 forward");
  const isShared=await a.evaluate(()=>window.__cemEngine3.game.sharedCore);
  const x=await a.evaluate(()=>window.__cemEngine3.game.players[0].x);
  await a.keyboard.down("w");
  await wait(b,min=>window.__cemEngine3?.game.players[0].x>min,min(x));
  await a.keyboard.up("w");
  await spliced.close({code:1011,reason:"QA reconnect"});
  for(let attempt=0;attempt<50&&!rejoined;attempt++)await a.waitForTimeout(100);
  assert.equal(rejoined,true,"server must confirm the same room was resumed");
  const after=await a.evaluate(()=>window.__cemEngine3.game.players[0].x);
  await a.keyboard.down("w");
  await wait(b,min=>window.__cemEngine3?.game.players[0].x>min,min(after));
  await a.keyboard.up("w");
  const hp=await b.evaluate(()=>window.__cemEngine3.game.players[1].hp);
  await a.keyboard.down("w");
  await wait(a,()=>{const [x,y]=window.__cemEngine3.game.players;return Math.abs(x.x-y.x)<95;});
  await a.keyboard.up("w");
  await a.keyboard.press("j");
  await wait(b,hp=>window.__cemEngine3.game.players[1].hp<hp,hp);
  if(process.env.CEM_FULL_KO==="1"){
   assert.equal(isShared,true);
   assert.equal(hp,460,"opponent must start at full health");
   for(let n=0;n<520;n++){
    const [one,two]=await a.evaluate(()=>window.__cemEngine3.game.players.map(({x,y,z,face,hp,state,invul,cooldown,energy})=>({x,y,z,face,hp,state,invul,cooldown,energy})));
    if(two.hp<=0)break;
    if(process.env.CEM_KO_TRACE && n%35===0)console.log(JSON.stringify({n,one,two}));
    if(two.invul>5||two.z>45||one.state!=="Idle"&& !["Walk","RunStop"].includes(one.state)){
      await a.waitForTimeout(100);continue;
    }
    const move=one.x<=two.x?"w":"s";
    if(Math.abs(one.y-two.y)>23){
      const lane=one.y<two.y?"d":"a";await a.keyboard.down(lane);await a.waitForTimeout(82);await a.keyboard.up(lane);
    }else if(Math.abs(one.x-two.x)>95||one.face*(two.x-one.x)<0){
      await a.keyboard.down(move);await a.waitForTimeout(95);await a.keyboard.up(move);
    }
    else {
      const key=one.energy>=48&&!one.cooldown.awaken?"p":one.energy>=21&&!one.cooldown.skill1?"u":"h";
      await a.keyboard.press(key);await a.waitForTimeout(160);
    }
   }
   assert.equal(await b.evaluate(()=>window.__cemEngine3.game.players[1].hp),0,"all full-health damage must be dealt via inputs");
   await wait(a,()=>window.__cemEngine3.game.players[0].state==="Victory");
   await wait(b,()=>window.__cemEngine3.game.players[1].state==="Defeat");
   assert.match(await a.locator("#status").textContent(),/勝利/);
   assert.match(await b.locator("#status").textContent(),/敗北/);
   if(art)await a.screenshot({path:art+"/ko.png"});
   await a.locator("#leave").click();await b.locator("#lobby").waitFor({state:"visible"});
   await a.locator("#create").click();
   await wait(a,old=>window.__cemEngine3.netSession?.code!==old,room);
   const fresh=await a.evaluate(()=>window.__cemEngine3.netSession.code);
   await b.locator("#code").fill(fresh);await b.locator("#join").click();
   await wait(b,()=>window.__cemEngine3.game.players.length===2&&window.__cemEngine3.game.players.every(f=>f.hp===f.maxHp));
   console.log("PASS browser full-health KO, synchronized victory/defeat, new room and full health restart");
  }
  if(art)await b.screenshot({path:art+"/duel.png"});
  await a.locator("#leave").click();
  await b.locator("#lobby").waitFor({state:"visible"});
  assert.deepEqual(errors,[]);
  console.log("PASS two independent browser contexts, room create/join, movement replication, reconnect and leave; sharedCore="+isShared);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
function min(x){return x+15;}
