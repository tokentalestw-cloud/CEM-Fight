// Skinned Blender cast. No combat state or gameplay clocks live in this layer.
import * as T from './build/three.module.min.js';
import {combatIndices} from './lod.mjs';
import {Footwork} from './footwork.mjs';
import {GLTFLoader} from './build/GLTFLoader.mjs';
import {clone} from './build/SkeletonUtils.mjs';

import {bindExpressionMaterial,expression} from './expressions.mjs';

// One texture per art sheet, shared by the roster and every active fighter.
const sheets=new Map();
async function expressionAtlas(key){
  try{
    const atlas=await new T.TextureLoader().loadAsync('/duel/art/researchers/'+key+'-expressions.webp');
    atlas.flipY=false;
    atlas.colorSpace=T.SRGBColorSpace;
    return atlas;
  }catch{
    console.warn(key+' expressions unavailable, retaining the original smile');
    return null;
  }
}
const sources=new Map(), loader=new GLTFLoader();
export function loadResearcher(id,detail=false){
  const key=detail?id+'-portrait':id;
  if(!sources.has(key)){
    const sheet=id==='xiang'?'xiang':'cast';
    if(!sheets.has(sheet))sheets.set(sheet,expressionAtlas(sheet));
    const request=Promise.all([
      loader.loadAsync('/duel/art/researchers/'+id+'.glb'),
      sheets.get(sheet),
      detail?null:fetch('/duel/art/researchers/'+id+'.lod.bin')
        .then(r=>r.ok?r.arrayBuffer():null).catch(()=>null)
    ]).then(([{scene},atlas,lod])=>{
      const meshes=[];
      scene.traverse(o=>{
        if(!o.isSkinnedMesh)return;
        meshes.push(o.geometry);
        const m=o.material;
        const face=m.name.endsWith('portrait');
        const skinLight=id==='xiang'?0xb6aeac:0xc1b3ac;
        // The drawings already contain most of the light and skin shadows.
        o.material=new T.MeshLambertMaterial({
          map:m.map,vertexColors:!!o.geometry.attributes.color,side:T.DoubleSide,
          emissiveMap:m.map,emissive:face?skinLight:m.map?0x716f75:0x000000,
          color:face?0xc8bcb8:m.map?0xe6e6e6:0xffffff
        });
        if(face)bindExpressionMaterial(o,atlas,id);
        // The GLB exporter emits empty targets even for the separate costume
        // primitives. Avoid allocating four floating-point textures for them.
        if(!o.userData.cemExpression && o.morphTargetDictionary?.Kiai===2){
          o.geometry.morphAttributes={};
          delete o.morphTargetInfluences;
          delete o.morphTargetDictionary;
        }
        o.frustumCulled=false;
        o.castShadow=true;
      });
      if(lod)combatIndices(lod,meshes);
      return scene;
    });
    sources.set(key,request);
  }
  return sources.get(key);
}

const delta=new T.Quaternion(), angles=new T.Euler();
const fingers=['Index','Middle','Ring','Little'];
class Rig {
  constructor(source){
    this.root=clone(source);
    this.root.updateMatrixWorld(true);
    this.joints={};
    this.lit=[];
    this.root.traverse(o=>{
      if(o.userData.cemExpression)this.expression=o.morphTargetInfluences;
      if(o.isSkinnedMesh){
        // Per-slot flash, even for a mirror match. Textures remain shared.
        const base=o.material,mat=base.clone();
        mat.onBeforeCompile=base.onBeforeCompile;
        mat.customProgramCacheKey=base.customProgramCacheKey;
        o.material=mat;
        this.lit.push([base,mat]);
      }
      if(!o.isBone)return;
      const world=o.getWorldQuaternion(new T.Quaternion());
      this.joints[o.name]={bone:o,post:world,pre:o.quaternion.clone().multiply(world.clone().invert())};
    });
    this.origin=this.joints.Pelvis.bone.position.clone();
    this.feet=new Footwork();
    this.ankle=new T.Quaternion();
    if(this.joints.Thumb2_R){
      this.digits=[['_R',-1],['_L',1]].map(([suffix,sign])=>({
        sign,thumb:['Thumb1'+suffix,'Thumb2'+suffix],
        chains:fingers.map(name=>[1,2,3].map(i=>name+i+suffix))
      }));
    }
  }
  rotate(name,x,y=0,z=0){
    const {bone,pre,post}=this.joints[name];
    delta.setFromEuler(angles.set(x,y,z,'YXZ'));
    bone.quaternion.copy(pre).multiply(delta).multiply(post);
  }
  plant(suffix,leg){
    // Undo the parent chain at the ankle to keep the sole parallel to the ground.
    const q=this.ankle.setFromEuler(angles.set(0,this.feet.yaw,0,'YXZ'));
    this.rotate('Thigh'+suffix,leg.pitch,0,leg.roll);
    q.multiply(delta);
    this.rotate('Calf'+suffix,leg.knee);
    q.multiply(delta).invert();
    q.multiply(delta.setFromEuler(angles.set(leg.toe,leg.turn,0,'YXZ')));
    const {bone,pre,post}=this.joints['Foot'+suffix];
    bone.quaternion.copy(pre).multiply(q).multiply(post);
  }
  hands(t,m,id){
    const {guard,wind,strike,run,jump,hit,down,posing}=m;
    const closing=Math.min(1,wind*1.2+strike*1.45);
    // Local Z flexion straightens the authored closed grip. Angle limits
    // preserve contact with the hilt even when the little finger relaxes.
    for(const {sign,thumb,chains} of this.digits){
      const sword=id==='wei'||(id==='xiang'&&sign===-1);
      const book=sign===1&&['qi','min','xuan','yun'].includes(id);
      let open;
      if(sword){
        open=(guard?.025:posing?.27:run?.14:.21+.022*Math.sin(t*3))*(1-closing);
      }else if(id==='fu'){
        open=(posing?.33:guard?.03:run?.18:.09)*(1-closing)+.36*down;
      }else if(id==='sheng'){
        open=sign===1?.042*(1-closing):.35*(1-closing)+.08*strike;
      }else if(book){
        open=.72+.09*strike-.13*wind;
      }else if(id!=='xiang'){
        open=(posing?.58:guard?.37:run?.33:.56)+.38*strike-.28*wind+.036*Math.sin(4*t+sign);
      }else{
        const rest=posing?.85:guard?.08:hit?.59:jump?.76:run?.28:.46+.047*Math.sin(t*3);
        open=rest*(1-closing)+.89*strike+.24*wind+.16*down;
      }
      this.rotate(thumb[0],-.25*open,sign*.25*open,sign*.18*open);
      this.rotate(thumb[1],-.36*open,sign*.36*open);
      for(let i=0;i<4;i++){
        const chain=chains[i];
        const amount=sign*open*(sword?.28+i*.16:1-i*.097);
        this.rotate(chain[0],(1.5-i)*open*.08,0,amount*.18);
        this.rotate(chain[1],0,0,amount*1.04);
        this.rotate(chain[2],0,0,amount*1.24);
      }
    }
  }
  apply(f,t,x,y,z,yaw,m){
    const {run,wind,strike,slash,guard,jump,hit,down,roll,tuck,crouch,posing,follow=0}=m;
    const grounded=!posing&&!down&&!jump&&!roll&&!tuck&&!hit&&!(f.z>0);
    const feet=grounded?this.feet.sample(f,m):null;
    const step=feet?.step??m.step;
    const {id}=f,sword=id==='xiang'||id==='wei',boxer=id==='fu',tank=id==='sheng';
    if(this.expression)expression(this.expression,f,t,m);
    if(this.digits)this.hands(t,m,id);
    const age=m.age??0;
    const hard=f.state==='HitHeavy'||f.state==='Launch'||f.state==='GuardBreak';
    const impact=hit?Math.max(0,1-age/(hard?17:11)):0;
    const hurt=impact*(guard?.35:hard?1.27:.82);
    const flash=this.flashEnabled && hit && !down ? Math.max(0,1-age/4)*(guard?.18:hard?.68:.44):0;
    if(flash!==this.lastFlash){
      for(const [base,mat] of this.lit){
        mat.emissive.copy(base.emissive);
        mat.emissive.r+=flash;mat.emissive.g+=flash*.71;mat.emissive.b+=flash*.41;
      }
      this.lastFlash=flash;
    }
    const torque=(f.slot%2?-1:1)*hurt*.19;
    const breath=.018*Math.sin(3*t+(f.slot??0));
    const action=wind+strike, idle=!(action||guard||run||jump||down||tuck||hit);
    const spread=posing?.194:.195+strike*.142;
    const bend=(posing?.035:.114)+crouch*2.5+tuck*.89+wind*.23+strike*.25;
    const stride=step+(posing?-.097:.19)+strike*.34;
    // Vertical velocity is continuous through rise, apex and fall; state age
    // resets at each boundary. Use velocity for the knee and arm arcs.
    const flight=jump?Math.max(-1,Math.min(1,(f.vz??0)/500)):0;
    const float=jump?1-flight*flight:0;
    const lean=feet?.lean??(jump?.08+.09*flight:0);
    this.root.visible=true;
    this.root.position.set(x,y,z);
    this.root.scale.setScalar(m.scale??1);
    this.root.rotation.y=yaw;
    // The pelvis translates in the exported Y-up armature.
    const pelvis=this.joints.Pelvis.bone;
    pelvis.position.copy(this.origin);
    if(feet){
      pelvis.position.set(feet.sway,feet.height,feet.drive);
      this.rotate('Pelvis',0,feet.yaw);
    }else{
      const sink=.453*(1-Math.cos(stride-bend))+.479*(1-Math.cos(stride+bend));
      pelvis.position.y+=-.764*down-sink-.916*(1-Math.cos(spread))+.21*tuck;
      this.rotate('Pelvis',roll,slash*.28);
    }
    this.rotate('Spine',lean+breath+.21*bend+.16*strike-.35*hurt,slash*(boxer?.6:.84)-.35*step+torque,-.062*step+torque*.58);
    const nod=this.expression?.[2]??0, flinch=this.expression?.[3]??0;
    this.rotate('Head',-lean*.6-breath*.54-.12*bend-.18*hurt-.066*nod+.049*flinch,
      -slash*.57+.18*step+(posing?-.16:0),.046*step+.056*flinch+torque*.63);
    for(const s of [-1,1]){
      const l=s>0?'_L':'_R',lead=s<0,dir=s*stride;
      if(feet){
        this.plant(l,feet.legs[lead?0:1]);
      }else{
        const rise=jump?(lead?.51+.24*flight+.28*float:.24-.14*flight+.28*float):0;
        this.rotate('Thigh'+l,dir-bend-rise,0,s*spread);
        this.rotate('Calf'+l,2*bend+rise*1.42);
        this.rotate('Foot'+l,-dir-bend+rise*.38,s*(posing?.31:.16),-s*spread);
      }
      const trail=feet?.coat??(jump?.27+.21*float-.13*flight:0);
      this.rotate('Hem'+l,Math.max(.01,dir*.52)+trail+breath*2,-slash*.21-s*trail*.14,s*(spread+.07+.14*trail));
      const punch=boxer&&(f.state==='Attack2'?!lead:lead);
      const striking=punch||sword&&(lead||id==='wei')||!boxer&&!sword&&!lead;
      const cast=!sword&&!boxer&&!tank&&!lead;
      let upper=(posing?.176:.092)-s*step*.76+breath;
      let elbow=posing?-.245:-.649-lean*(lead?1.45:2.35);
      let out=posing?.216:.207;
      if(cast){upper+=.121;elbow-=1.31}
      if(id==='min'&&lead)elbow-=.46;
      const ready=posing?0:idle?1:f.move&&!jump?Math.max(0,1-action):0;
      if(sword){upper+=ready*(lead?.13:-.175);elbow-=ready*(lead?.05:.42)}
      if(boxer){upper+=.14*ready;elbow-=1.12*ready}
      if(guard||tuck){upper=-.68;elbow=-1.42;out=.19}
      if(jump){upper+=s*(.39+.43*flight)-.27*float;out+=.24+.29*float;elbow-=.27*flight}
      if(hit){upper+=hurt*(guard?.18:.66);out+=hurt*(guard?.08:.39)}
      if(striking&&sword){
        const lift=f.state==='Attack2'||f.moveKey==='skill2';
        const chop=f.state==='HeavyAttack'||f.state==='Attack3';
        upper+=lift?.95*wind-.4*strike:chop?-.63*wind+.26*strike:0;
        out+=lift?-.31*wind:chop?.21*wind:0;
      }
      if(striking&&cast){
        // A casting wrist unfolds above the planted foot, then draws back.
        upper-=.29*wind+.37*follow;
        out+=(id==='xuan'?.34:.19)*strike;
      }
      if(striking&&tank){upper+=.24*wind;out-=.11*strike;}
      if(striking&&boxer&&f.state==='Attack2'){
        out+=.58*wind+.39*strike;
        upper-=.45*wind;
      }
      if(down){upper*=1-down;elbow*=1-down;out+=down*.52}
      if(striking){
        upper+=wind*(sword?-1.03:.46)-strike*1.49+follow*(sword?.31:.14);
        elbow=elbow*(1-action)-wind*1.09-strike*.16;
        out+=wind*.77+strike*.083+follow*.16;
      }else{
        upper+=.47*strike-.42*wind;
        elbow-=.56*action;
      }
      // The free hand traces the spell while the left supports the prop.
      // Keep gestures additive to the move clock, including recovery.
      if(action&&!down){
        if(id==='wei'&&!lead){upper+=.65*wind-.31*follow;out+=.47*strike}
        if(id==='sheng'&&lead){elbow-=.68*wind;out+=.27*strike}
        if(id==='qi'&&lead){upper-=1.09*wind+.55*strike;out+=.46*follow}
        if(id==='xuan'&&lead){upper-=.29*wind+.96*strike;out+=.43*strike}
        if(id==='chi'){upper-=(lead?.8:.24)*strike;out+=.33*wind+.45*follow}
        if(id==='min'&&lead){upper-=.67*action;elbow-=.57*wind;out-=.18*wind}
        if(id==='yun'&&lead){upper-=.84*wind+.49*strike;elbow-=.39*follow}
      }
      this.rotate('Upper'+l,upper,-s*(.04+.19*strike),s*out);
      this.rotate('Fore'+l,elbow,-s*(guard?.4:.07),-s*.04);
      this.rotate('Hand'+l,.05);
      // Equipment rotates at the grip, not the centre of the blade.
      this.rotate('Gear'+l,-upper-elbow-.05+(sword?(.771-1.12*lean)*(1-action)-.82*wind+.05*strike:cast?-.25:0),
        sword?s*(.13+.76*wind-.63*strike):0,0);
    }
  }
}
export class BlenderCast {
  constructor(scene,detail=false){
    this.detail=detail;
    this.scene=scene;
    this.slots=new Map();
    this.classic=new URLSearchParams(globalThis.location?.search).get('models')==='classic';
  }
  reset(){
    for(const entry of this.slots.values())if(entry.rig)entry.rig.root.visible=false;
  }
  pose(f,t,x,y,z,yaw,m){
    if(this.classic)return false;
    let entry=this.slots.get(f.slot);
    if(entry?.id!==f.id){
      if(entry?.rig){
        this.scene.remove(entry.rig.root);
        for(const [,mat] of entry.rig.lit)mat.dispose();
        entry.rig.root.traverse(o=>o.skeleton?.dispose());
      }
      entry={id:f.id};
      this.slots.set(f.slot,entry);
      loadResearcher(f.id,this.detail).then(source=>{
        if(this.slots.get(f.slot)!==entry)return;
        const rig=entry.rig=new Rig(source);
        rig.root.visible=false;
        this.scene.add(rig.root);
      }).catch(error=>console.warn('Using classic model for '+f.id,error));
    }
    if(!entry.rig)return false;
    entry.rig.flashEnabled=this.flashEnabled;
    entry.rig.apply(f,t,x,y,z,yaw,m);
    return true;
  }
}
