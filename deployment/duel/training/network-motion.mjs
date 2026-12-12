const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const locomotion=new Set(["Idle","Walk","RunStart","RunLoop","RunStop","Turn"]);
export function predictedOffset(f,cmd,profile,context){
  if(!context.active || context.age>100 || !cmd || f.hp<=0 || f.z>0 || f.freeze>0 ||
     f.immobilizedUntil>context.tick || !locomotion.has(f.state) ||
     cmd.guard || cmd.attack || cmd.heavy || cmd.attackTap || cmd.heavyTap || cmd.skill || cmd.jump || cmd.dash)
    return {x:0,y:0};
  const len=Math.max(1,Math.hypot(cmd.x,cmd.y));
  const speed=cmd.run?(profile.runSpeed??profile.speed*1.47):profile.speed;
  const seconds=clamp((context.rtt??66)/2000,.016,.065);
  if(!Number.isFinite(speed))return {x:0,y:0};
  return {x:clamp(cmd.x/len*speed*seconds,-18,18),y:clamp(cmd.y/len*speed*seconds*.65,-12,12)};
}
export function smoothPosition(previous,target,dt,local=false){
  if(!previous || Math.hypot(target.x-previous.x,target.y-previous.y)>65 || Math.abs(target.z-previous.z)>45)
    return {...target};
  const factor=1-Math.exp(-clamp(dt,0,.05)*(local?38:25));
  return {x:previous.x+(target.x-previous.x)*factor,y:previous.y+(target.y-previous.y)*factor,z:previous.z+(target.z-previous.z)*factor};
}
