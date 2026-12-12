// Exercise each tick of the rig review clips. A clamped crop can pass pixel
// comparisons against its own canvas even if the canvas already lost a head.
const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3000";
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try{
    const page=await browser.newPage();
    for(const surface of ["native","low"]){
      await page.goto(base+"/health?visualHarmony=60&rigSurface="+surface);
      const result=await page.evaluate(async()=>{
        const [{pilotRigs},{reviewFighter,actions},{setupDuelSkins},{readSkinCatalog}]=await Promise.all(
          ["pilot-rigs","actions","duel-skins","skins"].map(n=>import("/duel/ui/rig-review/"+n+".mjs")));
        const camera={},load=await setupDuelSkins(camera);
        const anim={stature:()=>1},matrix={e:0,f:0};
        let minMargin=Infinity,frames=0,clips=0;
        const failures=[];
        for(const id of ["fu","sheng","xiang","qi","xuan","chi","min","wei","yun"]){
          const pilot=pilotRigs[id];
          const catalog=await readSkinCatalog(id);
          for(const [index,skin] of catalog.skin.entries()){
            const cosmetics={skin,weapon:catalog.weapon[index%catalog.weapon.length],accessory:catalog.accessory[index%catalog.accessory.length]};
            await load([{id,slot:0,cosmetics}]);
            for(const [state,clip] of Object.entries(pilot?.actions??actions)){
              clips++;
              for(let age=0;age<clip.ticks;age++){
                const f=(pilot?.fighter??reviewFighter)(state,age);
                Object.assign(f,{slot:0,cosmetics,face:age%2?-1:1});
                const cmd=camera.reviewSprite(f,anim,0,0,0,1,matrix,1,1);
                const {x,y,w,h}=cmd.srcRect;
                const margin=Math.min(x,y,cmd.image.width-x-w,cmd.image.height-y-h);
                if(margin<1 && failures.length<8)failures.push([id,skin,state,age,margin]);
                minMargin=Math.min(minMargin,margin);
                frames++;
              }
            }
          }
        }
        return {frames,clips,minMargin,failures};
      });
      console.log(surface,result);
      assert.equal(result.clips,629);
      assert.deepEqual(result.failures,[]);
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
