import test from "node:test";
import assert from "node:assert/strict";
import {GameLoop,bounds} from "../deployment/duel/training/engine.mjs";
import {profiles} from "../deployment/duel/training/moves.mjs";
import {react} from "../deployment/duel/training/reactions.mjs";

const input=(key,x=0,y=0,held={})=>({x,y,held,pressed:new Set(key?[key]:[])});
const frames=(game,n)=>Array.from({length:n},()=>game.step()).flat();
const practice=(id,other="fu")=>{
  const g=new GameLoop(id,{lineup:[id,other]});
  g.players[1].x=g.players[0].x+82;
  g.freeEnergy=false;
  return g;
};

for(const [id,p] of Object.entries(profiles).filter(([,p]) => !p.encounterOnly)){
  test(id+" moves, jumps, chains, dodges and uses all three abilities",()=>{
    const g=practice(id),[a,b]=g.players;
    const {x,y}=a;
    for(let i=0;i<9;i++)g.step(input(null,-1,-1));
    assert.ok(a.x<x&&a.y<y);
    g.step(input("jump"));
    frames(g,12);assert.ok(a.z>30);
    frames(g,70);assert.equal(a.z,0);
    g.step(input("dash"));
    assert.equal(a.state,"Dodge");assert.ok(a.invul>0);
    frames(g,20);
    g.step(input(null,0,0,{guard:true}));assert.equal(a.state,"GuardStart");
    frames(g,4);
    a.face=1;
    const chain=new Set();
    for(let i=0;i<110;i++){
      b.x=a.x+78;b.y=a.y;
      g.step(input(i%8===0?"attack":null));chain.add(a.state);
    }
    for(const label of ["Attack1","Attack2","Attack3"])assert.ok(chain.has(label),label);
    for(const key of ["skill1","skill2","awaken"]){
      const k=practice(id),[owner,target]=k.players,m=p.moves[key];
      owner.hp-=40;
      const energy=owner.energy, hp=owner.hp;
      const initial=k.step(input(key));
      assert.ok(owner.cooldown[key]>0,key);
      assert.ok(energy-owner.energy>0,key);
      const events=[...initial,...frames(k,115)];
      assert.ok(events.some(e=>e.kind===(m.self||m.spawnDecoy?"support":"hit")),key+" active");
      if(m.self==="heal")assert.ok(owner.hp>hp);
      if(m.self==="shield")assert.ok(owner.shieldUntil>0);
      if(m.spawnDecoy)assert.ok(k.props.some(prop=>prop.decoy&&prop.hp>0));
      if(!m.self&&!m.spawnDecoy)assert.ok(target.hp<target.maxHp);
    }
    const recovery=practice("fu",id),states=new Set();
    recovery.step(input("heavy"));
    for(let i=0;i<120;i++){recovery.step();states.add(recovery.players[1].state);}
    for(const state of ["HitHeavy","Knockdown","GetUp","Idle"])assert.ok(states.has(state),state);
    const fight=new GameLoop(id,{mode:"versus",level:"easy",lineup:[id,"fu"]});
    fight.players[0].hp=1;fight.players[1].x=fight.players[0].x+70;
    frames(fight,360);assert.equal(fight.players[0].state,"Defeat");
    assert.equal(fight.result,1);
    assert.equal(practice(id).players[0].hp,p.hp);
  });
}

test("all six reactions are capped, consume a status and suppress repeated triggers",()=>{
  for(const [source,old,tag,name] of [
    ["fu","plant","fire","燃燒"],["wei","metal","electric","導電"],["fu","crystal","impact","結晶破碎"],
    ["chi","metal","magnet","碎片聚集"],["yun","fire","molecule","分子反應"],["min","","memory","記憶餘響"]
  ]){
    const target={aura:old,auraUntil:250,reactionReady:0};
    const reaction=react({id:source},target,tag,50);
    assert.equal(reaction.name,name);
    assert.ok(reaction.amount<=13&&reaction.delay<=42);
    assert.equal(target.aura,"");
    assert.equal(react({id:source},target,tag,51),null);
    assert.ok(target.reactionReady>51);
  }
  const g=practice("min"),b=g.players[1];
  const events=[...g.step(input("skill1")),...frames(g,150)];
  const echo=events.filter(e=>e.kind==="reaction");
  assert.equal(echo.length,1);
  assert.equal(b.maxHp-b.hp,events.filter(e=>e.amount).reduce((sum,e)=>sum+e.amount,0));
});

test("team allies cannot hit each other and FFA counts the same hit against different opponents",()=>{
  for(const mode of ["teams","free"]){
    const g=new GameLoop("fu",{mode,lineup:["fu","xiang","sheng","qi"],level:"easy"});
    const [a,b,c,d]=g.players;
    Object.assign(b,{x:820,y:454});
    Object.assign(c,{x:a.x+85,y:a.y});
    Object.assign(d,{x:a.x+125,y:a.y+25});for(const o of [b,c,d])o.aiAttackCooldown=9999;
    const events=[...g.step(input("awaken")),...frames(g,75)];
    assert.equal(mode==="teams",c.hp===c.maxHp);
    assert.ok(d.hp<d.maxHp);
    assert.ok(events.some(e=>e.sourceSlot===0&&e.amount));
  }
});

test("all three AI levels and match formats fight with finite resources",()=>{
  for(const level of ["easy","normal","hard"])for(const mode of ["versus","teams","free"]){
    const g=new GameLoop("xiang",{mode,level,lineup:mode==="versus"?["xiang","fu"]:["xiang","fu","wei","sheng"]});
    let damage=0,enemyAbility=false;
    for(let i=0;i<3600&&g.result===null;i++){
      for(const e of g.step(input(i%20===0?"attack":null,i%120<60?1:-1)))if(e.amount)damage+=e.amount;
      for(const p of g.players.slice(1))enemyAbility ||= Object.values(p.cooldown).some(Boolean);
      assert.ok(g.players.every(p=>p.energy>=0&&p.energy<=p.maxEnergy&&p.x>=bounds.minX&&p.x<=bounds.maxX));
    }
    assert.ok(damage>0,level+" "+mode);
    if(level==="easy")assert.equal(enemyAbility,false);
    else if(level==="hard"||mode!=="versus")assert.ok(enemyAbility,level+" "+mode);
  }
});

test("the nine passive traits have observable effects",()=>{
  const hit=(id,key="skill1",aura="",other="fu")=>{
    const g=practice(id,other),[a,b]=g.players;
    Object.assign(b,{aura,auraUntil:300});
    a.energy=70;
    const events=g.step(input(key));
    for(let i=0;i<80&&!events.some(e=>e.kind==="hit");i++)events.push(...g.step());
    assert.ok(events.some(e=>e.kind==="hit"),id);
    return {g,a,b,damage:events.find(e=>e.kind==="hit").amount};
  };
  assert.ok(hit("fu","heavy").a.energy>78);
  function chip(other){
    const g=practice("fu",other);
    const guard=input(null,0,0,{guard:true});
    g.step(input("attack"),guard);
    for(let i=0;i<15;i++)g.step(input(),guard);
    return g.players[1].maxHp-g.players[1].hp;
  }
  assert.ok(chip("sheng")<chip("xiang"));
  const sword=practice("xiang"),[blade]=sword.players;
  Object.assign(blade,{state:"Attack3",move:profiles.xiang.moves.Attack3,moveKey:"Attack3",
    struck:true,age:profiles.xiang.moves.Attack3.activeEnd-3});
  sword.step(input("skill1"));assert.equal(blade.state,"Skill1");
  assert.ok(hit("qi","skill1","crystal").damage>hit("qi").damage);
  const plant=practice("xuan");plant.players[0].energy=10;frames(plant,30);
  assert.ok(plant.players[0].energy>19);
  assert.ok(Math.abs(hit("chi","skill1","metal").b.vx)>Math.abs(hit("chi").b.vx));
  assert.ok(hit("min").g.pending.some(item=>item.name==="記憶餘響"));
  const lightning=practice("wei");lightning.step(input("dash"));assert.ok(lightning.players[0].invul>10);
  assert.ok(hit("yun","skill1","fire").a.energy>hit("yun").a.energy+8);
});

test("arena props break on active hits, and a replay produces the same serializable snapshot",()=>{
  function replay(){
    const g=new GameLoop("fu",{mode:"versus",lineup:["fu","sheng"]});
    Object.assign(g.players[0],{x:390,y:320});
    Object.assign(g.players[1],{x:850,y:445});
    const events=[...g.step(input("heavy")),...frames(g,80)];
    assert.ok(events.some(e=>e.kind==="debris"));
    assert.equal(g.props[0].hp,0);
    return JSON.parse(JSON.stringify(g.snapshot()));
  }
  assert.deepEqual(replay(),replay());
});
