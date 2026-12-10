// Server-side pilot. Same fixed-tick engine as campaign, training and AI modes.
import {createInterface} from "node:readline";
import {GameLoop} from "./duel/training/engine.mjs";

const activeRooms=new Map();
const neutral={x:0,y:0,held:{},pressed:new Set()};
const input=command=>command?{...command,pressed:new Set(command.pressed)}:neutral;
function fighterPacket(f){
  return {
    character:f.id,x:f.x,y:f.y,z:f.z,vx:f.vx,vy:f.vy,vz:f.vz,facing:f.face,
    hp:f.hp,maxHp:f.maxHp,energy:f.energy,maxEnergy:f.maxEnergy,guardValue:f.guard,
    combatState:f.state,combatAge:f.age,moveKey:f.move?f.moveKey:null,freeze:f.freeze,invul:f.invul,
    combo:f.combo,walkPhase:f.walkPhase,immobilizedUntil:f.immobilizedUntil,bindKind:f.bindKind,bindArt:f.bindArt,bindArtStart:f.bindArtStart,shieldUntil:f.shieldUntil,shieldArt:f.shieldArt,defenseWeakUntil:f.defenseWeakUntil,
    cooldowns:Object.fromEntries(Object.entries(f.cooldown).map(([key,value])=>[key,value/60]))
  };
}
for await(const line of createInterface({input:process.stdin})){
  const requests=JSON.parse(line), alive=new Set(), response={};
  for(const room of requests){
    alive.add(room.key);
    let game=activeRooms.get(room.key);
    if(!game){
      game=new GameLoop(room.lineup[0],{mode:"duel",lineup:room.lineup,map:room.map});
      activeRooms.set(room.key,game);
    }
    const events=room.paused||game.result!==null ? [] : game.step(input(room.inputs[0]),input(room.inputs[1]));
    response[room.key]={
      tick:game.tick, fighters:game.players.map(fighterPacket), events, props:game.props,
      projectiles:game.projectiles.map(p=>({x:p.x,y:p.y,z:p.z,vx:p.vx,vz:p.vz??0,delay:p.delay??0,visualWave:p.visualWave,visualLane:p.visualLane,kind:p.kind,color:p.color,age:p.age,radius:p.radius,depth:p.depth})),
      winner:game.result ?? (room.expired ? (game.players[0].hp===game.players[1].hp?-1:
        game.players[0].hp>game.players[1].hp?0:1) : null)
    };
  }
  for(const key of activeRooms.keys())if(!alive.has(key))activeRooms.delete(key);
  process.stdout.write(JSON.stringify(response)+"\n");
}
