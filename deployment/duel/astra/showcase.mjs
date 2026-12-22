import {BlenderCast} from "./blender.mjs";
import * as T from './build/three.module.min.js';
import {Batch} from './batch.mjs';
import {actor,tone} from './actors.mjs';
import {profiles} from '../training/moves.mjs';

// One rotating stage per document, reused as the selection changes.
let display;
function createStage(){
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
  const view=renderer.domElement, scene=new T.Scene(), camera=new T.OrthographicCamera(-2,2,2,-2,.1,40);
  const batch=new Batch(scene,true);
  batch.cast=new BlenderCast(scene,true);
  const rim=new T.DirectionalLight(0x80d6ff,3.5);
  rim.position.set(2,4,-4);
  const key=new T.DirectionalLight(0xffebd3,2.3);
  key.position.set(-4,5,5);
  scene.add(key,rim,new T.HemisphereLight(0xffffff,0xa4acf8,1.36));
  const head=new T.Vector3(), handRotation=new T.Quaternion(), inverse=new T.Quaternion();
  const grip=document.createElement('button');
  grip.id='figure-grip';
  grip.type='button';
  grip.setAttribute('aria-label','手部特寫，切換右手握劍、左手和一般視角');
  const state={view,classic:batch.cast.classic,id:'xiang',action:null,start:0,angle:0};
  let drag=null,last=-100;
  const poses=[
    ['微笑','Idle',0],['專注','Idle',0],['出招','Attack1',0],
    ['受擊','HitHeavy',3],['眨眼','Idle',0]
  ];
  const zoom=document.createElement('button');
  zoom.id='figure-zoom';
  zoom.type='button';
  zoom.style.cssText='position:absolute;bottom:3%;right:4%;z-index:4;color:#d5f5ff;border:1px solid #86cee672;padding:.5em .8em;border-radius:2em;background:#0d1f31d1;cursor:pointer';
  state.gripButton=grip;
  grip.style.cssText=zoom.style.cssText+'bottom:auto;top:3%;';
  const setGrip=index=>{
    state.grip=index;
    state.detailAngle=0;
    const label=state.id==='xiang'||state.id==='wei'?'握劍':'右手';
    grip.textContent=['看手部',label+' ›','左手 ›'][index];
    grip.setAttribute('aria-label','手部特寫，切換'+label+'、左手和一般視角');
    grip.setAttribute('aria-pressed',String(index>0));
  };
  const closeup=active=>{
    if(!active)setGrip(0);
    state.closeup=active;
    zoom.textContent=active?'看全身':'看細節';
    zoom.setAttribute('aria-pressed',String(active));
    camera.zoom=state.grip?6.85:active?(state.pose>=0?3.58:2.21):1;
    camera.updateProjectionMatrix();
  };
  // Freeze one real pose for inspection, independent of the combat clock.
  const inspect=document.createElement('button');
  inspect.type='button';
  inspect.id='figure-expression';
  inspect.style.cssText=zoom.style.cssText+'right:auto;left:4%;';
  state.inspect=inspect;
  state.selectPose=index=>{
    setGrip(0);
    state.pose=index;
    inspect.textContent=(poses[index]?.[0]??'表情')+' ›';
    inspect.setAttribute('aria-label','切換表情，目前'+(poses[index]?.[0]??'自動播放'));
    closeup(index>=0||state.closeup);
  };
  inspect.onclick=()=>state.selectPose(state.pose===poses.length-1?-1:state.pose+1);
  grip.onclick=()=>{
    const phase=(state.grip+1)%3;
    state.selectPose(-1);
    setGrip(phase);
    state.start=performance.now();
    closeup(phase!==0);
  };
  closeup(false);
  zoom.onclick=()=>closeup(!state.closeup);
  state.zoom=zoom;
  view.onpointerdown=e=>{
    drag=e.clientX;view.setPointerCapture(e.pointerId);
  };
  view.onpointermove=e=>{
    if(drag===null)return;
    if(state.grip)state.detailAngle+=(e.clientX-drag)*.018;
    else state.angle+=(e.clientX-drag)*.018;
    drag=e.clientX;
  };
  view.onlostpointercapture=()=>drag=null;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function draw(now){
    requestAnimationFrame(draw);
    if(!view.isConnected||document.hidden||now-last<32||!view.clientHeight||!view.clientWidth)return;
    last=now;
    const t=now/1000, home=state.id==='home', w=view.clientWidth,h=view.clientHeight;
    const dpi=Math.min(1.8,devicePixelRatio);
    if(view.width!==Math.floor(w*dpi)||view.height!==Math.floor(h*dpi)){
      renderer.setSize(w*dpi,h*dpi,false);
      camera.top=Math.max(home?1.91:1.39,(home?2.45:1.04)*h/w);
      camera.right=camera.top*w/h;camera.left=-camera.right;camera.bottom=-camera.top;
      camera.updateProjectionMatrix();
    }
    const focus=state.closeup?2.044:home?1.28:1.12;
    camera.up.set(0,1,0);
    camera.position.set(0,focus+(home?1.82:state.closeup?.231:.72),8);camera.lookAt(0,focus,0);
    batch.reset();
    const ids=home?['xiang','fu','yun','qi']:[state.id];
    for(const [slot,id] of ids.entries()){
      const x=home?[-.55,.76,-1.42,1.7][slot]:0,z=home?[1.7,1.44,-1.05,-1.36][slot]:0;
      const m=profiles[id]?.moves[state.grip?"Attack1":state.action];
      const elapsed=now-state.start;
      let age=0;
      if(state.grip)age=reduced?m.start+1:(elapsed*.009)%(m.end+8);
      else if(m)age=Math.floor(elapsed*.033)%Math.max(56,m.end+20);
      const active=m&&age<m.end;
      const yaw=state.angle+(home?[-.43,.32,-.5,.5][slot]:.44)+(reduced?0:.19*Math.sin(t*.74+slot));
      const f={id,slot,age,showcase:!home,state:active?'Attack1':'Idle',move:active?m:null};
      const pose=poses[state.pose];
      if(pose){
        f.state=pose[1];
        f.move=profiles[id].moves[f.state];
        f.age=f.move?Math.min(f.move.start+2,f.move.activeEnd):pose[2];
        f.showcase=state.pose!==1;
      }
      actor(batch,f,pose?(state.pose===4?1.91:0):t,x,0,z,pose?state.angle+.16:yaw);
      if(state.grip){
        const rig=batch.cast.slots.get(slot)?.rig;
        if(rig?.digits){
          // Orbit around the moving palm rather than the actor's feet.
          const right=state.grip===1;
          const armed=id==='wei'||(id==='xiang'&&right)||(id==='sheng'&&!right);
          const hand=rig.joints[(armed?'Gear':'Hand')+(right?'_R':'_L')];
          rig.joints[right?'Gear_R':'Gear_L'].bone.getWorldPosition(head);
          hand.bone.getWorldQuaternion(handRotation).multiply(inverse.copy(hand.post).invert());
          const angle=(right?-1.63:1.49)+state.detailAngle;
          camera.position.set(Math.sin(angle),right?-1.25:-.68,Math.cos(angle))
            .applyQuaternion(handRotation).multiplyScalar(.84).add(head);
          camera.up.set(0,1,0).applyQuaternion(handRotation);
          camera.lookAt(head);
        }
      }else if(pose && state.closeup){
        const rig=batch.cast.slots.get(slot)?.rig;
        if(rig){
          rig.joints.Head.bone.localToWorld(head.set(0,.093,0));
          camera.position.copy(head);
          camera.position.z+=8;
          camera.lookAt(head);
        }
      }
      batch.part('ring',tone(id),x,0,z,.61,.61,.6,-Math.PI/2);
      batch.part('contact',0x061429,x,.008,z,.61,.56,1,-Math.PI/2);
    }
    batch.finish();renderer.render(scene,camera);
  }
  requestAnimationFrame(draw);
  return state;
}
export function showModel(img,id,action=null){
  const params=new URLSearchParams(location.search);
  if(params.has('visualHarmony')||params.get('view')==='2d'||params.has('renderer'))return;
  try{display??=createStage();}catch{return;}
  const {view}=display;
  if(display.id!==id)display.angle=0;
  Object.assign(display,{id,action,start:performance.now()});
  img.style.visibility='hidden';
  const home=id==='home';
  view.style.cssText='background:transparent;border:0;max-height:none;margin:0;position:absolute;left:0;top:0;z-index:2;width:100%;height:100%;touch-action:none;cursor:grab;filter:drop-shadow(0 8px 9px #030a1670)';
  if(!home)view.setAttribute('aria-label','拖曳旋轉 3D 角色');
  if(img.closest('.alpha-figure'))view.style.height='calc(100% - 24px)';
  if(img.closest('.lobby-identity')){view.style.height='89%';view.style.zIndex='0';}
  if(img.closest('#campaign-fighters')){img.parentElement.style.position='relative';view.style.height='calc(100% - 38px)';view.style.pointerEvents='none';}
  img.after(view);
  display.selectPose(-1);
  if(img.closest('.portrait-stage')){
    view.after(display.zoom,display.inspect,display.gripButton);
    display.inspect.hidden=display.gripButton.hidden=display.classic;
  }
}
