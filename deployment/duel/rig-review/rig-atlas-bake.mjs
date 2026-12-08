export const bakeAtlasSize=1024;
export const bakeBudgetBytes=bakeAtlasSize*bakeAtlasSize*4*2;

function surface(w,h){
  return Object.assign(document.createElement("canvas"),{
    width:w,height:h,complete:true,naturalWidth:w,naturalHeight:h
  });
}

function trimAlpha(ctx,source){
  const {x,y,w,h}=source;
  const {data}=ctx.getImageData(x,y,w,h);
  let left=w,top=h,right=-1,bottom=-1;
  for(let row=0;row<h;row++)for(let col=0;col<w;col++){
    if(!data[(row*w+col)*4+3])continue;
    left=Math.min(left,col);right=Math.max(right,col);
    top=Math.min(top,row);bottom=Math.max(bottom,row);
  }
  if(right<left||bottom<top)return null;
  left=Math.max(0,left-2);top=Math.max(0,top-2);
  right=Math.min(w-1,right+2);bottom=Math.min(h-1,bottom+2);
  return {x:x+left,y:y+top,w:right-left+1,h:bottom-top+1};
}

// Two atlas pages per actor. One-texel zero-alpha gutters isolate adjacent sprites.
export function createRigBake({width,height,render,bounds,keyOf}){
  let generation=0,book=new Map(),pages=[],status={state:"idle",done:0,total:0,packed:0,bytes:0};
  function clear(){
    generation++;
    for(const page of pages){page.width=0;page.height=0;}
    pages=[];
    book=new Map();
    status={state:"idle",done:0,total:0,packed:0,bytes:0};
  }
  async function prepare(poses){
    clear();
    const ticket=generation,started=performance.now();
    status={...status,state:"baking",total:poses.length};
    await new Promise(resolve=>setTimeout(resolve,0));
    if(ticket!==generation)return false;
    const temporary=surface(width,height);
    const ctx=temporary.getContext("2d",{willReadFrequently:true});
    const coverage=bounds(ctx,width,height);
    const maxPages=bakeBudgetBytes/(bakeAtlasSize*bakeAtlasSize*4);
    let active=null,x=1,y=1,row=0;
    try{
      for(const pose of poses){
        // Yield between poses so the UI can paint progress or cancel after a wardrobe change.
        await new Promise(resolve=>setTimeout(resolve,0));
        if(ticket!==generation)return false;
        status.done++;
        const key=keyOf(pose);
        if(book.has(key))continue;
        coverage.reset();
        render(ctx,pose);
        const rough=coverage.rect();
        const source=rough&&trimAlpha(ctx,rough);
        if(!source||source.w+2>bakeAtlasSize||source.h+2>bakeAtlasSize)continue;
        if(x+source.w+1>bakeAtlasSize){x=1;y+=row;row=0;}
        if(!active||y+source.h+1>bakeAtlasSize){
          if(pages.length===maxPages)break;
          active=surface(bakeAtlasSize,bakeAtlasSize);
          pages.push(active);
          x=y=1;row=0;
          status.bytes=pages.length*bakeAtlasSize*bakeAtlasSize*4;
        }
        active.getContext("2d").drawImage(temporary,source.x,source.y,source.w,source.h,x,y,source.w,source.h);
        book.set(key,{image:active,source,rect:{x,y,w:source.w,h:source.h}});
        status.packed++;
        row=Math.max(row,source.h+2);
        x+=source.w+2;
      }
      if(ticket!==generation)return false;
      status={...status,state:status.done===status.total?"ready":"budget",ms:performance.now()-started};
      return true;
    }catch(error){
      if(ticket===generation){
        clear();
        status={...status,state:"error",message:error.message};
      }
      return false;
    }finally{
      temporary.width=0;
      temporary.height=0;
    }
  }
  return {prepare,clear,get:pose=>["ready","budget"].includes(status.state)?book.get(keyOf(pose)):undefined,get status(){return status;}};
}
