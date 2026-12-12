import { test } from "node:test";
import assert from "node:assert/strict";
import { act, initial } from "../src/world";
import {
  startTrip,
  blocked,
  online,
  tick,
  use,
  range,
  recall,
  mark,
  poi,
  type Place,
} from "../src/traverse/sim";
import { wrap } from "../src/field/physics";
import { panels, rotate } from "../src/traverse/Instruments";

test("North basin: drive, disembark, enter on foot, collect every item and deliver in the storm", () => {
  const s = startTrip();
  function step(keys: string[]) {
    for (let i = 0; i < 12; i++) tick(s, new Set(keys), 1 / 120);
  }
  function go(x: number, z: number, tolerance = 1.9) {
    if (!s.foot) {
      s.pin = [x, z];
      recall(s);
    }
    const p = s.foot ? s : s.car;
    for (let i = 0; i < 600; i++) {
      const k = [];
      const d = range(s, [x, z]),
        a = wrap(Math.atan2(x - p.x, z - p.z) - p.yaw);
      if (d <= tolerance && Math.abs(s.car.v) < 0.1) return;
      if (s.foot) {
        if (Math.abs(a) > 0.11) k.push(a > 0 ? "turnR" : "turnL");
        if (Math.abs(a) < 0.55) k.push("up");
      } else {
        if (Math.abs(a) > 0.08) k.push(a > 0 ? "right" : "left");
        if (d < tolerance + 0.025 * s.car.v ** 2) k.push("jump");
        else if (s.car.v < Math.min(14, Math.abs(a) > 0.45 ? 4 : 4 + d * 0.45))
          k.push("up");
      }
      step(k);
    }
    assert.fail(JSON.stringify({ x, z, p, foot: s.foot }));
  }
  function collect(id: Place) {
    const [x, z] = poi[id];
    go(x, z, 2.65);
    assert.equal(use(s), id);
    mark(s, id);
  }
  function visit(id: Place) {
    use(s);
    assert.equal(s.foot, true);
    collect(id);
    recall(s);
    assert.equal(s.foot, false);
  }
  go(48, 117);
  visit("east");
  go(67, 117);
  go(68, 199);
  visit("ice");
  go(43, 149);
  go(-55, 148);
  visit("west");
  go(-85, 105);
  visit("air");
  go(-72, 147);
  go(-64, 263);
  visit("relay");
  go(0, 284);
  s.pin = null;
  recall(s);
  use(s);
  go(0, 291, 1);
  go(0, 298, 1);
  collect("log");
  go(7, 298, 1);
  go(-8, 298, 1);
  collect("power");
  go(0, 305, 1);
  go(0, 311, 1);
  collect("core");
  recall(s);
  assert.equal(s.foot, true);
  go(0, 304, 1);
  go(0, 291, 1);
  recall(s);
  recall(s);
  go(0, 242);
  go(14, 204);
  go(14, 72);
  go(0, 0);
  assert.ok(s.filter > 0);
  assert.equal(s.found.length, 8);
  use(s);
  assert.ok(s.done);
});
test("Recovery, collision, station locks and running out of filter", () => {
  const s = startTrip();
  tick(s, new Set(["up"]), 0.2);
  use(s);
  assert.ok(!s.foot);
  assert.equal(blocked(s, 0, 308), true);
  assert.equal(blocked(s, 0, 294, true), true);
  assert.equal(blocked(s, 0, 294), false);
  Object.assign(s, { foot: true, x: -9, z: 298 });
  assert.equal(use(s), undefined);
  mark(s, "power");
  assert.equal(blocked(s, 0, 308), false);
  s.x = 0;
  s.z = 319;
  assert.equal(use(s), undefined);
  mark(s, "core");
  s.filter = 0.001;
  tick(s, new Set(), 0.01);
  assert.equal(s.filter, 0);
});
test("Solar gears, single valid load and safe campaign import", () => {
  const a = rotate(rotate(rotate(rotate(panels, 0, 1), 0, 1), 1, -1), 2, 1);
  assert.deepEqual(a, [45, 45, 45]);
  assert.deepEqual(
    Array.from({ length: 32 }, (_, i) => i).filter(online),
    [13],
  );
  assert.throws(() => act(initial(), "egret:111"));
  const s = act(initial(), "suit");
  const r = act(s, "egret:111");
  assert.equal(r.time, s.time + 30);
  assert.equal(r.tanks, s.tanks + 1);
  assert.equal(r.bottles, s.bottles + 1);
  assert.ok(r.history.includes("egretEcho"));
  const repeat = act(r, "egret:111");
  assert.equal(r.tanks, repeat.tanks);
  assert.equal(r.bottles, repeat.bottles);
});
