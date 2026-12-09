// Presentation reads encounter state; it never pauses the simulation or owns an enemy.
const arrivalTicks=36;
const phaseTicks=104;
const phaseColor={2:"#91eaff",3:"#ff9ab6"};

export class EncounterPresentation {
  follow(game) {
    const wave=game.soloWaveIndex??0;
    if (this.game!==game || this.stage!==game.map || this.wave!==wave) {
      this.game=game;
      this.stage=game.map;
      this.wave=wave;
      this.enteredAt=game.tick;
      this.transition=null;
    }
  }

  onEvents(game, events) {
    this.follow(game);
    for (const event of events) {
      if (event.kind==="boss-phase") {
        this.transition={phase:event.phase,title:event.nameZh,tick:game.tick};
      }
    }
  }

  arrival(ctx, game, enemy, x, y, reduced) {
    const age=game.tick-this.enteredAt;
    if (enemy.team===0 || enemy.hp<=0 || age>=arrivalTicks || enemy.state==="Defeat") return;
    const t=age/arrivalTicks;
    ctx.save();
    ctx.globalAlpha=(1-t)*.7;
    ctx.strokeStyle=enemy.color || "#b9f1ff";
    ctx.lineWidth=2;
    const growth=reduced?1:1+t*.4;
    ctx.beginPath();
    ctx.ellipse(x,y-1,30*growth,10*growth,0,0,2*Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  banner(ctx, game, reduced) {
    const entry=this.transition;
    if (!entry || game.result!==null) return;
    const age=game.tick-entry.tick;
    if (age<0 || age>=phaseTicks) return;
    ctx.save();
    ctx.globalAlpha=reduced?1:Math.min(1,(age+1)/12,(phaseTicks-age)/20);
    ctx.fillStyle="#10182cea";
    ctx.fillRect(344,130,272,31);
    ctx.fillStyle=phaseColor[entry.phase]??"#edfaff";
    ctx.fillRect(344,130,3,31);
    ctx.textAlign="center";
    ctx.textBaseline="middle";
    ctx.font="800 13px system-ui";
    ctx.fillText(`階段 ${entry.phase} · ${entry.title}`,480,145,256);
    ctx.restore();
  }
}
