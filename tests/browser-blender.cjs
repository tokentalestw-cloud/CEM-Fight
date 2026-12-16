const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.env.CEM_TEST_URL||'http://localhost:3000';
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:932,height:430},isMobile:true,hasTouch:true,deviceScaleFactor:1.5});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(!r.ok()&&r.url().includes('researchers/'))errors.push(r.url())});
    await page.goto(base+'/training/?p1=xiang');
    await page.waitForFunction(()=>window.__cemEngine3?.camera.astra?.live.cast?.slots.get(0)?.rig?.root.visible,null,{timeout:60000});
    const check=await page.evaluate(async()=>{
      const {actor}=await import('/duel/ui/astra/actors.mjs');
      const {BlenderCast,loadResearcher}=await import('/duel/ui/astra/blender.mjs');
      const {profiles}=await import('/duel/ui/training/moves.mjs');
      const T=await import('/duel/ui/astra/build/three.module.min.js');
      const scene=new T.Scene(),cast=new BlenderCast(scene);
      const states=['Idle','Walk','Run','JumpStart','JumpRise','Landing','Attack1','Attack2','Attack3','HeavyAttack','Guard','Dodge','HitLight','Knockdown','GetUp','skill1','skill2','awaken'];
      const counts=[];
      for(const id of ['xiang','fu','sheng','qi','xuan','chi','min','wei','yun']){
        const model=await loadResearcher(id);
        if(model!==await loadResearcher(id))throw Error('Uncached model');
        const f={id,slot:0,state:'Idle',age:0,walkPhase:1};
        function show(who){
          actor({cast},who,0,0,0,0,0);
          scene.updateMatrixWorld(true);
        }
        for(const slot of [0,1])cast.pose({...f,slot},0,0,0,0,0,{});
        await Promise.resolve();
        show(f);
        const {rig}=cast.slots.get(0),peer=cast.slots.get(1).rig;
        if(!rig.root.visible||peer.joints.Head.bone===rig.joints.Head.bone)throw Error('Shared pose');
        const meshes=[];
        rig.root.traverse(o=>{if(o.isSkinnedMesh)meshes.push(o)});
        if(meshes.length!==3||Object.keys(rig.joints).length!==19)throw Error('Incomplete model '+id);
        const box=new T.Box3().setFromObject(rig.root,true);
        const hand=()=>rig.joints.Hand_R.bone.getWorldPosition(new T.Vector3());
        const start=hand();let travel=0;
        for(const state of states){
          const move=profiles[id].moves[state];
          f.state=state;f.age=move?.activeEnd||6;f.move=move;
          show(f);
          if(state==='Attack1')travel=start.distanceTo(hand());
          for(const obj of meshes){
            obj.skeleton.update();
            if(!obj.skeleton.boneMatrices.every(Number.isFinite))throw Error(id+' '+state);
          }
        }
        if(box.min.y<-.05||box.min.y>.055||box.max.y<2.18||box.max.y>2.55||travel<.12)throw Error(JSON.stringify({id,box,travel}));
        counts.push([id,states.length,+box.min.y.toFixed(3),+box.max.y.toFixed(3),+travel.toFixed(2)]);
        cast.reset();if(rig.root.visible)throw Error('Ghost');
      }
      return counts;
    });
    console.log('id, states, minY, maxY, right hand displacement',check);
    await page.keyboard.down('d');
    await page.waitForFunction(()=>window.__cemEngine3.game.players[0].x>393);
    await page.keyboard.up('d');
    await page.keyboard.press('j');
    await page.waitForFunction(()=>window.__cemEngine3.game.displayDamage>0);
    if(process.env.CEM_BLENDER_SHOT)await page.screenshot({path:process.env.CEM_BLENDER_SHOT,quality:94});
    const result=await page.evaluate(()=>{
      const {game,camera}=window.__cemEngine3;
      return [game.displayDamage,camera.astra.live.cast.slots.get(0).id,camera.astra.renderer.getContext().getError()];
    });
    assert.ok(result[0]>0);assert.equal(result[1],'xiang');assert.equal(result[2],0);
    assert.deepEqual(errors,[]);console.log('PASS WebGL and live damage',result);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
