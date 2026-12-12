import {test} from "node:test";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {FAB_ATTACKS,MEETING_LINES,MEETING_ENGINEERS,FAB_MEETING_LOCK_TICKS,FAB_MEETING_SCENE_TICKS,fabZoneOutline,fabMeetingSpeaker,buildFabAttack,stepFabEncounter,resetFabEncounter,inFabZone} from "../deployment/duel/training/fab-boss.mjs";
import {harmonyStages} from "../deployment/duel/training/visual-harmony.mjs";
import {CH2_ENEMIES,CH2_BOSS_ZEPHYR_X,CH2_ASSET_MANIFEST} from "../deployment/duel/training/chapter2-data.mjs";
import {GameLoop} from "../deployment/duel/training/engine.mjs";
const idle={x:0,y:0,held:{},pressed:new Set()};
function match(){
 const hero={slot:0,x:400,y:370,z:0,hp:460,invul:0,queued:new Map(),vx:1,vy:1,vz:0,immobilizedUntil:0};
 const boss={slot:1,hp:1080,freeze:0,state:"Idle",vx:0,vy:0};
 const g={mode:"solo",chapter:2,isBossStage:true,bossPhase:3,tick:1,players:[hero,boss],events:[]};
 resetFabEncounter(g);return {g,hero,boss};
}
const damage=(a,b,m)=>{b.hp-=m.damage};
const enter=(f,state)=>{f.state=state;f.moveKey=null;f.move=null;};
test("all 19 chapter two monsters map to real redrawn WebP art",()=>{
 const paths=Object.entries(harmonyStages).filter(([k])=>k.startsWith("ch2_")).flatMap(([k,p])=>Object.values(p.enemies));
 assert.equal(paths.length,19);
 for(const path of paths){assert.match(path,/redraw-/);assert.ok(existsSync(new URL("../assets/"+path,import.meta.url)),path);}
 for(const e of Object.values(CH2_ENEMIES))assert.ok(harmonyStages[e.stage].enemies[e.assetRef+".webp"]);
});
test("the same executive artwork loads in default and fallback Boss paths",()=>{
 const actual=CH2_BOSS_ZEPHYR_X.art, stage=harmonyStages.ch2_stage06.enemies;
 assert.equal(actual,"chapter2/boss/redraw-zephyr-executive.webp");
 assert.equal(CH2_ASSET_MANIFEST.boss.ch2_boss_zephyr_x.sprite,actual);
 assert.equal(stage[actual],actual);
 assert.ok(existsSync(new URL("../assets/"+actual,import.meta.url)));
 assert.ok(existsSync(new URL("../assets/chapter2/boss/fab-engineers.webp",import.meta.url)));
});
test("hazard floor vertices agree with hit detection for every strike",()=>{
 const {hero,boss}=match();
 for(const kind of Object.keys(FAB_ATTACKS)){
  const {zones}=buildFabAttack(kind,hero,boss,0);
  for(const z of zones){
   const outline=fabZoneOutline(z);
   assert.ok(outline.length>=6,kind);
   assert.ok(inFabZone(z,z),kind);
   for(const [i,[x,y]] of outline.entries()){
    const [x2,y2]=outline[(i+1)%outline.length];
    assert.ok(inFabZone({x,y},z),kind+" vertex");
    const ax=(x+x2)/2-z.x,ay=(y+y2)/2-z.y;
    assert.ok(inFabZone({x:z.x+.999*ax,y:z.y+.999*ay},z),kind+" just inside");
    assert.ok(!inFabZone({x:z.x+1.001*ax,y:z.y+1.001*ay},z),kind+" just outside");
   }
   assert.equal(inFabZone({x:z.x+z.rx,y:z.y+z.ry},z),false,kind+" corner");
  }
 }
});
test("wafer has three telegraphed strikes, and hit happens only once",()=>{
 const {g,hero,boss}=match();
 const attack=buildFabAttack("wafer",hero,boss,10);
 assert.equal(attack.zones.length,3);assert.ok(inFabZone(hero,attack.zones[1]));
 g.fabEncounter.attack=attack;g.tick=attack.hitAt-1;stepFabEncounter(g,damage,enter);assert.equal(hero.hp,460);
 g.tick++;stepFabEncounter(g,damage,enter);assert.equal(hero.hp,434);
 g.tick++;stepFabEncounter(g,damage,enter);assert.equal(hero.hp,434);
});
test("MO can be evaded and control is bounded by immunity",()=>{
 const {g,hero,boss}=match();let a=buildFabAttack("mo",hero,boss,10);
 g.fabEncounter.attack=a;hero.x=850;g.tick=a.hitAt;stepFabEncounter(g,damage,enter);
 assert.equal(hero.hp,460);assert.equal(hero.immobilizedUntil,0);
 hero.x=400;a=buildFabAttack("mo",hero,boss,200);g.fabEncounter.attack=a;g.tick=a.hitAt;
 stepFabEncounter(g,damage,enter);assert.equal(hero.hp,440);assert.equal(hero.immobilizedUntil,g.tick+72);
 a=buildFabAttack("mo",hero,boss,g.tick+1);g.fabEncounter.attack=a;g.tick=a.hitAt;stepFabEncounter(g,damage,enter);
 assert.ok(hero.immobilizedUntil<g.tick);
});
test("production meeting shows five seconds, has a lead executive and four engineers, and locks for only three seconds",()=>{
 const {g,hero,boss}=match();const a=buildFabAttack("meeting",hero,boss,10);
 g.fabEncounter.attack=a;g.tick=a.hitAt;stepFabEncounter(g,damage,enter);
 const {controlUntil,until,start}=g.fabEncounter.meeting;
 assert.equal(MEETING_LINES.length,5);
 assert.equal(MEETING_ENGINEERS.length,4);
 assert.equal(MEETING_LINES[fabMeetingSpeaker(239)].role,"天晶總裁");
 assert.equal(controlUntil-start,FAB_MEETING_LOCK_TICKS);
 assert.equal(FAB_MEETING_LOCK_TICKS,180);
 assert.equal(until-start,FAB_MEETING_SCENE_TICKS);
 assert.equal(FAB_MEETING_SCENE_TICKS,300);
 assert.equal(hero.immobilizedUntil,controlUntil);
 assert.equal(hero.hp,460);
 assert.equal(g.fabEncounter.attack,null);
 assert.ok(boss.fabBusy);
 g.tick=controlUntil;stepFabEncounter(g,damage,enter);
 assert.ok(boss.fabBusy&&g.fabEncounter.meeting);
 g.tick=until;stepFabEncounter(g,damage,enter);
 assert.equal(g.fabEncounter.meeting,null);
 assert.equal(boss.fabBusy,false);
 assert.equal(hero.hp,460);
});
test("actual GameLoop triggers fab meeting at phase three and movement resumes",()=>{
 const g=new GameLoop("xiang",{mode:"solo",chapter:2,stageIndex:5,debugBossPhase:3});
 g.skipBossIntro();const hero=g.players[0],boss=g.players[1];
 assert.equal(g.bossPhase,3);
 const a=buildFabAttack("meeting",hero,boss,g.tick-100);g.fabEncounter.attack=a;g.fabEncounter.phase=3;
 boss.fabBusy=true;g.step(idle);assert.ok(g.fabEncounter.meeting);
 const x=hero.x;for(let i=0;i<120;i++)g.step({...idle,x:1});assert.equal(hero.x,x);
 for(let i=0;i<70;i++)g.step({...idle,x:1});assert.ok(hero.x>x);assert.ok(g.fabEncounter.meeting);
 for(let i=0;i<122;i++)g.step(idle);assert.equal(g.fabEncounter.meeting,null);
});

test("separate stand skill: 2.2 seconds; guard, dodge and committed ultimate prevent control",()=>{
 for(const [mode,lock] of [["idle",true],["guard",false],["ultimate",false],["dodge",false]]){
  const {g,hero,boss}=match();boss.x=650;hero.face=1;hero.state=mode==="guard"?"GuardLoop":"Idle";
  if(mode==="ultimate"){hero.moveKey="awaken";hero.move={activeEnd:60};hero.age=10;hero.state="Skill3";}
  if(mode==="dodge")hero.invul=8;
  const a=buildFabAttack("stand",hero,boss,10);g.fabEncounter.attack=a;g.tick=a.hitAt;
  stepFabEncounter(g,damage,enter);assert.equal(hero.immobilizedUntil,lock?g.tick+132:0,mode);
 }
});
test("meeting never cancels committed ultimate or successful front guard",()=>{
 for(const mode of ["guard","ultimate"]){
  const {g,hero,boss}=match();boss.x=650;hero.face=1;
  if(mode==="guard")hero.state="GuardStart";else{hero.moveKey="awaken";hero.move={activeEnd:90};hero.age=10;hero.state="Skill3";}
  const a=buildFabAttack("meeting",hero,boss,10);g.fabEncounter.attack=a;g.tick=a.hitAt;
  stepFabEncounter(g,damage,enter);assert.equal(g.fabEncounter.meeting,null);assert.equal(hero.immobilizedUntil,0);
 }
});
