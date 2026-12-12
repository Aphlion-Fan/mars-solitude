import { test } from "node:test";
import assert from "node:assert/strict";
import {
  newCar,
  newRunner,
  stations,
  driveTick,
  runnerTick,
  dist,
  count,
  wrap,
  ledges,
  recover,
} from "../src/field/physics";
import { initial, act, known, has } from "../src/world";
const dt = 1 / 120;
const play = (...ids: string[]) => ids.reduce(act, initial());
test("driving: navigate around the rocks, synchronise and park with keyboard inputs", () => {
  const car = newCar();
  const route = [stations[0], stations[1], [34, 196], [34, 220], stations[4]];
  let at = 0;
  for (let i = 0; i < 120 * 70 && !car.done; i++) {
    const p = route[at];
    const keys = new Set<string>();
    const distance = dist(car.x, car.z, p);
    const angle = wrap(Math.atan2(p[0] - car.x, p[1] - car.z) - car.yaw);
    if (Math.abs(angle) > 0.06) keys.add(angle > 0 ? "right" : "left");
    if (at === 4 && distance < 10) keys.add("jump");
    else if (car.v < 11) keys.add("up");
    driveTick(car, keys, dt);
    if (distance < 4 && at < 4) at++;
  }
  assert.equal(car.done, true, JSON.stringify(car));
  assert.ok(count(car.found) >= 2);
  assert.equal(car.hits, 0);
});
test("driving: rock collision and recovery preserve discoveries", () => {
  const car = newCar();
  for (let i = 0; i < 120 * 9; i++) driveTick(car, new Set(["up"]), dt);
  assert.ok(car.hits > 0);
  assert.ok(car.z < 96);
  recover(car);
  assert.equal(car.z, 48);
  assert.equal(car.found, 1);
  assert.equal(car.v, 0);
});
test("ridge: clear every gap and collect all samples with movement and jump inputs", () => {
  const r = newRunner();
  let boost = false;
  for (let i = 0; i < 120 * 45 && !r.done; i++) {
    if (r.ground >= 0 && r.ground < 12 && ledges[r.ground][1] - r.x < 1.35) {
      r.queued = 0.11;
      boost = [3, 6, 9].includes(r.ground);
    }
    if (boost && r.ground < 0 && r.boost && r.vy < 0.4) r.queued = 0.11;
    runnerTick(r, new Set(["right"]), dt);
  }
  assert.ok(r.done, JSON.stringify(r));
  assert.equal(r.checkpoint, 9);
  assert.equal(r.falls, 0);
  assert.equal(count(r.found), 4);
});
test("field missions use real destinations and each full survey reward only once", () => {
  assert.throws(() => play("field:rally:4"));
  const start = play("suit", "@rover");
  assert.throws(() => act(start, "field:rally:1"));
  assert.throws(() => act(start, "field:ridge:4"));
  const depot = act(start, "field:rally:4");
  assert.equal(depot.site, "depot");
  assert.equal(depot.tanks, 1);
  assert.equal(depot.oxygen, start.oxygen - 4);
  assert.equal(depot.time, start.time + 20);
  assert.ok(known(depot, "depot"));
  assert.equal(act(depot, "field:rally:4").tanks, 1);
  const solar = play("suit", "@solar");
  const ridge = act({ ...solar, time: 1022 }, "field:ridge:4");
  assert.equal(ridge.time, 1042);
  assert.equal(ridge.energy, 28);
  assert.ok(known(ridge, "comms"));
  assert.equal(ridge.site, "comms");
  const failed = act({ ...solar, oxygen: 2 }, "field:ridge:4");
  assert.equal(failed.end, "C");
  assert.ok(!has(failed, "ridgePower"));
});
test("falling after the first checkpoint returns to the flag and keeps samples", () => {
  const r = newRunner();
  for (let i = 0; i < 120 * 15 && !r.falls; i++) {
    if (r.ground >= 0 && r.ground < 3 && ledges[r.ground][1] - r.x < 1.35)
      r.queued = 0.11;
    runnerTick(r, new Set(["right"]), dt);
  }
  assert.equal(r.falls, 1);
  assert.equal(r.checkpoint, 3);
  assert.equal(r.x, 29);
  assert.equal(r.found, 1);
});
