import * as T from './build/three.module.min.js';

// Work in the same 960-unit screen space as the HUD. Reserve the actual
// silhouettes first, then place health bars outside them and one another.
export function arrangeBars(rows,count,hero,screenHeight){
  let blocked=false;
  if(hero)for(let i=0;i<count;i++){
    const r=rows[i];
    if(r!==hero && r.depth<hero.depth && Math.abs(r.x-hero.x)<hero.width+r.width &&
       r.bottom>hero.top && r.top<hero.bottom){blocked=true;break;}
  }
  const minY=Math.min(88,screenHeight*.22);
  for(let i=0;i<count;i++){
    const r=rows[i];
    r.barX=r.x;
    r.barY=Math.max(minY,r.top-11);
    if(r===hero)continue;

    // Prefer a short vertical lift. In a stack, shift to the less crowded
    // side of the column, keeping a leader line to the correct fighter.
    let best=Infinity;
    for(let step=0;step<=6;step++){
      for(let side=-2;side<=2;side++){
        const x=r.x+side*Math.max(46,r.width+26);
        const y=Math.max(minY,r.top-11-step*10);
        const deltaX=x-r.x;
        const sideBias=side && hero && Math.sign(deltaX)===Math.sign(hero.x-r.x)?3:0;
        const cost=Math.abs(side)*29+step*11+sideBias;
        if(blocked && hero && Math.abs(x-hero.x)<33 && Math.abs(y-hero.top)<15)continue;
        if(cost>=best||x<25||x>935)continue;
        let occupied=false;
        for(let j=0;j<count;j++){
          const o=rows[j];
          if(o!==r && Math.abs(x-o.x)<o.width+22 && y+7>o.top && y<o.bottom){
            occupied=true;break;
          }
          if(j<i && o!==hero && Math.abs(x-o.barX)<46 &&
             (Math.abs(y-o.barY)<9 || (side===0 && y<o.barY && r.top>o.barY))){
            occupied=true;break;
          }
        }
        if(!occupied){best=cost;r.barX=x;r.barY=y;}
      }
      if(best===0)break;
    }
    r.link=Math.abs(r.x-r.barX)>1;
  }
  return blocked;
}

export function drawBars(ctx,rows,count,hero,team,blocked){
  for(let i=0;i<count;i++){
    const r=rows[i];
    if(r===hero)continue;
    const {barX:x,barY:y,f}=r;
    const color=f.team===team?'#4eede9':'#ff7965';
    if(r.link){
      const dir=Math.sign(x-r.x);
      ctx.strokeStyle='#0c1a2cbe';ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(x-dir*18,y+3);ctx.lineTo(r.x+dir*r.width,r.top+2);
      ctx.stroke();ctx.strokeStyle=color;ctx.lineWidth=.85;ctx.stroke();
    }
    ctx.fillStyle='#10182cde';ctx.fillRect(x-21,y,42,5);
    ctx.fillStyle=color;ctx.fillRect(x-20,y+1,40*f.hp/f.maxHp,3);
  }
  if(blocked){
    const x=hero.x,y=hero.top-5;
    ctx.beginPath();ctx.moveTo(x-7,y-7);ctx.lineTo(x,y-4);ctx.lineTo(x+7,y-7);
    ctx.lineTo(x,y+1);ctx.closePath();
    ctx.strokeStyle='#092036';ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle='#5affff';ctx.fill();
  }
}

// In a crowded lane use the actual skinned surface, including the sword.
// Mark its visible pixels after the opaque pass. Only the hidden portion
// may receive a single translucent layer, even under overlapping garments.
export class OcclusionCue {
  constructor(){
    const common={transparent:true,depthWrite:false,stencilWrite:true,stencilRef:1,
      stencilZPass:T.ReplaceStencilOp,side:T.DoubleSide,forceSinglePass:true,fog:false};
    this.mask=new T.MeshBasicMaterial({...common,colorWrite:false});
    this.reveal=new T.MeshBasicMaterial({...common,stencilFunc:T.NotEqualStencilFunc,
      depthFunc:T.GreaterDepth,color:0x52edff,opacity:.51});
    this.instances=new WeakMap();
  }
  update(root,show){
    if(this.active && (!show||this.root!==root)){
      for(const copy of this.active)copy.visible=false;
      this.active=this.root=null;
    }
    if(!root||!show||this.active)return;
    this.root=root;
    if(!this.instances.has(root)){
      const parts=[],copies=[];
      root.traverse(o=>{if(o.isSkinnedMesh)parts.push(o);});
      for(const part of parts){
        for(const mat of [this.mask,this.reveal]){
          const copy=part.clone(false);
          copy.material=mat;
          copy.castShadow=copy.receiveShadow=false;
          copy.morphTargetInfluences=part.morphTargetInfluences;
          copy.renderOrder=mat===this.mask?-2:-1;
          copy.matrixAutoUpdate=false;
          copy.matrix.identity();
          part.add(copy);
          copies.push(copy);
        }
      }
      this.instances.set(root,copies);
    }
    this.active=this.instances.get(root);
    for(const copy of this.active)copy.visible=true;
  }
}
