// Exact hit footprint, with world-space stripes, segmented edge markers and a charge sweep.
const colors={
 safe:["#78d9b5","#193f39"],laser:["#ff85ae","#692f46"],wafer:["#f0c979","#654e2b"],
 mo:["#ff816d","#6b292f"],stand:["#f6b35f","#644022"],meeting:["#e8cf9b","#58472e"],strike:["#ff9e78","#713b32"]
};
export function drawHazardFootprint(ctx,z,progress,kind="strike",tick=0,steady=false){
 const [edge,base]=colors[kind]??colors.strike;
 const {x,y,rx,ry}=z,rect=kind==="laser",p=Math.max(0,Math.min(1,progress));
 const phase=steady?0:(tick%36)/36;
 ctx.save();ctx.translate(x,y);
 // Clip all pattern work to the actual collision region; no misleading larger warning ring.
 ctx.beginPath();if(rect)ctx.rect(-rx,-ry,rx*2,ry*2);else ctx.ellipse(0,0,rx,ry,0,0,Math.PI*2);ctx.clip();
 ctx.fillStyle=base;ctx.globalAlpha=.30+.12*p;ctx.fillRect(-rx,-ry,rx*2,ry*2);
 ctx.globalAlpha=.28;ctx.strokeStyle=edge;ctx.lineWidth=kind==="wafer"?1:4;
 if(kind==="wafer"){
   for(let v=-rx;v<rx;v+=12){ctx.beginPath();ctx.moveTo(v,-ry);ctx.lineTo(v,ry);ctx.stroke();}
   for(let v=-ry;v<ry;v+=9){ctx.beginPath();ctx.moveTo(-rx,v);ctx.lineTo(rx,v);ctx.stroke();}
 }else{
   for(let v=-rx-2*ry;v<rx+2*ry;v+=16){ctx.beginPath();ctx.moveTo(v+phase*16,ry);ctx.lineTo(v+2*ry+phase*16,-ry);ctx.stroke();}
 }
 ctx.globalAlpha=.22;ctx.fillStyle=edge;ctx.fillRect(-rx,-ry,2*rx*p,2*ry);
 if(p>0&&p<1){ctx.globalAlpha=.82;ctx.fillRect(-rx+2*rx*p-1,-ry,2,2*ry);}
 // Four readable opposing brackets, not an uninterrupted circular outline.
 ctx.globalAlpha=.92;ctx.strokeStyle=edge;ctx.lineWidth=2.4;ctx.lineCap="round";
 if(rect){
   for(const sx of [-1,1])for(const sy of [-1,1]){
     ctx.beginPath();ctx.moveTo(sx*(rx-19),sy*(ry-1));ctx.lineTo(sx*(rx-1),sy*(ry-1));ctx.lineTo(sx*(rx-1),sy*(ry-10));ctx.stroke();
   }
 }else{
   for(let i=0;i<4;i++){
     const a=i*Math.PI/2;ctx.beginPath();ctx.ellipse(0,0,Math.max(1,rx-2),Math.max(1,ry-2),0,a-.27,a+.27);ctx.stroke();
   }
 }
 ctx.restore();
}
