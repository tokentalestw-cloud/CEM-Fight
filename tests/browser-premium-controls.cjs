const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3000";
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base+"/training/?p1=fu");
  await page.waitForFunction(()=>document.querySelector("#touch")?.dataset.controlTheme==="fu");
  const results=await page.evaluate(async()=>{
   const {profiles}=await import("/duel/ui/training/moves.mjs");
   const {createTouchSkillDisplay}=await import("/duel/ui/training/touch-skills.mjs");
   const root=document.querySelector("#touch"), update=createTouchSkillDisplay(root);
   const result=[];
   for(const id of ["fu","sheng","xiang","qi","xuan","chi","min","wei","yun"]){
    update(profiles[id],{skill1:0,skill2:0,awaken:0},1000);
    const buttons=[...root.querySelectorAll(".actions button")];
    result.push({id,theme:root.dataset.controlTheme,icons:buttons.filter(b=>b.querySelector(".cem-emblem path")).length,frames:buttons.filter(b=>b.querySelector(".cem-frame path")).length,ready:root.querySelector('[data-action="awaken"]').classList.contains("ultimate-ready")&&buttons.filter(b=>b.dataset.skillState==="ready"&&b.querySelector("small").textContent==="可施放").length===3,labels:buttons.map(b=>b.querySelector("b").textContent)});
    update(profiles[id],{skill1:1.5,skill2:0,awaken:0},0);
    const s1=root.querySelector('[data-action="skill1"]');
    result[result.length-1].cooling=s1.classList.contains("cooling")&&s1.querySelector("small").textContent==="1.5";
    const s2=root.querySelector('[data-action="skill2"]');
    result[result.length-1].unavailable=s2.classList.contains("unavailable")&&s2.dataset.skillState==="energy"&&s2.querySelector("small").textContent.includes("缺");
    result[result.length-1].readable=getComputedStyle(s2).opacity==="1"&&getComputedStyle(s2.querySelector("b")).color==="rgb(255, 255, 255)"&&parseFloat(getComputedStyle(s2.querySelector("b")).fontSize)>=11&&s1.dataset.skillState==="cooldown";
    update(profiles[id],{skill1:0,skill2:0,awaken:0},1000,1,{hp:100,state:"Idle",immobilizedUntil:20},10);
    result[result.length-1].locked=s2.dataset.skillState==="locked"&&s2.querySelector("small").textContent==="束縛中";
   }
   return result;
  });
  for(const row of results){assert.equal(row.id,row.theme);assert.equal(row.icons,7);assert.equal(row.frames,7);assert.ok(row.ready&&row.cooling&&row.unavailable&&row.readable&&row.locked,JSON.stringify(row));assert.deepEqual(row.labels,["閃避","防禦","跳躍","技能1","技能2","大絕","攻擊"]);}
  for(const [width,height] of [[667,375],[844,390],[932,430]]){
   await page.setViewportSize({width,height});
   const boxes=await page.locator("#touch .actions button").evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width}}));
   assert.ok(boxes.every(r=>r.width>34&&r.left>=0&&r.top>=0&&r.right<=width+1&&r.bottom<=height+1),JSON.stringify(boxes));
   for(const [i,a] of boxes.entries())for(const b of boxes.slice(i+1))assert.ok(Math.min(a.right,b.right)-Math.max(a.left,b.left)<4||Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)<4);
  }
  assert.deepEqual(errors,[]);
  console.log("PASS nine themed control sets, seven original hitboxes, ready/cooldown/energy states and three landscape sizes");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
