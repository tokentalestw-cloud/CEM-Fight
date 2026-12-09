// Provisional values, fixed simulation ticks. Only the three pilot researchers
// are modified here. Other kits continue using their existing move tables.
export function installSkillSlice(profiles) {
  const {fu,qi,xuan}=profiles;
  const shot=(kind,damage,offset,height,depth,radius,speed,life)=>({pulse:0,kind,damage,offset,height,depth,radius,speed,life});
  Object.assign(fu.moves.skill1,{projectile:shot("flame_fist",35,28,79,52,32,510,25),push:460});
  Object.assign(fu.moves.skill2,{drive:530,damage:32,box:[-55,117,66,8,144],push:305,vfxKind:"dash_blast"});
  Object.assign(fu.moves.awaken,{
    windows:[[19,22],[28,31],[37,40]],activeEnd:40,end:61,cancelStart:57,cancelEnd:60,
    projectile:null,projectiles:[0,1,2].map((pulse)=>({...shot("fire_dragon",18,40,70,104,41,395+pulse*36,54),pulse})),
    damage:18,burn:{amount:3,pulses:3,interval:18},push:145,lift:0,down:false
  });
  fu.labels=["炎拳","炎衝","火龍"];
  fu.skills=["具碰撞的巨拳向前擊退。","火焰突進後爆炸。","三段火龍向前，命中可燃燒。"];

  Object.assign(qi.moves.skill1,{lift:0,down:false,damage:23,bind:{duration:32,kind:"crystal"}});
  Object.assign(qi.moves.skill2,{
    self:null,windows:[[14,17],[28,32]],start:14,activeEnd:32,end:49,cancelStart:45,cancelEnd:48,
    barrierTicks:60,damage:27,box:[-92,120,88,5,174],vfxKind:"crystal_burst"
  });
  Object.assign(qi.moves.awaken,{
    self:null,projectile:null,projectiles:null,windows:null,damage:34,lift:0,down:false,
    box:[-110,160,94,0,175],bind:{duration:55,kind:"crystal"},vfxKind:"crystal_cage"
  });
  qi.labels=["晶牢","晶壁","鎖晶"];
  qi.skills=["晶牢短暫封鎖敵人。","先建立晶壁，第二段爆裂。","晶塊鎖住肢體後破裂。"];

  Object.assign(xuan.moves.skill1,{self:null,spawnDecoy:true,projectile:null});
  Object.assign(xuan.moves.skill2,{self:null,healOnCast:xuan.moves.skill2.power,projectile:shot("thorn_field",16,92,27,96,62,0,105),slow:80});
  Object.assign(xuan.moves.awaken,{
    self:null,projectile:null,projectiles:null,windows:null,damage:28,lift:0,down:false,
    box:[-105,177,106,0,120],bind:{duration:42,kind:"roots"},burn:{amount:4,pulses:3,interval:18},vfxKind:"roots"
  });
  xuan.labels=["植偶","棘地","盤根"];
  xuan.skills=["召喚有血量的植偶，吸引附近電腦敵人。","保留既有治癒，生成持續存在且可減速的棘地。","地面根系束縛並週期傷害。"];
}

export const decoySpec={hp:46,lifetime:270,offset:114,aggro:235};
