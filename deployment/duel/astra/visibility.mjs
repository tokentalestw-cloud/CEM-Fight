import * as T from './build/three.module.min.js';

// Screen-space positions use the same 960-wide grid as the upper cards.
const colors=['#64defe','#ff926f','#deb0ff','#f7d773'];
export function slotTint(slot){return colors[slot%4];}

function available(rows,count,index,hero,x,y){
  for(let j=0;j<count;j++){
    const o=rows[j];
    if(j!==index&&Math.abs(x-o.x)<o.width+27 && y+15>o.top && y-7<o.bottom)return false;
    if(j<index&&o!==hero&&!o.hidden&&Math.abs(x-o.barX)<60&&Math.abs(y-o.barY)<20)return false;
  }
  return true;
}

export function arrangeBars(rows,count,hero,screenHeight,floor=94){
  let blocked=false;
  if(hero)for(let i=0;i<count;i++){
    const r=rows[i];
    if(r!==hero && r.depth<hero.depth && Math.abs(r.x-hero.x)<hero.width+r.width &&
       r.bottom>hero.top && r.top<hero.bottom){blocked=true;break;}
  }
  for(let i=0;i<count;i++){
    const r=rows[i];
    if(r===hero)continue;
    const preferred=r.f?.slot===r.lastSlot?r.column:0;
    r.hidden=true;
    let best=Infinity;
    // Spread tight stacks left and right before moving a label up a row.
    for(let row=0;row<=4;row++){
      const y=Math.max(floor,r.top-21-row*21);
      if(y>screenHeight-16)continue;
      for(let col=-3;col<=3;col++){
        const x=r.x+col*61;
        if(x<30||x>930||(!col && y>r.top-15))continue;
        if(blocked&&hero&&Math.abs(x-hero.x)<39&&Math.abs(y-hero.top)<23)continue;
        const cost=Math.abs(col)*18+row*24+(col===preferred?0:6);
        if(cost>=best||!available(rows,count,i,hero,x,y))continue;
        best=cost;r.barX=x;r.barY=y;r.column=col;r.hidden=false;
      }
      if(best<=(row+1)*24)break;
    }
    // Never fall back to an already occupied rectangle in a very dense wave.
    r.lastSlot=r.f?.slot;
    r.link=!r.hidden&&(r.column!==0||r.top-r.barY>27);
  }
  return blocked;
}

// Place the newest hits first. Preserve a number’s lane while it rises so
// multi-hit skills don't make older labels oscillate across the victim.
const lanes=[0,-1,1,-2,2];
export function placeDamage(labels,index,x,y,rows,count,hero,floor,height){
  const n=labels[index];
  n.visible=false;
  if(x<0||x>960||y>height||y<0)return;
  for(let level=0;level<3;level++){
    const cy=Math.max(floor+6,y-32*level);
    for(let k=-1;k<lanes.length;k++){
      const lane=k<0?n.lane:lanes[k];
      if(lane===undefined||(k>=0&&lane===n.lane))continue;
      const cx=x+lane*64;
      if(cx<34||cx>926||cy>height-15)continue;
      let clear=true;
      for(let j=0;j<count;j++){
        const r=rows[j];
        if((r!==hero&&!r.hidden&&Math.abs(cx-r.barX)<62&&Math.abs(cy-r.barY)<26)||
           (Math.abs(cx-r.x)<r.width+32&&cy+16>r.top&&cy-16<r.bottom)){
          clear=false;break;
        }
      }
      if(!clear)continue;
      for(let j=index+1;j<labels.length;j++){
        const other=labels[j];
        if(other.visible&&Math.abs(cx-other.cx)<64&&Math.abs(cy-other.cy)<32){clear=false;break;}
      }
      if(clear){
        n.cx=cx;n.cy=cy;n.visible=true;n.lane=lane;
        return;
      }
    }
  }
}

export function drawBars(ctx,rows,count,hero,team,blocked,numbered=false){
  // Draw leaders first, so a crossing can never paint over a health gauge.
  for(let pass=0;pass<2;pass++)for(let i=0;i<count;i++){
    const r=rows[i];
    if(r===hero||r.hidden)continue;
    const {barX:x,barY:y,f}=r;
    const color=numbered?slotTint(f.slot):f.team===team?'#4eede9':'#ff8669';
    if(!pass){
      if(!r.link)continue;
      const dir=Math.sign(x-r.x);
      ctx.strokeStyle='#091727bb';ctx.lineWidth=2.4;
      ctx.beginPath();ctx.moveTo(x-dir*19,y+2);ctx.lineTo(r.x+dir*r.width*.68,r.top-2);
      ctx.stroke();ctx.strokeStyle=color;ctx.lineWidth=1;ctx.stroke();
      continue;
    }
    const start=numbered?x-14:x-22, hp=Math.max(0,Math.min(1,f.hp/f.maxHp));
    ctx.fillStyle='#091728ee';ctx.fillRect(start,y-2,44,8);
    ctx.fillStyle=color;ctx.fillRect(start+2,y,40*hp,4);
    if(numbered){
      ctx.fillRect(x-27,y-6,15,16);
      ctx.fillStyle='#06122a';ctx.font='900 12px system-ui';ctx.textAlign='center';
      ctx.fillText(f.slot+1,x-19.5,y+6);
    }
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
