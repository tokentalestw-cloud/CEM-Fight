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
