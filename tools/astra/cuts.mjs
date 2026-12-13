export const cuts=[
  {id:"xiang",lineup:["xiang","fu"],mode:"training",frames:90,keys:{22:'attack',36:'attack',52:'attack',92:'skill2',148:'skill1'}},
  {id:"fu",lineup:["fu","min","qi","wei"],mode:"free",frames:100,keys:{40:'awaken',127:'skill1',183:'attack'}},
  {id:"xiang",lineup:["xiang","sheng"],mode:"training",frames:96,keys:{9:'awaken',192:'attack'}}
];
export function next(g,c){
 const a=g.players[0],b=g.players[1],n=g.tick;
 const key=c.keys[n],move=(c.mode==='free'?n<35||n>110:(!c.keys[9]||n>174))&&Math.abs(a.x-b.x)>92;
 const d=move?Math.sign(b.x-a.x):0;
 const y=move&&Math.abs(a.y-b.y)>10?Math.sign(b.y-a.y):0;
 return g.step({x:d,y,pressed:new Set(key?[key]:[]),held:key?{[key]:true}:{}});
}
