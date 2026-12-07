export const anchors = ["foot","center","head","leftHand","rightHand","grip","tip","contact","vfx"];
export const phases = ["", "startup", "active", "recovery"];
export const eventTypes = ["sound","trail","particle","hitStop","invulnerability","armor","comboCancel","skillCancel"];

export function frameAt(frames, tick) {
  if (!frames.length) return -1;
  for (let index = 0; index < frames.length; index++) {
    if (tick < frames[index].duration) return index;
    tick -= frames[index].duration;
  }
  return frames.length - 1;
}

export function bounds(data, width, height) {
  let left = width, top = height, right = -1, bottom = -1, partial = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (!alpha) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
      if (alpha < 255 && (x === 0 || y === 0 || x === width - 1 || y === height - 1)) partial++;
    }
  }
  return right < 0 ? null : {x:left,y:top,w:right-left+1,h:bottom-top+1,partial};
}

export function pack(frames, limit = 2048) {
  let x = 2, y = 2, row = 0, width = 0;
  const rects = frames.map(({width:w,height:h}) => {
    if (w + 4 > limit || h + 4 > limit) throw new Error("單張畫格超過 atlas 限制");
    if (x + w + 2 > limit) { x = 2; y += row + 4; row = 0; }
    if (y + h + 2 > limit) throw new Error("Atlas 超過 2048 px，請分動作匯出");
    const rect = {x,y,w,h};
    x += w + 4;
    width = Math.max(width, x - 2);
    row = Math.max(row, h);
    return rect;
  });
  return {width,height:y+row+2,rects};
}

export function packPages(frames, limit = 2048) {
  const pages = [];
  let batch = [];
  let layout;
  for (const frame of frames) {
    try {
      layout = pack([...batch,frame],limit);
    } catch (error) {
      if (!batch.length) throw error;
      pages.push(layout);
      batch = [];
      layout = pack([frame],limit);
    }
    batch.push(frame);
  }
  if (batch.length) pages.push(layout);
  return pages;
}

export function readRig(data) {
  if (!Array.isArray(data.bones) || !data.bones.length || data.bones.length>100) throw new Error("骨骼數量無效");
  const names=new Set(data.bones.map(bone=>bone.name));
  if(names.size!==data.bones.length||data.bones.some(bone=>typeof bone.name!=="string"||
      !Number.isFinite(bone.x)||!Number.isFinite(bone.y)||bone.parent&&!names.has(bone.parent))) {
    throw new Error("CEM 骨骼預覽需要唯一骨名、有效座標及父節點");
  }
  const keys=data.keyframes??[];
  if(!Array.isArray(keys)||keys.some(key=>!Number.isInteger(key.tick)||key.tick<0||
      Object.entries(key.positions??{}).some(([name,p])=>!names.has(name)||
        !Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))) throw new Error("骨骼時間軸無效");
  return {bones:data.bones,keyframes:[...keys].sort((a,b)=>a.tick-b.tick)};
}

export function sampleRig(rig,tick) {
  const nextIndex=rig.keyframes.findIndex(key=>key.tick>tick);
  const right=rig.keyframes[nextIndex];
  const left=nextIndex<0 ? rig.keyframes.at(-1) : rig.keyframes[nextIndex-1];
  const start=left?.tick??0;
  const ratio=right?Math.max(0,(tick-start)/Math.max(1,right.tick-start)):0;
  return new Map(rig.bones.map(bone=>{
    const a=left?.positions?.[bone.name]??[bone.x,bone.y];
    const b=right?.positions?.[bone.name]??a;
    return [bone.name,[a[0]+(b[0]-a[0])*ratio,a[1]+(b[1]-a[1])*ratio]];
  }));
}
