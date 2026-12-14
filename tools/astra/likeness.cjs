// Render the actual game rig beside its corresponding original portrait.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:1800,height:1080}});
    const faults=[];
    page.on('pageerror',e=>faults.push(e.message));
    page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('404'))faults.push(m.text())});
    await page.goto((process.env.CEM_TEST_URL||'http://localhost:3000')+'/health');
    await page.evaluate(async()=>{
      const {Batch}=await import('/duel/ui/astra/batch.mjs');
      const {actor,tone}=await import('/duel/ui/astra/actors.mjs');
      const T=await import('/duel/ui/astra/build/three.module.min.js');
      const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
      renderer.setSize(600,632);
      const scene=new T.Scene(),batch=new Batch(scene,true);
      await Promise.all(['skin','cloth'].map(name=>{const i=new Image();i.src='/duel/art/astra-'+name+'.webp';return i.decode()}));
      const key=new T.DirectionalLight(0xffebd3,2.3);key.position.set(-4,5,5);
      const rim=new T.DirectionalLight(0x80d6ff,3.5);rim.position.set(2,4,-4);
      scene.add(key,rim,new T.HemisphereLight(0xffffff,0xa4acf8,1.36));
      scene.background=new T.Color(0x152437);
      const camera=new T.OrthographicCamera(-.606,.606,.642,-.642,.1,40);
      camera.position.set(0,1.86,8);camera.lookAt(0,2.007,0);
      const sheet=document.createElement('canvas');sheet.width=1800;sheet.height=1080;
      document.body.style.margin=0;document.body.replaceChildren(sheet);
      const g=sheet.getContext('2d');
      g.fillStyle='#0c1422';g.fillRect(0,0,1800,1080);
      const ids=['fu','sheng','xiang','qi','xuan','chi','min','wei','yun'];
      for(const [slot,id] of ids.entries()){
        const ref=new Image();ref.src='/duel/art/'+id+'_portrait.png';await ref.decode();
        const x=slot%3*600,y=Math.floor(slot/3)*360;
        g.fillStyle='#152437';g.fillRect(x+3,y+3,594,316);
        g.drawImage(ref,x+3,y+3,294,316);
        batch.reset();actor(batch,{slot,id,showcase:true,state:'Idle'},0,0,0,0,.48);
        batch.finish();renderer.render(scene,camera);
        if(renderer.getContext().getError()||batch.items.face.count!==1||
           batch.items.face.geometry.attributes.cell.getX(0)!==slot*4)throw Error('Face mismatch '+id);
        g.drawImage(renderer.domElement,x+297,y+3,300,316);
        g.fillStyle='#'+tone(id).toString(16).padStart(6,'0');
        g.fillRect(x+4,y+322,5,27);
        g.font='bold 19px monospace';g.fillStyle='#dbe7fa';
        g.fillText('R0'+(slot+1)+'    2D  /  ORIGINAL',x+24,y+344);
        g.fillText('3D  /  IN GAME',x+349,y+344);
      }
    });
    assert.deepEqual(faults,[]);
    await page.screenshot({path:process.argv[2]||'comparison.png'});
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
