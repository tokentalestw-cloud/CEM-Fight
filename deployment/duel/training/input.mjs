const keymap = {
  ArrowLeft:"left",KeyA:"left",ArrowRight:"right",KeyD:"right",
  ArrowUp:"up",KeyW:"up",ArrowDown:"down",KeyS:"down",ShiftLeft:"run",ShiftRight:"run",
  KeyJ:"attack",KeyH:"heavy",Space:"jump",KeyK:"guard",KeyL:"dash",KeyU:"skill1",KeyI:"skill2",KeyP:"awaken"
};
export class InputManager {
  constructor(stick,buttons) {
    this.axis={x:0,y:0};
    this.buttons=new Map();
    this.pressed=new Set();
    this.stick=stick;
    this.finger=null;
    const zone=stick.parentElement;
    const releaseStick=id=>{
      if(this.finger!==id) return;
      this.finger=null;
      this.axis={x:0,y:0};
      stick.style.removeProperty("--left");stick.style.removeProperty("--top");
      stick.style.setProperty("--x","0px");stick.style.setProperty("--y","0px");
    };
    const move=event=>{
      if(this.finger!==event.pointerId) return;
      const rect=stick.getBoundingClientRect();
      const radius=rect.width*.34;
      const x=(event.clientX-rect.left-rect.width/2)/radius,y=(event.clientY-rect.top-rect.height/2)/radius;
      const magnitude=Math.hypot(x,y),ratio=Math.min(1,Math.max(0,(magnitude-.12)/.88));
      this.axis={x:magnitude?x/magnitude*ratio:0,y:magnitude?y/magnitude*ratio:0};
      stick.style.setProperty("--x",this.axis.x*radius+"px");
      stick.style.setProperty("--y",this.axis.y*radius+"px");
    };
    zone.addEventListener("pointerdown",event=>{
      if(this.finger!==null) return;
      if(event.target!==stick&&!stick.contains(event.target)&&!this.floating)return;
      event.preventDefault();this.finger=event.pointerId;
      if(this.floating){
        const r=zone.getBoundingClientRect(),half=stick.offsetWidth/2;
        const clamp=(n,max)=>Math.max(0,Math.min(max-2*half,n-half));
        stick.style.setProperty("--left",clamp(event.clientX-r.left,r.width)+"px");
        stick.style.setProperty("--top",clamp(event.clientY-r.top,r.height)+"px");
      }
      zone.setPointerCapture(event.pointerId);move(event);
    });
    zone.addEventListener("pointermove",move);
    for(const event of ["pointerup","pointercancel","lostpointercapture"]) {
      zone.addEventListener(event,pointer=>releaseStick(pointer.pointerId));
    }
    for(const button of buttons) {
      const action=button.dataset.action;
      const stop=event=>{
        this.buttons.delete(event.pointerId);
        button.classList.remove("held");
      };
      button.addEventListener("pointerdown",event=>{
        event.preventDefault();button.setPointerCapture(event.pointerId);
        this.buttons.set(event.pointerId,action);this.pressed.add(action);button.classList.add("held");
      });
      button.addEventListener("pointermove",event=>{
        const r=button.getBoundingClientRect();
        if(event.clientX<r.left-12||event.clientX>r.right+12||event.clientY<r.top-12||event.clientY>r.bottom+12) stop(event);
      });
      for(const event of ["pointerup","pointercancel","lostpointercapture"]) button.addEventListener(event,stop);
    }
    addEventListener("keydown",event=>{
      const action=keymap[event.code];
      if(!action||event.target.closest("select, input, button")) return;
      event.preventDefault();
      if(!this.buttons.has(event.code)) this.pressed.add(action);
      this.buttons.set(event.code,action);
    });
    addEventListener("keyup",event=>this.buttons.delete(event.code));
    const clear=()=>{
      this.buttons.clear();this.pressed.clear(); releaseStick(this.finger);
      for(const button of buttons) button.classList.remove("held");
    };
    for(const event of ["blur","cem-portrait","pagehide"]) addEventListener(event,clear);
    document.addEventListener("visibilitychange",()=>{if(document.hidden)clear();});
  }

  read() {
    const held=Object.fromEntries([...this.buttons.values()].map(key=>[key,true]));
    const x=this.axis.x+(held.right?1:0)-(held.left?1:0);
    const y=this.axis.y+(held.down?1:0)-(held.up?1:0);
    held.run ||= Math.hypot(this.axis.x,this.axis.y)>.88;
    const pressed=this.pressed;
    this.pressed=new Set();
    return {x,y,held,pressed};
  }
}
