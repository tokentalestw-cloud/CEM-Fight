// Colors match the existing stage art. The original image remains the base layer.
const palettes = {
  lawn:["#ffddb0","#779cb2","#253f31"],
  ch2_stage01:["#ffe0a2","#a96b49","#402a28"],
  ch2_stage02:["#daf8ff","#5ab8cc","#173447"],
  ch2_stage03:["#ffd7a0","#c77b62","#331f33"],
  ch2_stage04:["#def7bf","#78ae98","#172e28"],
  ch2_stage05:["#c3faff","#6e9ec9","#152433"],
  ch2_stage06:["#e2dcff","#947ecf","#251b3f"]
};

// Horizon height, breeze rate and maximum flecks, calibrated against each latest image.
const stageDepth = {
  ch2_stage01:[.70,1,6], ch2_stage02:[.60,1.45,7], ch2_stage03:[.73,.43,4],
  ch2_stage04:[.77,.28,5], ch2_stage05:[.65,.38,4], ch2_stage06:[.59,1.3,6]
};

export function stageAtmosphere(stage) {
  return Object.hasOwn(palettes,stage)?palettes[stage]:null;
}

// Two small reusable strips (96 KiB RGBA combined). Repaint only on stage changes.
export class StageAtmosphere {
  constructor() {
    this.light = document.createElement("canvas");
    this.light.width = 128;
    this.light.height = 128;
    this.edge = document.createElement("canvas");
    this.edge.width = 128;
    this.edge.height = 64;
  }

  prepare(stage) {
    const palette = stageAtmosphere(stage);
    if (!palette) return false;
    if (this.stage === stage) return true;
    this.stage = stage;
    const [sun,mist,turf] = palette;
    const light = this.light.getContext("2d");
    light.clearRect(0,0,128,128);
    const beam = light.createRadialGradient(27,14,0,27,14,101);
    beam.addColorStop(0,sun+"66");
    beam.addColorStop(1,sun+"00");
    light.fillStyle=beam;
    light.fillRect(0,0,128,104);
    const haze = light.createLinearGradient(0,45,0,100);
    haze.addColorStop(0,mist+"00");
    haze.addColorStop(.47,mist+"35");
    haze.addColorStop(1,mist+"00");
    light.fillStyle=haze;
    light.fillRect(0,45,128,55);
    const edge = this.edge.getContext("2d");
    edge.clearRect(0,0,128,64);
    const floor = edge.createLinearGradient(0,0,0,64);
    floor.addColorStop(0,turf+"00");
    floor.addColorStop(1,turf+"9a");
    edge.fillStyle=floor;
    edge.fillRect(0,0,128,64);
    return true;
  }

  back(ctx, stage, w, h, cameraX, tick, quality, reduced) {
    if (!this.prepare(stage)) return false;
    const drift = reduced ? 0 : Math.max(-.02,Math.min(.02,(cameraX-480)/18000));
    ctx.save();
    ctx.resetTransform();
    ctx.globalAlpha=quality<=1?.36:.60;
    const [horizon,wind,limit]=stageDepth[stage]??[.74,1,8];
    ctx.drawImage(this.light,-w*(.025+drift),0,w*1.05,h*horizon);
    // Airborne flecks stay above the playable plane and use no persistent objects.
    if (quality>1 && !reduced) {
      const count = Math.min(limit,quality >= 2 ? 8 : 4);
      ctx.fillStyle = palettes[stage][0];
      ctx.globalAlpha=.18;
      for (let i=0;i<count;i++) {
        const x=w*((i*.193+tick*.00018*wind)%1-drift);
        const y=h*(.15+i%3*.073)+Math.sin(tick/53+i)*h*.012;
        ctx.fillRect(x,y,Math.max(1,w*.0017),Math.max(1,h*.0025));
      }
    }
    ctx.restore();
    return true;
  }

  floor(ctx, stage, bounds) {
    if (!Object.hasOwn(stageDepth,stage) || this.stage!==stage) return;
    ctx.save();
    ctx.globalAlpha=.23;
    ctx.drawImage(this.edge,bounds.minX,bounds.minY,bounds.maxX-bounds.minX,bounds.maxY-bounds.minY);
    ctx.restore();
  }

  foreground(ctx, stage, w, h) {
    if (this.stage !== stage) return;
    ctx.save();
    ctx.resetTransform();
    // Bottom three percent only. The HUD and touch controls render above it.
    ctx.globalAlpha=.35;
    ctx.drawImage(this.edge,0,h*.97,w,h*.03);
    ctx.restore();
  }
}

export function drawBossEntrance(ctx, name, remaining, duration, reduced) {
  const opacity = reduced ? 1 : Math.min(1, remaining/22, (duration-remaining+1)/18);
  ctx.save();
  ctx.globalAlpha=opacity;
  ctx.fillStyle="#111523e8";
  ctx.fillRect(175,148,610,69);
  ctx.fillStyle="#efc778";
  ctx.fillRect(175,148,610,2);
  ctx.fillRect(175,215,610,2);
  ctx.textAlign="center";
  ctx.font="900 23px system-ui";
  ctx.fillText(name,480,179,570);
  ctx.fillStyle="#d4e7ec";
  ctx.font="600 12px system-ui";
  ctx.fillText("空白鍵或「跳過演出」立即開戰",480,201);
  ctx.restore();
}
