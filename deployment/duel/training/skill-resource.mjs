// Cooldown is in simulation ticks in the engine, seconds in network snapshots.
export function skillResource(move,cooldown,energy,ticksPerSecond=60){
 const remaining=Math.max(0,Number.isFinite(cooldown)?cooldown:Infinity);
 const seconds=remaining/ticksPerSecond;
 const cost=move?.cost??0;
 const deficit=Math.max(0,cost-(Number.isFinite(energy)?energy:0));
 return {ready:Boolean(move)&&remaining===0&&deficit===0,seconds,cost,deficit,
   fraction:move?Math.min(1,seconds*60/Math.max(1,move.cooldown)):0,
   countdown:remaining>0?(Math.ceil(seconds*10)/10).toFixed(1):""};
}
export function skillHardLock(f,tick){
 if(!f||f.hp<=0||f.state==="Victory"||f.state==="Defeat")return "戰鬥結束";
 if(f.immobilizedUntil>tick)return f.bindKind==="production"?"罰站中":"束縛中";
 return "";
}
