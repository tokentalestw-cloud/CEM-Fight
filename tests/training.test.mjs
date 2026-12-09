import test from "node:test";
import assert from "node:assert/strict";
import {GameLoop, FixedClock, bounds, hitbox, hurtbox, intersects, pushbox} from "../deployment/duel/training/engine.mjs";

const input = (x = 0, y = 0, held = {}, pressed = []) => ({x, y, held, pressed: new Set(pressed)});
const tick = (g, count, a = input(), b) => Array.from({length: count}, () => g.step(a, b)).flat();
const at = (id = "fu", distance = 93) => {
  const g = new GameLoop(id);
  g.players[1].x = g.players[0].x + distance;
  return g;
};

test("fixed clock produces 60 simulated ticks per second across display rates", () => {
  for (const fps of [30, 60, 120]) {
    const clock = new FixedClock();
    let frames = 0;
    for (let i = 0; i <= fps * 3; i++) clock.advance((i * 1000) / fps, () => frames++);
    assert.ok(Math.abs(frames - 180) <= 1, frames);
  }
});

test("eight directions, normalized diagonal, dash, airborne movement and landing", () => {
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const g = at();
    const p = g.players[0], start = {x: p.x, y: p.y};
    g.players[1].x = 850;
    tick(g, 12, input(x, y));
    assert.equal(Math.sign(p.x - start.x), x);
    assert.equal(Math.sign(p.y - start.y), y);
    assert.ok(Math.hypot(p.vx, p.vy / 0.68) <= 222.5);
  }
  const g = at();
  const p = g.players[0];
  g.players[1].x = 850;
  g.step(input(1, 0, {jump: true}));
  tick(g, 12, input(1));
  assert.ok(p.z > 40 && p.x > 337);
  tick(g, 58);
  assert.equal(p.z, 0);
  assert.equal(p.state, "Idle");
  g.step(input(1, 0, {dash: true}));
  assert.equal(p.state, "Dodge");
  assert.ok(p.invul > 0);
  tick(g, 22, input(1, 0, {run: true}));
  assert.equal(p.state, "RunLoop");
});

test("arena bounds and grounded pushboxes resolve sustained movement", () => {
  const g = at(), [a, b] = g.players;
  tick(g, 600, input(1, 0, {run: true}));
  assert.equal(Math.max(a.x, b.x), bounds.maxX);
  assert.ok(!intersects(pushbox(a), pushbox(b)));
  tick(g, 480, input(-1, -1, {run: true}));
  assert.equal(a.x, bounds.minX);
  assert.equal(a.y, bounds.minY);
});

test("attack cannot be interrupted by movement, does not re-hit on active frames", () => {
  const g = at(), [a, b] = g.players;
  const startHp = b.hp;
  g.step(input(0, 0, {attack: true}));
  tick(g, 4, input(-1));
  assert.equal(a.state, "Attack1");
  assert.equal(a.face, 1);
  const events = tick(g, 35, input());
  assert.equal(events.filter(x => x.kind === "hit").length, 1);
  assert.equal(b.hp, startHp - 12);
});

test("attack checks depth and elevation independently", () => {
  for (const [y, z] of [[72, 0], [0, 192]]) {
    const g = at(), [, b] = g.players;
    b.y += y;
    b.z = z;
    if (z) b.vz = 460;
    g.step(input(0, 0, {attack: true}));
    assert.equal(tick(g, 27).filter(e => e.kind === "hit").length, 0);
  }
});

test("tap buffering reaches three-hit chain; forward skill cancels and cools down", () => {
  const g = at("xiang", 88), [a, b] = g.players;
  let max = 0;
  for (let frame = 0; frame < 85; frame++) {
    b.x = a.x + 85;
    b.y = a.y;
    g.step(input(0, 0, {}, frame % 7 === 0 ? ["attack"] : []));
    max = Math.max(max, a.combo);
  }
  assert.ok(max >= 3, max);
  const k = at(), p = k.players[0];
  k.freeEnergy = false;
  k.step(input(0, 0, {}, ["attack"]));
  tick(k, 12);
  const events = tick(k, 7, input(0, 0, {}, ["skill1"]));
  assert.equal(p.moveKey, "skill1");
  assert.ok(p.cooldown.skill1 > 0 && p.energy < 80);
  assert.ok(events.some(e => e.kind === "swing"));
});

test("frontal guard reduces damage, heavy attacks can break guard", () => {
  const g = at(), [a, b] = g.players;
  const startHp = b.hp;
  b.guard = 35;
  g.step(input(0, 0, {}, ["heavy"]), input(0, 0, {guard: true}));
  const result = tick(g, 27, input(), input(0, 0, {guard: true}));
  assert.ok(result.some(e => e.kind === "block"));
  assert.ok(b.hp > startHp - 15);
  assert.equal(b.state, "GuardBreak");
  assert.ok(a.freeze >= 0);
});

test("launcher makes target airborne, heavy causes knockdown, recovery grants protection", () => {
  const k = at("xiang");
  k.step(input(0, 0, {}, ["skill2"]));
  tick(k, 24);
  assert.ok(k.players[1].z > 0);
  const g = at();
  g.step(input(0, 0, {}, ["heavy"]));
  const b = g.players[1];
  const states = new Set();
  for (let i = 0; i < 120; i++) {
    g.step();
    states.add(b.state);
  }
  assert.ok(states.has("HitHeavy") && states.has("Knockdown") && states.has("GetUp") && states.has("Idle"));
});

test("long hold releases heavy; rapid switching does not stall timers or escape boundaries", () => {
  const g = at();
  const a = g.players[0];
  tick(g, 31, input(0, 0, {attack: true}));
  g.step();
  assert.equal(a.state, "HeavyAttack");
  for (let i = 0; i < 1400; i++) {
    const list = ["attack", "dash", "jump", "skill1", "skill2", "awaken", "heavy"];
    g.step(input(i % 60 < 30 ? 1 : -1, i % 23 < 11 ? 1 : -1, {guard: i % 11 === 0}, [list[i % list.length]]));
    assert.ok(g.players.every(f => f.x >= bounds.minX && f.x <= bounds.maxX && f.y >= bounds.minY && f.y <= bounds.maxY && Number.isFinite(f.z)));
    const box = hitbox(a);
    if (box) assert.ok(box[0] < box[1]);
    assert.ok(hurtbox(a)[4] < hurtbox(a)[5]);
  }
  tick(g, 140);
  assert.ok(["Idle", "Victory", "Defeat"].includes(a.state));
});

test("mirrored attacks trade in the same tick and emit their intersection point", () => {
  const g = at(), [a, b] = g.players;
  a.x = 468; b.x = 387; a.face = -1; b.face = 1;
  g.step(input(-0.01, 0, {}, ["attack"]));
  tick(g, 2);
  g.step(input(), input(0.01, 0, {}, ["attack"]));
  const events = tick(g, 13, input(), input());
  assert.ok(a.hp < a.maxHp && b.hp < b.maxHp);
  const hit = events.filter(e => e.kind === "hit");
  assert.equal(hit.length, 2);
  assert.ok(hit.every(e => e.x > 365 && e.x < 490 && e.z >= 45));
});

test("AI fights independently; disabling infinite HP allows defeat and victory", () => {
  const g = at(), [a, b] = g.players;
  g.opponent = "cpu";
  g.freeHealth = false;
  a.hp = 4;
  tick(g, 200);
  assert.equal(a.state, "Defeat");
  assert.equal(b.state, "Victory");
  const h = at(), [p, q] = h.players;
  h.freeHealth = false;
  q.hp = 6;
  h.step(input(0, 0, {attack: true}));
  tick(h, 70);
  assert.equal(p.state, "Victory");
  assert.equal(q.state, "Defeat");
});

test("all three Xiang skills consume energy, honor depth, cool down and hit with their authored timing", () => {
  for (const key of ["skill1", "skill2", "awaken"]) {
    for (const hit of [true, false]) {
      const g = at("xiang", 85), [a, b] = g.players;
      g.freeEnergy = false;
      if (key==="awaken") b.x=a.x+230;
      if (!hit) { b.y = 450; a.y = 300; }
      g.step(input(0, 0, {}, [key]));
      const cost = 100 - a.energy;
      assert.ok(cost > 0);
      assert.ok(a.cooldown[key] > 0);
      const move = a.move;
      assert.equal(tick(g, move.start - 1).filter(e => e.kind === "hit").length, 0);
      const impacts = tick(g, 165).filter(e => e.kind === "hit");
      if (hit) assert.ok(key==="awaken"?impacts.length>=1&&impacts.length<=4:impacts.length===1,key);
      else assert.equal(impacts.length, 0, key);
    }
  }
});

test("five simulated minutes: CPU, input churn, movement and resources stay finite", () => {
  const g = at("xiang", 100);
  g.opponent = "cpu";
  const states = new Set();
  const keys = ["attack", "jump", "skill1", "dash", "skill2", "awaken", "heavy"];
  let hits = 0;
  for (let n = 0; n < 18000; n++) {
    const events = g.step(
      input(Math.sin(n / 47), Math.cos(n / 113), {guard: n % 99 < 9, run: n % 80 < 27},
        n % 17 === 0 ? [keys[((n / 17) | 0) % keys.length]] : [])
    );
    hits += events.filter(e => e.kind === "hit").length;
    for (const f of g.players) {
      states.add(f.state);
      assert.ok(f.x >= bounds.minX && f.x <= bounds.maxX && f.y >= bounds.minY && f.y <= bounds.maxY);
      assert.ok(Number.isFinite(f.z) && f.z >= 0 && f.hp >= 1 && f.hp <= f.maxHp);
    }
  }
  assert.equal(g.tick, 18000);
  assert.ok(hits > 4);
  assert.ok(states.size >= 14);
});
