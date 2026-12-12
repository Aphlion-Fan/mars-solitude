import test from "node:test";
import assert from "node:assert/strict";
import {
  act,
  initial,
  advanceTime,
  check,
  has,
  route,
  supply,
  clock,
} from "../src/world";
const play = (...ids: string[]) => ids.reduce(act, initial());
test("T01 / T02 opening and route checks", () => {
  const s = initial();
  assert.deepEqual(
    [s.site, clock(s.time), s.oxygen, s.energy, s.water],
    ["hab", "SOL 017  14:32", 78, 24, 12.6],
  );
  assert.throws(() => act(s, "@solar"));
  assert.ok(route(play("suit"), "comms").reason);
  const t = play(
    "suit",
    "@rover",
    "drive",
    "@depot",
    "cargo",
    "tape",
    "spare",
    "@rover",
    "@hab",
    "log",
    "@comms",
  );
  assert.equal(t.time, 1042);
  assert.equal(t.oxygen, 44);
  assert.equal(t.tanks, 1);
  assert.throws(() => act(t, "part"));
  assert.equal(route(t, "solar").minutes, 40);
});
test("T03 / T05 two distinct transcripts and endings", () => {
  for (const main of [true, false]) {
    const s = play(
      "diag",
      "eco",
      "log",
      "suit",
      ...(main ? ["@rover", "part", "@hab"] : []),
      "@solar",
      "inspect",
      main ? "full" : "bridge",
    );
    assert.equal(supply(s), main ? 4 : 3);
    assert.throws(() => act(s, main ? "bridge" : "full"));
    const t = ["@comms", "align", "tune", main ? "send" : "voice"].reduce(
      act,
      s,
    );
    assert.equal(t.end, main ? "A" : "B");
    assert.match(t.letter, main ? /四组/ : /三组/);
    assert.throws(() => act(t, "voice"));
  }
});
test("T04 deterministic ticks, zero power and recovery", () => {
  const s = initial();
  assert.deepEqual(advanceTime(advanceTime(s, 6), 4), advanceTime(s, 10));
  assert.equal(advanceTime(s, 10).oxygen, 79);
  assert.equal(advanceTime(s, 10, true).oxygen, 76);
  assert.equal(advanceTime(s, 60).water, 12.4);
  assert.equal(advanceTime(s, 120).generator, false);
  const t = play("suit", "@solar", "inspect", "bridge");
  assert.equal(supply({ ...t, time: 1030 }), 1);
  assert.equal(supply({ ...t, time: 1080 }), 0);
  assert.equal(
    advanceTime({ ...t, energy: 0, generator: false }, 10).energy,
    2,
  );
  assert.equal(clock(1480), "SOL 018  00:00");
  assert.equal(s.time, 872);
});
test("T05 nonrepeatable items and resource failure", () => {
  const t = play("pack", "suit", "@solar");
  assert.ok(check(t, "pack"));
  assert.throws(() => act(play("pack"), "pack"));
  assert.equal(advanceTime(t, 600).end, "C");
  assert.ok(has(advanceTime({ ...t, water: 1 / 300 }, 1), "C"));
});
