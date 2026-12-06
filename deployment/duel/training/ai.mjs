const settings = {
  easy:{reaction:20,skill:false,guard:false,counter:false},
  normal:{reaction:13,skill:true,guard:true,counter:false},
  hard:{reaction:8,skill:true,guard:true,counter:true}
};
export function aiCommand(f,target,tick,level) {
  const rule=settings[level] ?? settings.easy;
  const x=target.x-f.x,y=target.y-f.y;
  const close=Math.abs(x)<130&&Math.abs(y)<39;
  const near=Math.abs(x)<196&&Math.abs(y)<56;
  const due=(tick+f.slot*7)%rule.reaction===0;
  const defense=rule.guard&&Boolean(f.aiGuardUntil>tick);
  if(due&&near&&rule.guard&&target.move&&target.age>=rule.reaction/2&&target.age<target.move.activeEnd){
    f.aiGuardUntil=tick+16;
    if(rule.counter&&close&&tick%3===0) return {x:Math.sign(x),y:-Math.sign(y||1),held:{run:false},pressed:new Set(["dash"])};
  }
  let action=null;
  if(due&&!defense){
    if (rule.skill&&near&&f.cooldown.skill2===0&&f.energy>=35&&(target.z>20||tick%3===0)) action="skill2";
    else if(rule.skill&&near&&f.cooldown.skill1===0&&f.energy>=29&&(!close||rule.counter)) action="skill1";
    else if(close) action="attack";
  }
  return {x:Math.abs(x)>88?Math.sign(x):0,
    y:Math.abs(y)>18?Math.sign(y):0,
    held:{guard:defense,run:Math.abs(x)>220},pressed:new Set(action?[action]:[])};
}
