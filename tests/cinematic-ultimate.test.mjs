import test from "node:test";
import assert from "node:assert/strict";
import {GameLoop} from "../deployment/duel/training/engine.mjs";
import {EffectManager} from "../deployment/duel/training/vfx.mjs";
import {cinematics,cinematicTravel} from "../deployment/duel/training/cinematic.mjs";
import {impactImpulse} from "../deployment/duel/training/impact.mjs";
import {overlapsControls} from "../deployment/duel/training/control-visibility.mjs";

for (const [id,theme] of Object.entries(cinematics)) {
  test(id+" ultimate spends energy, emits its own scene and deals damage",()=>{
    const game=new GameLoop(id);
    const [hero,target]=game.players;
    target.x=hero.x+145;
    game.freeEnergy=false;
    const effect=new EffectManager(), initial=hero.energy;
    let hit=false, played=false;
    for(let i=0;i<90;i++){
      const events=game.step({x:0,y:0,held:{},pressed:new Set(i===0?["awaken"]:[])});
      effect.add(events,game.players);
      if(effect.cinematic?.id===id || effect.rosterEffects.effects.active.some(fx=>fx.phase==="release"))played=true;
      if(events.some(e=>e.kind==="hit"&&e.move==="awaken"))hit=true;
      effect.step(1/60);
    }
    assert.ok(theme.title&&played&&hit,id);
    assert.ok(hero.cooldown.awaken>0&&hero.energy<initial);
  });
}

test("impact direction follows the victim and preserves intentional pulls",()=>{
  const source={x:100,y:100,face:1},target={x:80,y:124};
  const grounded=impactImpulse(source,target,210,1,1.12);
  assert.ok(grounded.vx<0&&grounded.vy>0);
  assert.ok(impactImpulse(source,{x:160,y:100},-210,1,1).vx<0);
  assert.ok(Math.abs(impactImpulse(source,target,210,2,1.12).vx)<Math.abs(grounded.vx));
});

test("touch buttons only dim near character overlap and hysteresis prevents flicker",()=>{
  const bounds={left:.72,right:.99,top:.68,bottom:.98};
  assert.equal(overlapsControls(.8,.9,.05,.2,bounds),true);
  assert.equal(overlapsControls(.44,.9,.05,.2,bounds),false);
  assert.equal(overlapsControls(.7,.9,.01,.2,bounds,.035),true);
});

test("every cinematic moves from its caster towards the chosen facing",()=>{
  const matrix={a:1,d:1,e:0,f:0};
  for (const id of Object.keys(cinematics)) for(const face of [-1,1]){
    const scene={id,x:face>0?200:800,y:300,z:40,face,age:0,life:1.14};
    const start=cinematicTravel(scene,1000,460,matrix);
    const finish=cinematicTravel({...scene,age:.8},1000,460,matrix);
    assert.ok((finish.x-start.x)*face>350,id);
    assert.equal(finish.y,start.y);
  }
});
