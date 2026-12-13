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
    finalImpulse:{push:540,lift:390,down:true},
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

export function installRemainingSkills(profiles) {
  const {sheng,chi,min,wei,yun}=profiles;
  const projectile=(kind,damage,{speed=440,depth=48,radius=24,height=72,offset=28,life=40,pulse=0,delay=0,lane=0,fall=0}={})=>
    ({kind,damage,speed,depth,radius,height,offset,life,pulse,delay,lane,fall});
  const configure=(fighter,labels,skills,moves)=>{
    fighter.labels=labels;
    fighter.skills=skills;
    for(const [i,key] of ["skill1","skill2","awaken"].entries())Object.assign(fighter.moves[key],moves[i]);
  };
  configure(sheng,["盾鋒衝撞","反擊壁壘","巨盾堡壘"],["持盾衝鋒並擊退。","壁壘期間正面格擋一次，反擊近敵。","先立堡壘，接著以巨盾砸擊地面。"],[
    {drive:445,armor:true,push:420,vfxKind:"shield_charge"},
    {self:"shield",hold:126,counterWall:126},
    {start:12,activeEnd:39,end:56,cancelStart:47,cancelEnd:55,windows:[[12,16],[32,39]],
      barrierTicks:90,damage:41,box:[-95,166,92,0,132],drive:0,vfxKind:"fortress_slam"}
  ]);
  configure(chi,["磁浮飛刃","磁極牽引","巨掌擒摔"],["發射磁浮飛刃。","在地面牽引敵人。","金屬巨掌束縛，留在範圍內者會被摔擊。"],[
    {damage:22,projectile:projectile("magnetic_blade",22,{speed:530}),tag:"metal"},
    {damage:15,push:-370,box:[-65,175,90,0,155],tag:"magnet",vfxKind:"magnet_pull"},
    {damage:16,push:-220,windows:null,activeEnd:20,start:13,bind:{duration:28,kind:"metal"},
      followup:{kind:"grab",delay:18,damage:27,range:190,depth:75,push:250,lift:315},vfxKind:"metal_hand"}
  ]);
  configure(min,["記憶迴放","回溯座標","殘響重演"],["投影命中後延遲回放一次。","回到最近一秒的位置，保留當前生命。","三組記憶投影依序放出。"],[
    {projectile:projectile("memory_echo",18),followup:{kind:"echo",delay:18,damage:9,range:235,depth:55,push:40,lift:0}},
    {self:"rewind",damage:0,drive:0,box:[0,0,0,0,0]},
    {projectile:null,windows:[[14,19],[28,33],[41,47]],activeEnd:47,end:64,cancelStart:53,cancelEnd:63,projectiles:[0,1,2].map((pulse)=>projectile("memory_echo",17,{pulse,height:64+pulse*13,lane:(pulse-1)*16,speed:435+pulse*35}))}
  ]);
  configure(wei,["雷光突進","連鎖雷矛","引雷風暴"],["短距離雷光衝刺。","雷矛命中可傳給附近第二個敵人。","三道雷柱依序落在施術者前方。"],[
    {drive:690,evade:9,damage:25,vfxKind:"lightning_dash"},
    {projectile:projectile("lightning_spear",23,{speed:650}),chain:{damage:11,range:135,depth:60}},
    {drive:0,evade:0,windows:[[8,13],[19,24],[28,32]],activeEnd:32,
      projectiles:[0,1,2].map((pulse)=>projectile("storm_bolt",20,{pulse,speed:0,offset:85+pulse*52,height:174,fall:570,depth:49,radius:23,life:25}))}
  ]);
  configure(yun,["分子爆珠","解構凝膠","分子渦爆"],["爆珠命中可波及附近一名敵人。","降低命中對象的傷害抗性。","先牽引到中心，再分段爆開。"],[
    {projectile:projectile("molecular_orb",23,{speed:400,radius:26}),chain:{damage:10,range:76,depth:48}},
    {defenseDebuff:105,damage:16,slow:74,vfxKind:"molecular_field"},
    {windows:[[19,23],[32,37]],activeEnd:37,lift:0,damage:22,push:-245,vortex:true,
      box:[-105,174,100,0,174],vfxKind:"molecular_vortex"}
  ]);
}
