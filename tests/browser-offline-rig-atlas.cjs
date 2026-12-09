const assert = require("node:assert/strict");
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.CEM_TEST_URL || "http://localhost:3000";

async function main() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try {
    for (const [character,flag] of [["fu","r01rig"],["xiang","r03rig"]]) {
      const page = await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
      const errors=[];
      page.on("pageerror", error=>errors.push(error.message));
      await page.goto(base+`/training/?${flag}=1&rigMode=offline&rigCrop=1`);
      await page.waitForFunction(()=>window.__cemEngine3?.camera.reviewSkinStats?.()?.offline?.bytes>0);
      await page.waitForFunction(()=>window.__cemEngine3.camera.reviewSkinStats().rendered==="offline");
      const result = await page.evaluate(async character=>{
        const root="/duel/ui/rig-review/";
        const [{createRigPainter,cleanReference},{SkinManager},{pilotRigs},{reviewFighter},
          {loadOfflineAtlas,offlineOutfits},{GameLoop}]=await Promise.all([
            ...["sandbox","skins","pilot-rigs","actions","offline-atlas"].map(name=>import(root+name+".mjs")),
            import("/duel/ui/training/engine.mjs")
          ]);
        const image=new Image();
        image.src="/duel/art/"+character+"_action.png";
        await image.decode();
        const source=cleanReference(image);
        const wardrobe=new SkinManager({approved:source,character});
        const outfit=offlineOutfits[character];
        await wardrobe.select(outfit);
        const live=createRigPainter(source,wardrobe,{character});
        const exported=createRigPainter(source,wardrobe,{character});
        await exported.prepareOffline(outfit);
        const book=await loadOfflineAtlas(character);
        const samples=[];
        const options=[{stature:()=>1},220,275,0,1,{e:0,f:0},1,1];
        const compare=document.createElement("canvas");
        compare.width=440;compare.height=330;
        const ctx=compare.getContext("2d",{willReadFrequently:true});
        function read(command){
          const {srcRect:s,quad:q,image}=command;
          ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,440,330);
          ctx.setTransform((q[2]-q[0])/s.w,0,0,(q[5]-q[1])/s.h,q[0],q[1]);
          ctx.drawImage(image,s.x,s.y,s.w,s.h,0,0,s.w,s.h);
          return ctx.getImageData(0,0,440,330).data;
        }
        const make=pilotRigs[character]?.fighter??reviewFighter;
        for(const [state,clip] of Object.entries(book.clips)){
          for(const {age} of clip.frames)for(const face of [-1,1]){
            const f={...make(state,age),face};
            const candidate=exported.sprite(f,...options);
            if(!candidate?.offline)throw new Error("Offline frame missing for "+state);
            const actual=read(candidate),expected=read(live.sprite(f,...options));
            const mean=expected.reduce((sum,value,i)=>{
              const alpha=i-i%4+3;
              if(i%4===3)return sum+Math.abs(value-actual[i]);
              return sum+Math.abs(value*expected[alpha]-actual[i]*actual[alpha])/255;
            },0)/expected.length;
            samples.push({state,face,age,mean});
          }
        }
        const metrics={offline:0,live:0};
        const trace=painter=>{
          const game=new GameLoop(character,{mode:"duel"});
          const [player,enemy]=game.players;
          Object.assign(player,{x:470,y:375,face:1,energy:player.maxEnergy});
          Object.assign(enemy,{x:535,y:375,face:-1});
          const empty=()=>({x:0,y:0,held:{},pressed:new Set()});
          const sequence=["attack","skill1","skill2","awaken"];
          const logs=[];
          for(let tick=0;tick<240;tick++){
            const input=empty();
            if(tick%60===2)input.pressed.add(sequence[tick/60|0]);
            for(const event of game.step(input,empty()))logs.push([tick,event.kind,event.amount??null]);
            if(painter){
              const {offline}=painter.sprite(player,...options);
              metrics[offline?"offline":"live"]++;
            }
          }
          return {logs,hp:enemy.hp,energy:player.energy,tick:game.tick};
        };
        const expected=trace(null),actual=trace(exported);
        const fallback=!exported.sprite(make("RunLoop",11),...options)?.offline;
        const custom={...outfit,skin:character==="fu"?"fu-rescue":"campus"};
        await wardrobe.select(custom);
        await exported.prepareOffline(custom);
        const customLive=!exported.sprite(make("Attack1",6),...options)?.offline;
        return {samples:samples.length,maxMean:Math.max(...samples.map(s=>s.mean)),fallback,customLive,metrics,
          parity:JSON.stringify(actual)===JSON.stringify(expected), hits:actual.logs.filter(l=>l[1]==="hit").length};
      },character);
      assert.deepEqual(errors,[]);
      assert.ok(result.samples>=50&&result.maxMean<2&&result.parity&&result.fallback&&result.customLive);
      assert.ok(result.metrics.offline>0&&result.hits>0);
      console.log(JSON.stringify({character,...result}));
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
