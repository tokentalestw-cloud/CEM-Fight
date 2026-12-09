const fs = require("node:fs");
const path = require("node:path");
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.CEM_TEST_URL || "http://localhost:3000";
const output = path.resolve(process.argv[2] || "deployment/duel/rig-review/offline");

async function main() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
  try {
    const page = await browser.newPage();
    await page.goto(base + "/health");
    for (const character of ["fu", "xiang"]) {
      const result = await page.evaluate(async character => {
        const root = "/duel/ui/rig-review/";
        const [{createRigPainter,cleanReference},{SkinManager},{pilotRigs},{actions,reviewFighter},
          {offlineStates,offlineOutfits}] = await Promise.all(
          ["sandbox","skins","pilot-rigs","actions","offline-atlas"].map(name => import(root + name + ".mjs")));
        const image = new Image();
        image.src = "/duel/art/" + character + "_action.png";
        await image.decode();
        const source = cleanReference(image);
        const wardrobe = new SkinManager({approved:source,character});
        if (!await wardrobe.select(offlineOutfits[character])) throw new Error("Original outfit selection failed");
        const painter = createRigPainter(source,wardrobe,{character});
        const {actions:clips,fighter:make} = pilotRigs[character] ?? {actions,fighter:reviewFighter};
        const canvas = (width,height) => Object.assign(document.createElement("canvas"),{width,height});
        const pages = [];
        const manifest = {version:1,character,pivot:[painter.px,painter.py],pages:[],clips:{}};
        const scale = .5;
        const frame = canvas(Math.ceil(painter.width*scale),Math.ceil(painter.height*scale));
        const ctx = frame.getContext("2d",{willReadFrequently:true});
        let x = 1, y = 1, row = 0;
        for (const state of offlineStates) {
          if (!clips[state]) continue;
          const first = make(state,0);
          const move = first.move;
          // Keep authored startup, active and recovery boundaries exact. Hold each sampled drawing within its phase.
          const ranges = move ? [[0,move.start],[move.start,move.activeEnd],[move.activeEnd,move.end]]
            : [[0,clips[state].ticks]];
          const clip = {moveKey:first.moveKey || null,frames:[]};
          for (const [start,end] of ranges) {
            if (end <= start) continue;
            const age = Math.floor((start+end-1)/2);
            const actor = {...make(state,age),vx:0,vy:0,walkPhase:0};
            painter.renderPose(actor,painter.base.worldH/source.height);
            ctx.clearRect(0,0,frame.width,frame.height);
            ctx.drawImage(painter.frame,0,0,frame.width,frame.height);
            const pixels = ctx.getImageData(0,0,frame.width,frame.height).data;
            let l=frame.width,t=frame.height,r=-1,b=-1;
            for (let i=3;i<pixels.length;i+=4) if (pixels[i]) {
              const pixel=(i-3)/4, col=pixel%frame.width, line=Math.floor(pixel/frame.width);
              l=Math.min(l,col);t=Math.min(t,line);r=Math.max(r,col);b=Math.max(b,line);
            }
            if (r<0) throw new Error("Empty frame: "+state);
            l=Math.max(0,l-2);t=Math.max(0,t-2);
            r=Math.min(frame.width-1,r+2);b=Math.min(frame.height-1,b+2);
            const w=r-l+1,h=b-t+1;
            if (x+w+1>1024) {x=1;y+=row;row=0;}
            if (!pages.length || y+h+1>1024) {
              if (pages.length===4) throw new Error("Exceeded four-page budget: "+state);
              pages.push(canvas(1024,1024));
              x=1;y=1;row=0;
            }
            pages.at(-1).getContext("2d").drawImage(frame,l,t,w,h,x,y,w,h);
            clip.frames.push({start,end,age,page:pages.length-1,rect:{x,y,w,h},
              source:{x:l/scale,y:t/scale,w:w/scale,h:h/scale}});
            row=Math.max(row,h+2);x+=w+2;
          }
          manifest.clips[state]=clip;
        }
        manifest.pages=pages.map((_,index)=>character+"-"+index+".png");
        return {manifest,pages:pages.map(page=>page.toDataURL().split(",")[1])};
      },character);
      fs.mkdirSync(output,{recursive:true});
      result.pages.forEach((page,index)=>fs.writeFileSync(path.join(output,result.manifest.pages[index]),Buffer.from(page,"base64")));
      fs.writeFileSync(path.join(output,character+".json"),JSON.stringify(result.manifest,null,2)+"\n");
      console.log(character,result.pages.length,Object.values(result.manifest.clips).reduce((sum,clip)=>sum+clip.frames.length,0));
    }
  } finally {
    await browser.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
