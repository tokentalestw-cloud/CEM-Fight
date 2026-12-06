// A hit can consume one prior aura; secondary damage never calls react().
const pairs = {
  "fire+plant": ["燃燒",10,42],
  "electric+metal": ["導電",9,1],
  "crystal+impact": ["結晶破碎",13,1],
  "magnet+metal": ["碎片聚集",8,1]
};
export function react(attacker,target,tag,tick) {
  if(!tag) return null;
  const old=target.auraUntil>=tick?target.aura:"";
  const key=[old,tag].sort().join("+");
  let rule=pairs[key];
  if(!rule&&old&&old!==tag&&[old,tag].includes("molecule")) rule=["分子反應",7,12];
  if(!rule&&tag==="memory"&&attacker.id==="min") rule=["記憶餘響",6,28];
  if(rule&&tick>=target.reactionReady){
    target.aura="";target.auraUntil=0;target.reactionReady=tick+150;
    return {name:rule[0],amount:rule[1],delay:rule[2]};
  }
  target.aura=tag;target.auraUntil=tick+210;
  return null;
}
