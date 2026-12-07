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

    const releaseStick = id => {
      if (this.finger !== id) return;
      this.finger = null;
      this.axis.x = 0;
      this.axis.y = 0;
      stick.style.removeProperty("--left");
      stick.style.removeProperty("--top");
      stick.style.setProperty("--x", "0px");
      stick.style.setProperty("--y", "0px");
    };

    const move = event => {
      if (this.finger !== event.pointerId) return;
      const rect = stick.getBoundingClientRect();
      const radius = Math.max(20, rect.width * 0.34);
      const x = (event.clientX - rect.left - rect.width * 0.5) / radius;
      const y = (event.clientY - rect.top - rect.height * 0.5) / radius;
      const magnitude = Math.hypot(x, y);
      const ratio = Math.min(1, Math.max(0, (magnitude - 0.12) / 0.88));
      this.axis.x = magnitude ? (x / magnitude) * ratio : 0;
      this.axis.y = magnitude ? (y / magnitude) * ratio : 0;
      stick.style.setProperty("--x", this.axis.x * radius + "px");
      stick.style.setProperty("--y", this.axis.y * radius + "px");
    };

    zone.addEventListener("pointerdown", event => {
      if (this.finger !== null) return;
      if (event.target !== stick && !stick.contains(event.target) && !this.floating) return;
      event.preventDefault();
      this.finger = event.pointerId;
      if (this.floating) {
        const r = zone.getBoundingClientRect();
        const half = stick.offsetWidth * 0.5;
        const clamp = (n, max) => Math.max(0, Math.min(max - 2 * half, n - half));
        stick.style.setProperty("--left", clamp(event.clientX - r.left, r.width) + "px");
        stick.style.setProperty("--top", clamp(event.clientY - r.top, r.height) + "px");
      }
      try { zone.setPointerCapture(event.pointerId); } catch {}
      move(event);
    });

    zone.addEventListener("pointermove", move);
    for (const evName of ["pointerup", "pointercancel", "lostpointercapture"]) {
      zone.addEventListener(evName, pointer => releaseStick(pointer.pointerId));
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
      for (const evName of ["pointerup", "pointercancel", "lostpointercapture"]) {
        button.addEventListener(evName, stop);
      }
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
      releaseStick(this.finger);
      for (const button of buttons) button.classList.remove("held");
    };

    for (const evName of ["blur", "cem-portrait", "pagehide"]) {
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
