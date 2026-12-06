// Frame counts and world-space box offsets, relative to the attacker's feet.
const strike = (active, end, damage, box, extra = {}) => ({
  start: active, activeEnd: active + 4, end, damage, box,
  stun: 18, push: 170, lift: 0, stop: 4, cost: 0, cooldown: 0, drive: 0, ...extra
});
export const profiles = {
  fu: {
    name: "福哥", color: "#ffa059", speed: 222, walkRate: 8,
    labels: ["崩拳", "震地", "超載"],
    moves: {
      Attack1: strike(8,22,11,[28,97,35,53,155]),
      Attack2: strike(8,24,14,[25,113,37,49,164],{push:220}),
      Attack3: strike(12,33,20,[18,122,42,46,173],{push:355,stop:6,down:true}),
      HeavyAttack: strike(15,41,30,[12,141,43,40,171],{push:450,stop:8,down:true,armor:true,break:65}),
      AirAttack: strike(7,27,15,[6,108,42,-85,89],{lift:240,stop:5}),
      skill1: strike(13,36,29,[19,147,49,35,167],{drive:500,push:480,down:true,stop:8,cost:25,cooldown:220,armor:true}),
      skill2: strike(17,49,25,[-104,143,72,0,95],{push:270,lift:430,stop:7,cost:32,cooldown:360}),
      awaken: strike(20,57,45,[-126,196,83,0,210],{push:490,lift:420,down:true,stop:10,cost:75,cooldown:600,armor:true})
    }
  },
  xiang: {
    name: "阿祥", color: "#6abaff", speed: 264, walkRate: 10,
    labels: ["穿斬", "浮空刃", "刃域"],
    moves: {
      Attack1: strike(5,17,9,[22,133,31,45,162],{stop:3,drive:180,stun:15}),
      Attack2: strike(6,20,12,[18,149,38,48,175],{stop:3,drive:230,stun:16}),
      Attack3: strike(8,27,15,[10,162,40,44,191],{lift:390,stop:5,drive:210}),
      HeavyAttack: strike(11,34,23,[7,170,43,40,170],{push:310,stop:7,break:52}),
      AirAttack: strike(5,21,14,[4,161,44,-100,107],{lift:295,stop:4,drive:325}),
      skill1: strike(8,29,22,[6,158,40,36,171],{drive:630,push:230,stop:5,cost:21,cooldown:165}),
      skill2: strike(9,25,18,[6,143,55,16,220],{drive:248,lift:420,stop:6,cost:25,cooldown:265}),
      awaken: strike(11,49,12,[-111,158,94,9,190],{
        activeEnd:35,windows:[[11,15],[21,25],[30,35]],push:50,stop:4,cost:48,cooldown:420,
        projectile:{pulse:2,offset:15,height:90,depth:74,radius:48,speed:455,life:21,damage:17}
      })
    }
  }
};
