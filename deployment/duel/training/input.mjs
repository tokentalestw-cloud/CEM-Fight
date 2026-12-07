// Combat Engine 3.0 — Zero-Allocation Multi-Touch & Keyboard Input Controller
// Supports simultaneous left-hand virtual joystick + right-hand multi-finger actions,
// pointercancel/blur/visibility recovery, and iOS long-press suppression.

const keymap = {
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
  ShiftLeft: "run", ShiftRight: "run",
  KeyJ: "attack", KeyH: "heavy",
  Space: "jump", KeyK: "guard",
  KeyL: "dash", KeyU: "skill1",
  KeyI: "skill2", KeyP: "awaken"
};

const heldKeys = ["left", "right", "up", "down", "run", "attack", "heavy", "jump", "guard", "dash", "skill1", "skill2", "awaken"];

export class InputManager {
  constructor(stick, buttons) {
    this.axis = {x: 0, y: 0};
    this.buttons = new Map();
    this._pressedWrite = new Set();
    this._pressedRead = new Set();
    this._heldOut = {};
    this._cmdOut = {x: 0, y: 0, held: this._heldOut, pressed: this._pressedRead};
    this.stick = stick;
    this.finger = null;
    this.floating = false;

    const zone = stick.parentElement;
    const touchRoot = zone.parentElement;
    if (touchRoot) {
      for (const evName of ["contextmenu", "selectstart", "dragstart"]) {
        touchRoot.addEventListener(evName, e => e.preventDefault());
      }
    }

    const nativeTouch = navigator.maxTouchPoints > 0 && "TouchEvent" in window;
    let kind=null, stickBounds=null;
    const releaseStick = () => {
      this.finger=null;kind=null;stickBounds=null;
      this.axis.x=0;this.axis.y=0;
      stick.style.removeProperty("--left");stick.style.removeProperty("--top");
      stick.style.setProperty("--x","0px");stick.style.setProperty("--y","0px");
    };
    const move = point => {
      if(!stickBounds)return;
      const {cx,cy,radius}=stickBounds;
      const x=(point.clientX-cx)/radius,y=(point.clientY-cy)/radius;
      const magnitude=Math.hypot(x,y), ratio=Math.min(1,Math.max(0,(magnitude-.12)/.88));
      this.axis.x=magnitude?x/magnitude*ratio:0;
      this.axis.y=magnitude?y/magnitude*ratio:0;
      stick.style.setProperty("--x",this.axis.x*radius+"px");
      stick.style.setProperty("--y",this.axis.y*radius+"px");
    };
    const start = (point,id,source) => {
      this.finger=id;kind=source;
      if(this.floating){
        const r=zone.getBoundingClientRect(), half=stick.offsetWidth*.5;
        stick.style.setProperty("--left",Math.max(0,Math.min(r.width-2*half,point.clientX-r.left-half))+"px");
        stick.style.setProperty("--top",Math.max(0,Math.min(r.height-2*half,point.clientY-r.top-half))+"px");
      }
      const r=stick.getBoundingClientRect();
      stickBounds={cx:r.left+r.width*.5,cy:r.top+r.height*.5,radius:Math.max(20,r.width*.34)};
      move(point);
    };
    const fromStick = target => this.floating || target===stick || stick.contains(target);
    zone.addEventListener("pointerdown", event => {
      if((nativeTouch&&event.pointerType==="touch") || this.finger!==null || !fromStick(event.target))return;
      event.preventDefault();
      start(event,event.pointerId,"pointer");
      try {zone.setPointerCapture(event.pointerId);} catch {}
    });
    addEventListener("pointermove",event=>{
      if(kind!=="pointer"||this.finger!==event.pointerId)return;
      if(event.pointerType==="mouse"&&event.buttons===0){releaseStick();return;}
      move(event);
    },true);
    const pointerEnd=event=>{
      if(kind==="pointer"&&this.finger===event.pointerId)releaseStick();
    };
    for(const type of ["pointerup","pointercancel","lostpointercapture"])addEventListener(type,pointerEnd,true);
    if(nativeTouch){
      const currentTouch = touches => {
        for(let i=0;i<touches.length;i++)if(touches[i].identifier===this.finger)return touches[i];
        return null;
      };
      const syncTouch = event => {
        if(kind==="touch"&&!currentTouch(event.touches))releaseStick();
      };
      // Safari may stop routing pointer events after capture changes. The native
      // touch list remains authoritative, including releases outside the arena.
      for(const type of ["touchstart","touchend","touchcancel"])addEventListener(type,syncTouch,{capture:true,passive:true});
      zone.addEventListener("touchstart",event=>{
        if(!fromStick(event.target))return;
        if(!event.changedTouches.length)return;
        // A fresh touchstart can reuse the stale identifier after an OS gesture.
        if(kind==="touch"&&currentTouch(event.touches)&&!currentTouch(event.changedTouches))return;
        event.preventDefault();
        const point=event.changedTouches[0];
        start(point,point.identifier,"touch");
      },{passive:false});
      addEventListener("touchmove",event=>{
        if(kind!=="touch")return;
        const point=currentTouch(event.touches);
        if(!point){releaseStick();return;}
        if(event.cancelable)event.preventDefault();
        move(point);
      },{capture:true,passive:false});
    }

    const clearPointers = [];
    for (const button of buttons) {
      const activePointers = new Set();
      clearPointers.push(() => activePointers.clear());
      const stop = event => {
        if (!activePointers.delete(event.pointerId)) return;
        this.buttons.delete(event.pointerId);
        if (!activePointers.size) button.classList.remove("held");
      };
      button.addEventListener("pointerdown", event => {
        event.preventDefault();
        try { button.setPointerCapture(event.pointerId); } catch {}
        const action = button.dataset.inputAction || button.dataset.action;
        activePointers.add(event.pointerId);
        this.buttons.set(event.pointerId, action);
        this._pressedWrite.add(action);
        button.classList.add("held");
      });
      button.addEventListener("pointermove", event => {
        if (!this.buttons.has(event.pointerId)) return;
        const r = button.getBoundingClientRect();
        if (
          event.clientX < r.left - 16 || event.clientX > r.right + 16 ||
          event.clientY < r.top - 16 || event.clientY > r.bottom + 16
        ) {
          stop(event);
        }
      });
      for (const type of ["pointerup","pointercancel","lostpointercapture"])addEventListener(type,stop,true);
    }

    addEventListener("keydown", event => {
      if (event.code === "F3") {
        const dbg = document.getElementById("debug");
        if (dbg) {
          event.preventDefault();
          dbg.checked = !dbg.checked;
          dbg.dispatchEvent(new Event("change"));
        }
        return;
      }
      const action = keymap[event.code];
      if (!action || event.target?.closest?.("select, input, button")) return;
      event.preventDefault();
      if (!this.buttons.has(event.code)) this._pressedWrite.add(action);
      this.buttons.set(event.code, action);
    });

    addEventListener("keyup", event => this.buttons.delete(event.code));

    this.clear = () => {
      this.buttons.clear();
      for (const reset of clearPointers) reset();
      this._pressedWrite.clear();
      this._pressedRead.clear();
      releaseStick();
      for (const button of buttons) button.classList.remove("held");
    };

    for (const evName of ["blur", "cem-portrait", "pagehide", "orientationchange", "cem-control-layout"]) {
      addEventListener(evName, this.clear);
    }
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.clear();
    });
  }

  read() {
    const held = this._heldOut;
    for (let i = 0; i < heldKeys.length; i++) held[heldKeys[i]] = false;
    for (const act of this.buttons.values()) held[act] = true;

    const x = this.axis.x + (held.right ? 1 : 0) - (held.left ? 1 : 0);
    const y = this.axis.y + (held.down ? 1 : 0) - (held.up ? 1 : 0);
    if (Math.hypot(this.axis.x, this.axis.y) > 0.86) held.run = true;

    const swap = this._pressedWrite;
    this._pressedWrite = this._pressedRead;
    this._pressedWrite.clear();
    this._pressedRead = swap;

    this._cmdOut.x = x;
    this._cmdOut.y = y;
    this._cmdOut.pressed = swap;
    return this._cmdOut;
  }
}
