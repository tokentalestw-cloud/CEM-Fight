// Combat Engine 3.0 — Zero-GC Object Pool & Reusable Scratch Buffers

export class ObjectPool {
  constructor(factory, reset, initialSize = 32, maxSize = 256) {
    this.factory = factory;
    this.reset = reset;
    this.maxSize = maxSize;
    this.free = [];
    this.active = [];
    for (let i = 0; i < initialSize; i++) {
      this.free.push(factory());
    }
  }

  acquire() {
    let item;
    if (this.free.length > 0) {
      item = this.free.pop();
    } else if (this.active.length < this.maxSize) {
      item = this.factory();
    } else {
      // Recycle oldest active instance when pool cap is reached (prevents overdraw & GC spikes)
      item = this.active.shift();
    }
    this.reset(item);
    this.active.push(item);
    return item;
  }

  releaseAt(index) {
    const last = this.active.length - 1;
    const item = this.active[index];
    if (index !== last) {
      this.active[index] = this.active[last];
    }
    this.active.pop();
    if (this.free.length < this.maxSize) {
      this.free.push(item);
    }
  }

  stepAll(dt, updater) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      if (!updater(this.active[i], dt)) {
        this.releaseAt(i);
      }
    }
  }

  clear() {
    while (this.active.length > 0) {
      const item = this.active.pop();
      if (this.free.length < this.maxSize) this.free.push(item);
    }
  }

  get count() {
    return this.active.length;
  }
}

export function createVfxPools() {
  return {
    particles: new ObjectPool(
      () => ({
        x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
        size: 3, endSize: 0.5, alpha: 1, gravity: 420, drag: 0.96,
        age: 0, life: 0.35, color: "#58d4ff", core: "#ffffff",
        shape: "spark", angle: 0, spin: 0, additive: true
      }),
      (p) => {
        p.age = 0; p.alpha = 1; p.gravity = 420; p.drag = 0.96;
        p.spin = 0; p.angle = 0; p.additive = true; p.shape = "spark";
      },
      96, 180
    ),
    ribbons: new ObjectPool(
      () => ({
        x: 0, y: 0, z: 46, face: 1, radius: 64, width: 22,
        startAngle: -1.1, sweep: 2.1, tilt: 0.25,
        age: 0, life: 0.22, color: "#44ccff", core: "#eefcff",
        style: "blade", seed: 0
      }),
      (r) => { r.age = 0; r.tilt = 0.25; r.style = "blade"; },
      24, 48
    ),
    afterimages: new ObjectPool(
      () => ({
        id: "xiang", frame: "idle_0", x: 0, y: 0, z: 0, face: 1,
        worldH: 166, pivotX: 0.5, pivotY: 0.99,
        age: 0, life: 0.20, tint: [0.28, 0.78, 1.0], alpha: 0.42
      }),
      (a) => { a.age = 0; a.alpha = 0.42; },
      24, 48
    ),
    shockwaves: new ObjectPool(
      () => ({
        x: 0, y: 0, z: 0, r0: 12, r1: 92, width: 5,
        age: 0, life: 0.26, color: "#7ce0ff", ground: true, kind: "ring"
      }),
      (s) => { s.age = 0; s.ground = true; s.kind = "ring"; },
      20, 40
    ),
    decals: new ObjectPool(
      () => ({
        x: 0, y: 0, face: 1, radius: 48,
        age: 0, life: 0.85, color: "#3aa8ff", kind: "scorch"
      }),
      (d) => { d.age = 0; d.kind = "scorch"; },
      16, 32
    ),
    numbers: new ObjectPool(
      () => ({
        x: 0, y: 0, z: 80, vx: 0, vz: 95,
        text: "0", color: "#fff5d6", scale: 1,
        age: 0, life: 0.58, crit: false
      }),
      (n) => { n.age = 0; n.scale = 1; n.crit = false; },
      24, 48
    ),
  };
}
