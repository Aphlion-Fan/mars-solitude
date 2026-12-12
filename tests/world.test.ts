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
const mainGrid = [
  "turn/3",
  "turn/3",
  "turn/0",
  "turn/1",
  "turn/2",
  "turn/2",
  "turn/2",
  "turn/5",
  "turn/5",
];
const bypassGrid = [
  "turn/3",
  "turn/6",
  "turn/7",
  "turn/8",
  "turn/8",
  "turn/5",
  "turn/5",
  "turn/5",
];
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
      ...(main ? mainGrid : bypassGrid),
      main ? "full" : "bridge",
    );
    assert.equal(supply(s), main ? 4 : 3);
    assert.throws(() => act(s, main ? "bridge" : "full"));
    const t = [
      "@comms",
      "align",
      "channel/8",
      main ? "phase/2" : "phase/6",
      "tune",
      main ? "send" : "voice",
    ].reduce(act, s);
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
  const t = play("suit", "@solar", "inspect", ...bypassGrid, "bridge");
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
test("模拟接线与调频只在校验成功后允许入网，错误无损", () => {
  const s = play("suit", "@solar", "inspect");
  assert.throws(() => act(s, "bridge"));
  assert.throws(() => act(s, "turn/4"));
  assert.throws(() => act(s, "turn/9"));
  const t = bypassGrid.reduce(act, s);
  assert.equal(s.time, t.time);
  assert.equal(s.energy, t.energy);
  assert.throws(() => act(act(t, "reset/0"), "bridge"));
  const comms = ["bridge", "@comms", "align", "channel/8"].reduce(act, t);
  assert.throws(() => act(comms, "tune"));
  assert.throws(() => act(comms, "phase/8"));
  assert.throws(() => act(act(comms, "phase/2"), "tune"));
  assert.equal(act(act(comms, "phase/6"), "tune").time, comms.time + 10);
});
import { locate, coordinates, readings } from "../src/bearings";
test("任取两个方位都能唯一定位，单个方位不可猜坐标", () => {
  for (const a of readings)
    for (const b of readings) {
      if (a === b) assert.ok(locate([a.key], "D4"));
      else
        assert.deepEqual(
          coordinates.filter((cell) => !locate([a.key, b.key], cell)),
          ["D4"],
        );
    }
});
test("峡谷电芯二选一，改变可达路线与电文", () => {
  const solar = play(
    "diag",
    "suit",
    "@solar",
    "inspect",
    ...bypassGrid,
    "bridge",
    "tool",
  );
  assert.throws(() => act(solar, "@canyon"));
  assert.throws(() => act(solar, "plot/D3"));
  const here = ["plot/D4", "@canyon", "drone"].reduce(act, solar);
  assert.throws(() => act(here, "knock/-----"));
  assert.throws(() => act(here, "relay"));
  const signal = act(here, "knock/..-..");
  assert.throws(() => act(signal, "salvage"));
  const salvage = act(here, "salvage");
  assert.throws(() => act(salvage, "knock/..-.."));
  assert.throws(() => act(salvage, "@comms"));
  const charge = act(salvage, "discharge");
  assert.equal(charge.energy, salvage.energy + 24);
  assert.throws(() => act(charge, "discharge"));
  const transmit = ["@comms", "align", "channel/8", "phase/6", "tune", "voice"];
  assert.match(transmit.reduce(act, signal).letter, /峡谷的灯/);
  assert.match(
    transmit.reduce(act, act(charge, "@solar")).letter,
    /信标由我拆除/,
  );
});
test("相机识别基于画面位置，抄近路并带回完整证词", () => {
  assert.throws(() => play("photo/45,50"));
  assert.throws(() => play("photo/11,39", "photo/11,39"));
  assert.throws(() => play("suit", "@rover", "@solar"));
  const t = play(
    "photo/11,39",
    "photo/78,14",
    "photo/50,75",
    "diag",
    "suit",
    "@rover",
    "part",
    "@solar",
  );
  assert.equal(t.time, 892);
  assert.equal(route(t, "comms").reason, "");
  assert.throws(() => act(t, "photo/10,39"));
  const result = [
    "inspect",
    ...mainGrid,
    "full",
    "tool",
    "plot/D4",
    "@canyon",
    "tracks",
    "drone",
    "knock/..-..",
    "@comms",
    "align",
    "channel/8",
    "phase/2",
    "tune",
    "send",
  ].reduce(act, t);
  assert.equal(result.end, "A");
  assert.match(result.letter, /左靴/);
});
import { journeys } from "../src/expedition";
test("跨沙尘窗口的行程逐段计时，预览等于执行，途中不拾取", () => {
  const start = { ...play("suit", "log"), time: 1012 };
  const best = journeys(start, "depot")[0];
  assert.equal(best.arrival.time - start.time, 70);
  assert.deepEqual(best.stops, ["rover", "depot"]);
  assert.deepEqual(act(start, "trip:rover,depot"), best.arrival);
  assert.equal(has(best.arrival, "part"), false);
  assert.equal(has(best.arrival, "rover"), true);
  assert.throws(() => act(start, "trip:rover,solar"));
  assert.throws(() => act(start, "trip:rover,hab"));
  assert.throws(() => act(start, "trip:solar,canyon"));
  assert.throws(() => act({ ...start, oxygen: 3 }, "trip:solar,comms"));
  assert.equal(journeys({ ...start, oxygen: 3 }, "comms").length, 0);
});
