export function createBattleStats(){
  return {ticks:0,damageDealt:0,damageTaken:0,hits:0,blocked:0,received:0,guards:0,evades:0,skills:0,ultimate:0,attacks:0,maxCombo:0,defeated:0};
}
export function recordBattleEvents(stats,events,slot=0){
  for(const e of events??[]){
    const source=e.sourceSlot??e.slot, target=e.targetSlot??(Number.isInteger(e.target)?e.target:null);
    const amount=Number.isFinite(e.amount??e.dmg)?Math.max(0,e.amount??e.dmg):0;
    if(["hit","block","guard","reaction"].includes(e.kind)){
      if(source===slot&&target!==slot){
        stats.damageDealt+=amount;
        if(e.kind==="hit")stats.hits++;
        if(e.kind==="block"||e.kind==="guard")stats.blocked++;
        stats.maxCombo=Math.max(stats.maxCombo,Number.isFinite(e.combo)?e.combo:0);
      }
      if(target===slot&&source!==slot){
        stats.damageTaken+=amount;
        if(e.kind==="hit")stats.received++;
        if(e.kind==="block"||e.kind==="guard")stats.guards++;
      }
    }
    if(e.kind==="evade"&&target===slot)stats.evades++;
    if(source===slot&&e.kind==="skill-prep"){
      stats.skills++;
      if(e.move==="awaken")stats.ultimate++;
    }
    if(source===slot&&e.kind==="swing"&&!["skill1","skill2","awaken"].includes(e.move))stats.attacks++;
  }
  return stats;
}
export function battleTime(ticks){
  const seconds=Math.max(0,Math.floor(ticks/60));
  return Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
}


// Keep detailed telemetry for combat accounting, but only show useful outcomes.
export function resultSummary(outcome,hero,stats,{duel=false}={}){
  const life=hero?.maxHp>0&&Number.isFinite(hero.hp)?Math.round(Math.max(0,Math.min(1,hero.hp/hero.maxHp))*100):0;
  const time=["time","用時",battleTime(stats.ticks)];
  const health=["health","剩餘生命",life+"%"];
  const defeated=["target","擊倒敵人",stats.defeated];
  const combo=["combo","最高連擊",stats.maxCombo];
  return duel
    ? [time,outcome==="loss"?["target","命中",stats.hits]:health,combo]
    : [time,defeated,outcome==="win"?health:combo];
}
