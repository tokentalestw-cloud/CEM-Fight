const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=process.env.CEM_TEST_URL||"http://localhost:3000";
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
    args:["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
  try{
    const page=await browser.newPage();
    const reference={};
    for(const variant of ["baseline","mask","affine","idle","geometry","all","cache","gpu"]){
      await page.goto(base+"/health?rigLab="+variant);
      const result=await page.evaluate(async()=>{
        const {setupDuelSkins}=await import("/duel/ui/rig-review/duel-skins.mjs");
        const {reviewFighter}=await import("/duel/ui/rig-review/actions.mjs");
        const {pilotRigs}=await import("/duel/ui/rig-review/pilot-rigs.mjs");
        const {SpriteBatch}=await import("/duel/ui/training/gpu-sprites.mjs");
        const camera={};
        const sync=await setupDuelSkins(camera);
        const anim={stature:()=>1};
        const coordinates=[anim,0,0,0,1,{e:0,f:0},1,1];
        const ids=["xiang","fu","sheng","qi"];
        const fighters=ids.map((id,slot)=>({
          ...(pilotRigs[id]?.fighter("Idle",0)??reviewFighter("Idle",0)),slot,
          cosmetics:{skin:{xiang:"adventure",fu:"fu-rescue",sheng:"sheng-alt",qi:"qi-alt"}[id],
            weapon:{xiang:"iron",fu:"fu-unarmed",sheng:"sheng-equipment",qi:"qi-equipment"}[id],
            accessory:id==="xiang"?"pin":"default"}
        }));
        sync(fighters);
        const begin=performance.now();
        while(!fighters.every(f=>camera.reviewSprite(f,...coordinates))){
          if(performance.now()-begin>7500)throw new Error("Missing review asset");
          await new Promise(resolve=>setTimeout(resolve,20));
        }
        const canvas=document.createElement("canvas");
        canvas.width=canvas.height=160;
        const ctx=canvas.getContext("2d",{willReadFrequently:true});
        const snapshots=[];
        for(const fighter of fighters){
          const make=pilotRigs[fighter.id]?.fighter??reviewFighter;
          for(const [state,age] of [["Idle",0],["Idle",9],["Attack1",7],["Skill1",10],["GuardLoop",2],["Attack1",7]]){
            const next={...fighter,...make(state,age),slot:fighter.slot};
            const command=camera.reviewSprite(next,...coordinates);
            ctx.clearRect(0,0,160,160);
            ctx.drawImage(command.image,-8,0,176,110);
            const {data}=ctx.getImageData(0,0,160,160);
            snapshots.push([...data]);
          }
        }
        let gpu;
        if(location.search.includes("rigLab=gpu")){
          const output=document.createElement("canvas");
          output.width=output.height=32;
          const batch=new SpriteBatch(output,{force:true});
          const paint=document.createElement("canvas");
          paint.width=paint.height=32;
          Object.assign(paint,{complete:true,naturalWidth:32,naturalHeight:32,rigRevision:0});
          const painter=paint.getContext("2d");
          const command={image:paint,quad:[0,0,32,0,0,32,32,32],opacity:1,tint:[1,1,1]};
          const pixels=new Uint8Array(4);
          const rigCanvas=camera.reviewSprite(fighters[0],...coordinates).image;
          const expected=document.createElement("canvas");
          expected.width=expected.height=32;
          const expectedCtx=expected.getContext("2d");
          expectedCtx.drawImage(rigCanvas,0,0,32,32);
          const ideal=expectedCtx.getImageData(0,0,32,32).data;
          const actual=new Uint8Array(32*32*4);
          if(!batch.draw([{...command,image:rigCanvas}]))throw new Error("Rig quad upload failed");
          batch.gl.readPixels(0,0,32,32,batch.gl.RGBA,batch.gl.UNSIGNED_BYTE,actual);
          let alphaDelta=0;
          for(let y=0;y<32;y++)for(let x=0;x<32;x++)
            alphaDelta+=Math.abs(ideal[(y*32+x)*4+3]-actual[((31-y)*32+x)*4+3]);
          gpu={alphaDelta:alphaDelta/1024,colors:[]};
          for(const fill of ["#ff0000","#0000ff"]){
            painter.fillStyle=fill;painter.fillRect(0,0,32,32);paint.rigRevision++;
            if(!batch.draw([command]))throw new Error("WebGL batch unavailable");
            batch.gl.readPixels(16,16,1,1,batch.gl.RGBA,batch.gl.UNSIGNED_BYTE,pixels);
            gpu.colors.push([...pixels]);
          }
        }
        return {snapshots,working:camera.reviewRigResources().map(x=>x.workingBytes),gpu};
      });
      if(variant==="baseline")reference.frames=result.snapshots;
      else for(const [i,pixels] of result.snapshots.entries()){
        const old=reference.frames[i];
        let delta=0;
        for(let j=0;j<pixels.length;j++)delta+=Math.abs(pixels[j]-old[j]);
        assert.ok(delta/pixels.length<.45,variant+" pose "+i+" pixel mean delta "+delta/pixels.length);
      }
      assert.ok(result.working.every(bytes=>bytes<=3*1024*640*4));
      if(variant==="gpu"){
        assert.deepEqual(result.gpu.colors,[[255,0,0,255],[0,0,255,255]]);
        assert.ok(result.gpu.alphaDelta<6,"GPU rig silhouette mean difference "+result.gpu.alphaDelta);
      }
      console.log("PASS",variant,result.snapshots.length,"poses; working bytes",result.working);
    }
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
