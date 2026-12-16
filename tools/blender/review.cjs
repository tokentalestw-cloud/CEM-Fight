// Render the actual skinned cast with the selection screen's lighting.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  try {
    const page=await browser.newPage({viewport:{width:1600,height:1000}});
    page.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,180))});
    await page.goto((process.env.CEM_TEST_URL||'http://localhost:3000')+'/health');
    const out=await page.evaluate(async(single)=>{
      const {Batch}=await import('/duel/ui/astra/batch.mjs');
      const {actor}=await import('/duel/ui/astra/actors.mjs');
      const {BlenderCast,loadResearcher}=await import('/duel/ui/astra/blender.mjs');
      const T=await import('/duel/ui/astra/build/three.module.min.js');
      const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
      const scene=new T.Scene(),batch=new Batch(scene,true);
      batch.cast=new BlenderCast(scene);
      const key=new T.DirectionalLight(0xffebd3,2.3);key.position.set(-4,5,5);
      const rim=new T.DirectionalLight(0x80d6ff,3.5);rim.position.set(2,4,-4);
      scene.add(key,rim,new T.HemisphereLight(0xffffff,0xa4acf8,1.36));
      const ids=single?[single,single,single]:['fu','sheng','xiang','qi','xuan','chi','min','wei','yun'];
      const canvas=document.createElement('canvas'),g=canvas.getContext('2d');
      const W=616,H=622;
      canvas.width=3*W;canvas.height=ids.length/3*H;
      g.fillStyle='#192232';g.fillRect(0,0,canvas.width,canvas.height);
      renderer.setSize(420,600);
      const camera=new T.OrthographicCamera(-.93,.93,1.33,-1.33,.1,45);
      camera.position.set(0,1.52,8);camera.lookAt(0,1.18,0);
      for(const [i,id] of ids.entries()){
        const f={id,slot:0,state:'Idle',age:0,showcase:true};
        const img=new Image();img.src='/duel/art/'+id+'_idle.png';
        await Promise.all([loadResearcher(id),img.decode()]);
        const draw=()=>{batch.reset();actor(batch,f,0,0,0,0,single?[0,.72,2.33][i]:.54);batch.finish()};
        draw();await Promise.resolve();draw();
        if(!batch.cast.slots.get(0).rig?.root.visible)throw Error('Model missing '+id);
        renderer.render(scene,camera);
        const x=i%3*W,y=Math.floor(i/3)*H;
        g.fillStyle='#253348';g.fillRect(x+3,y+3,W-6,H-6);
        g.drawImage(img,x+134-267*img.width/img.height,y+36,534*img.width/img.height,534);
        g.drawImage(renderer.domElement,x+212,y);
        g.fillStyle='#cfedff';g.font='bold 17px monospace';
        g.fillText((single?id:'R0'+(i+1))+'    /    2D                                      3D',x+25,y+598);
      }
      return canvas.toDataURL('image/jpeg',.95);
    },process.argv[3]);
    assert.ok(out.length>10000);
    require('fs').writeFileSync(process.argv[2],Buffer.from(out.split(',')[1],'base64'));
  } finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
