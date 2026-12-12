import { test } from "node:test";
import assert from "node:assert/strict";
import { ride, damp } from "../src/field/dynamics";
import { newCar, wrap } from "../src/field/physics";
test("camera damping is time based, takes the short arc and settles after braking", () => {
  let a = 0;
  for (let n = 0; n < 60; n++) a = damp(a, 1, 4, 1 / 60);
  assert.ok(Math.abs(a - damp(0, 1, 4, 1)) < 1e-8);
  const c = newCar(),
    step = ride();
  c.yaw = Math.PI - 0.05;
  c.v = 13;
  step(c, true);
  c.yaw = -Math.PI + 0.05;
  c.elapsed = 0.05;
  c.v = 12;
  const f = step(c, true);
  assert.ok(Math.abs(wrap(f.yaw - c.yaw)) < 0.1 && f.weight < 0);
  for (let i = 0; i < 90; i++) {
    c.elapsed += 1 / 60;
    step(c, true);
  }
  assert.ok(Math.abs(step(c, true).weight) < 0.001);
  c.steer = 1;
  c.hits++;
  c.elapsed += 0.05;
  const reduced = step(c, false);
  assert.deepEqual([reduced.turn, reduced.weight, reduced.impact], [0, 0, 0]);
});
