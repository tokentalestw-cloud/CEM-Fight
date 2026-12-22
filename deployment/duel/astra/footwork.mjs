// Model space, +Z forward. Bind lengths and pivot offsets are from cast.py.
// Never feed visual joint offsets back into the simulation or hit boxes.
import {combat} from '../training/tuning.mjs';
const {sin,cos,PI,atan2,sqrt,min,max}=Math;
const thigh=.451, shin=.48, reach=thigh+shin-.002;
const smooth=n=>{const q=max(0,min(1,n));return q*q*(3-2*q)};

export class Footwork {
  constructor(){
    this.legs=[{side:-1},{side:1}];
  }
  sample(f,m){
    const {state,walkPhase=0}=f;
    const age=m.age??f.age??0;
    const {run,wind,strike,slash,crouch,scale=1}=m;
    const walk=state==='Walk', heavy=f.id==='sheng';
    const pace=walk?.54:heavy?.79:1;
    const weight=!run?0:state==='RunStart'?smooth((age+1)/combat.runStartTicks)
      :state==='RunStop'?1-smooth((age+1)/combat.runStopTicks):1;
    // Each unit of walkPhase represents 24 simulation pixels, or 0.5 scene units.
    const cycle=(m.gait??walkPhase)/4, angle=cycle*2*PI;
    const duty=walk?.5:.365;
    const stride=2/scale;
    const swing=cos(angle-duty*PI);
    const pulse=cos(2*(angle-duty*PI));
    this.step=weight*pace*.78*sin(angle-duty*PI);
    this.lean=weight*(.046+.14*pace)+(state==='RunStart'?.07:state==='RunStop'?-.06:0);
    this.sway=weight*swing*(walk?.042:.026);
    this.yaw=.17*this.step+.24*slash;
    this.drive=-(heavy?.065:.079)*wind+(f.id==='xiang'?.155:.121)*strike;
    this.coat=weight*pace*(.35+.085*sin(angle*2-1.2));
    // A delayed impulse sampled from move age also pauses on hit-stop.
    if(f.move){
      const dt=age-f.move.start;
      this.coat+=.4*smooth((dt+1)/5)*(1-smooth((dt-4)/10));
    }
    let height=1.032-.68*crouch-.088*wind-.119*strike
      -weight*(.044+.022*pace*pulse);
    const c=cos(this.yaw),s=sin(this.yaw);
    for(const leg of this.legs){
      const side=leg.side;
      const phase=(cycle+(side<0?.5:0))%1;
      const u=max(0,(phase-duty)/(1-duty));
      // Hermite return: match ground speed on toe-off and on heel strike.
      const travel=stride*(duty*.5-phase+smooth(u));
      const lift=sin(PI*u)**2*weight;
      leg.lift=lift*(.065+.216*pace)*(.97+.29*cos(PI*u));
      leg.toe=lift*(.14+.63*pace)*cos(PI*u);
      const x=side*(.289-.155*weight)-this.sway;
      // Keep the rear foot braced as the leading foot steps into a slash.
      const stance=side<0?.172+.246*strike:-.172;
      const z=stance*(1-weight)+travel*weight-this.drive;
      leg.dx=x*c-z*s-side*.125;
      leg.dz=x*s+z*c;
      // Respect both legs' reach. Lower the hip rather than stretching a shin.
      height=min(height,.15+leg.lift+sqrt(max(0,reach**2-leg.dx**2-leg.dz**2)));
    }
    this.height=height;
    for(const leg of this.legs){
      const drop=height-.15-leg.lift;
      const d2=leg.dx**2+leg.dz**2+drop**2;
      const k=max(-1,min(1,(d2-thigh**2-shin**2)/(2*thigh*shin)));
      leg.knee=Math.acos(k);
      const y=thigh+shin*k;
      leg.roll=Math.asin(max(-1,min(1,leg.dx/y)));
      leg.pitch=-atan2(leg.dz,drop)-atan2(shin*sin(leg.knee),y*cos(leg.roll));
      leg.turn=leg.side*(.163-.118*weight);
    }
    return this;
  }
}
