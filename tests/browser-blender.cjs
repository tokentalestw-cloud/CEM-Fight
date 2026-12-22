const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.env.CEM_TEST_URL||'http://localhost:3000';
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:932,height:430},isMobile:true,hasTouch:true,deviceScaleFactor:1.5});
    const errors=[];
    let atlases=0,castSheets=0;
    page.on('response',r=>{if(r.ok()&&r.url().endsWith('/xiang-expressions.webp'))atlases++;if(r.ok()&&r.url().endsWith('/cast-expressions.webp'))castSheets++});
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))});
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
        if(meshes.length!==3||Object.keys(rig.joints).length!==47)throw Error('Incomplete model '+id);
        {
          const joint=name=>rig.joints[name].bone;
          for(const side of ['L','R']){
            const armed=id==='wei'||(id==='xiang'&&side==='R')||(id==='sheng'&&side==='L');
            const palm=joint((armed?'Gear_':'Hand_')+side);
            for(const finger of ['Index','Middle','Ring','Little','Thumb']){
              if(joint(finger+'1_'+side).parent!==palm)throw Error('Loose finger '+finger);
            }
          }
          const tip=()=>joint('Index3_L').getWorldPosition(new T.Vector3());
          const local=()=>joint(['sheng','wei'].includes(id)?'Gear_L':'Hand_L').worldToLocal(tip());
          const grip=()=>joint(['xiang','wei'].includes(id)?'Gear_R':'Hand_R').worldToLocal(joint('Middle1_R').getWorldPosition(new T.Vector3()));
          const startGrip=grip(),startLeft=local(),startRight=joint('Little3_R').quaternion.clone();
          const move=profiles[id].moves.Attack1;
          let left=0,right=0;
          for(let age=0;age<=move.end;age++){
            show({...f,state:'Attack1',move,age});
            if(grip().distanceTo(startGrip)>1e-5)throw Error('Grip slipped '+id);
            left=Math.max(left,local().distanceTo(startLeft));
            right=Math.max(right,startRight.angleTo(joint('Little3_R').quaternion));
          }
          if(id==='xiang' && (left<.01||right<.09))throw Error('Frozen sword grip');
          if(left<.0001||right<.001)throw Error('Frozen grip '+id+' '+left+' '+right);
          if(startLeft.distanceTo(local())>1e-5)throw Error('Recovery left fingers open '+id);
          show(f);
          if(meshes.filter(m=>m.geometry.morphAttributes.position).length!==1)throw Error('Unexpected costume morph targets');
          if(!rig.expression||rig.expression===peer.expression)throw Error('Shared face');
          show({...f,state:'Attack1',move,age:move.start+1});
          show({...f,slot:1,state:'HitHeavy',age:2});
          if(rig.expression.join()!=='0,0,1,0'||peer.expression.join()!=='0,0,0,1')throw Error('Pose leakage');
          const atlas=meshes.find(m=>m.userData.cemExpression).material;
          const shader={uniforms:{},vertexShader:'',fragmentShader:''};
          atlas.onBeforeCompile(shader);
          const {width,height}=shader.uniforms.cemAtlas.value.image;
          if(width!==1254||height!==1254)throw Error('Invalid expression atlas dimensions');
          show(f);
        }
        // Check the actual imported armature, with model scale, yaw and root travel.
        for(const sign of [-1,1]){
          const foot=rig.joints[sign>0?'Foot_L':'Foot_R'].bone;
          let first;
          for(let i=0;i<=12;i++){
            const phase=i*.03+(sign>0?0:.5);
            actor({cast},{...f,state:'RunLoop',walkPhase:phase*4},0,phase*2,0,0,Math.PI/2,.9);
            scene.updateMatrixWorld(true);
            const point=foot.getWorldPosition(new T.Vector3());
            first??=point;
            if(!(Math.abs(point.y-.135)<.0001 && first.distanceTo(point)<.0001))
              throw Error('Support foot drift '+id+' '+i+' '+JSON.stringify(point));
          }
        }
        show(f);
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
    await page.keyboard.down('w');
    await page.waitForFunction(()=>window.__cemEngine3.game.players[0].x>393);
    await page.keyboard.up('w');
    await page.keyboard.press('j');
    await page.waitForFunction(()=>window.__cemEngine3.game.displayDamage>0);
    if(process.env.CEM_BLENDER_SHOT)await page.screenshot({path:process.env.CEM_BLENDER_SHOT,quality:94});
    const result=await page.evaluate(()=>{
      const {game,camera}=window.__cemEngine3;
      return [game.displayDamage,camera.astra.live.cast.slots.get(0).id,camera.astra.renderer.getContext().getError()];
    });
    assert.ok(result[0]>0);assert.equal(result[1],'xiang');assert.equal(result[2],0);
    assert.equal(atlases,1);assert.equal(castSheets,1);
    assert.deepEqual(errors,[]);console.log('PASS WebGL, independent faces, one request per sheet and live damage',result);

    await page.goto(base+'/characters/?fighter=xiang&detail=1');
    const inspect=page.locator('#figure-expression');
    await page.waitForFunction(()=>performance.getEntriesByType('resource').some(e=>e.name.endsWith('/xiang.glb')));
    for(const name of ['微笑','專注','出招','受擊','眨眼','表情']){
      await inspect.tap();
      assert.equal(await inspect.innerText(),name+' ›');
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
      if(name==='專注'&&process.env.CEM_FACE_SHOT)await page.screenshot({path:process.env.CEM_FACE_SHOT,quality:95});
    }
    const grip=page.locator('#figure-grip');
    for(const name of ['握劍 ›','左手 ›','看手部']){
      await grip.tap();
      assert.equal(await grip.innerText(),name);
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
      if(process.env.CEM_GRIP_SHOT && name!=='看手部')await page.screenshot({path:process.env.CEM_GRIP_SHOT+name[0]+'.jpg',quality:94});
    }
    await page.tap('#action');
    assert.equal(await page.getAttribute('#action','aria-pressed'),'true');
    await page.locator('#roster button').first().tap();
    assert.equal(await inspect.isVisible(),true);assert.equal(await grip.isVisible(),true);
    await inspect.tap();assert.equal(await inspect.innerText(),'微笑 ›');
    await grip.tap();assert.equal(await grip.innerText(),'右手 ›');
    assert.deepEqual(errors,[]);console.log('PASS portrait pose inspection');

    await page.route('**/xiang-expressions.webp',route=>route.abort());
    await page.goto(base+'/training/?p1=xiang');
    await page.waitForFunction(()=>window.__cemEngine3?.camera.astra?.live.cast?.slots.get(0)?.rig?.root.visible,null,{timeout:60000});
    assert.ok(await page.evaluate(()=>{
      const {rig}=window.__cemEngine3.camera.astra.live.cast.slots.get(0);
      return !rig.expression&&!!rig.joints.Head;
    }));
    console.log('PASS missing atlas fallback');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
