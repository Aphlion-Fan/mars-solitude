export type Mode = "rally" | "ridge";
export type Keys = Set<string>;
export const clamp = (x: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, x));
export const wrap = (angle: number) =>
  Math.atan2(Math.sin(angle), Math.cos(angle));
export const sin = Math.sin,
  cos = Math.cos;
export const stations = [
  [0, 48],
  [53, 124],
  [-60, 156],
  [0, 227],
  [0, 308],
];
export const hazards = [
  [0, 96, 6],
  [-25, 185, 5],
  [28, 170, 5],
  [74, 238, 9],
  [-90, 60, 7],
  [35, 53, 5],
  [-28, 72, 4],
  [-50, 120, 5],
  [85, 103, 7],
  [-84, 229, 8],
  [22, 269, 5],
  [-42, 291, 6],
  [-42, 15, 6],
  [49, 8, 5],
  [0, 193, 4],
];
export const terrain = (x: number, z: number) =>
  1.1 * sin(z * 0.066) +
  0.65 * sin(x * 0.105 + z * 0.037) +
  0.28 * cos(x * 0.22 - z * 0.093) +
  0.13 * sin(z * 0.35 + x * 0.065) +
  Math.max(0, Math.abs(x) - 106) ** 1.35 * 0.06;
export const dist = (x: number, z: number, [u, v]: number[]) =>
  Math.hypot(u - x, v - z);
export function newCar() {
  return {
    x: 0,
    z: 0,
    v: 0,
    yaw: 0,
    steer: 0,
    roll: 0,
    found: 0,
    target: 0,
    hint: "",
    notice: 0,
    elapsed: 0,
    done: false,
    respawn: [0, 0],
    hits: 0,
  };
}
export const count = (mask: number) => mask.toString(2).split("1").length - 1;
export type Car = ReturnType<typeof newCar>;
export function nearest(c: Car) {
  if (count(c.found) >= 2) return 4;
  return stations
    .map((p, i) => ({ i, d: dist(c.x, c.z, p) }))
    .filter((a) => a.i !== 4 && !(c.found & (1 << a.i)))
    .sort((a, b) => a.d - b.d)[0].i;
}
export function bearing(c: Car) {
  const [x, z] = stations[c.target];
  return wrap(Math.atan2(x - c.x, z - c.z) - c.yaw);
}
export function recover(c: Car) {
  [c.x, c.z] = c.respawn;
  c.v = c.steer = c.yaw = 0;
  c.yaw = bearing(c);
  c.notice = 1.3;
  c.hint = "已返回最近的测站";
}
export function driveTick(
  c: Car,
  keys: Keys,
  dt: number,
  obstacle?: (x: number, z: number) => boolean,
) {
  if (c.done) return;
  c.elapsed += dt;
  c.notice = Math.max(0, c.notice - dt);
  const gas = Number(keys.has("up")) - Number(keys.has("down"));
  const turn = Number(keys.has("right")) - Number(keys.has("left"));
  const braking = keys.has("jump");
  c.steer += (turn - c.steer) * (1 - Math.exp(-9 * dt));
  if (braking || !gas)
    c.v =
      Math.sign(c.v) * Math.max(0, Math.abs(c.v) - dt * (braking ? 24 : 3.6));
  else c.v = clamp(c.v + gas * dt * (gas * c.v < 0 ? 16 : 8), -8, 19);
  c.yaw = wrap(c.yaw + c.steer * dt * 1.24 * clamp(c.v / 4, -1, 1));
  const x = c.x + dt * c.v * sin(c.yaw),
    z = c.z + dt * c.v * cos(c.yaw);
  const hit = obstacle
    ? obstacle(x, z)
    : hazards.some((h) => dist(x, z, h) < h[2] + 1.15) ||
      stations.some(
        ([sx, sz], i) =>
          Math.hypot(Math.abs(x - sx) - (i === 4 ? 11 : 8), z - sz) < 2,
      ) ||
      [
        [20, 322],
        [-18, -17],
        [-85, 143],
      ].some(([a, b]) => Math.abs(x - a) < 7.5 && Math.abs(z - b) < 5);

  if (hit || Math.abs(x) > 132 || z > 352 || z < -45) {
    c.hint = hit
      ? "撞上岩石 · 倒车绕行，或按 R 返回测站"
      : "超出勘测区 · 请掉头或按 R";
    if (c.notice <= 0) c.hits++;
    c.notice = 1.6;
    c.v = -c.v * 0.24;
    return;
  }
  c.x = x;
  c.z = z;
  c.roll += (dt * c.v) / 0.63;
  if (obstacle) return;
  for (let i = 0; i < 4; i++) {
    if (c.found & (1 << i) || dist(x, z, stations[i]) > 7.7) continue;
    c.found |= 1 << i;
    c.respawn = stations[i];
    c.target = nearest(c);
    c.hint =
      "测站 0" +
      (i + 1) +
      " 已同步 · " +
      (count(c.found) >= 2 ? "可以驶向终点" : "再找一座测站");
    c.notice = 2;
  }
  if (dist(x, z, stations[4]) < 12) {
    if (count(c.found) < 2) {
      c.hint = "定位不足 · 先接通任意两座橙色测站";
      c.notice = 1;
    } else if (Math.abs(c.v) > 0.7) {
      c.hint = "进入停靠区 · 长按空格刹车";
      c.notice = 0.25;
    } else c.done = true;
  }
}
export const ledges = [
  [0, 7, 0],
  [10, 15, 0.7],
  [18.5, 23, 1.8],
  [27, 34, 1],
  [39, 43, 2.3],
  [47, 51, 3.3],
  [55, 61, 2.1],
  [67, 72, 3.4],
  [76, 80, 4],
  [85, 92, 3.1],
  [98, 103, 4.8],
  [107, 111, 5.5],
  [116, 125, 5.5],
];
export const pickups = [
  [12.5, 2],
  [41, 3.6],
  [69.5, 4.7],
  [100.5, 6.1],
];
export const saves = [3, 6, 9];
export function newRunner() {
  return {
    x: 2,
    y: 0,
    v: 0,
    vy: 0,
    ground: 0,
    grace: 0.12,
    boost: true,
    checkpoint: 0,
    falls: 0,
    found: 0,
    elapsed: 0,
    done: false,
    notice: 0,
    hint: "",
    queued: 0,
  };
}
export type Runner = ReturnType<typeof newRunner>;
export function respawn(r: Runner) {
  const [x, , y] = ledges[r.checkpoint];
  Object.assign(r, {
    x: x + 2,
    y,
    v: 0,
    vy: 0,
    boost: true,
    ground: r.checkpoint,
    grace: 0.12,
    queued: 0,
    hint: "已返回安全旗 · 再试一次",
    notice: 1.4,
  });
}
export function runnerTick(r: Runner, keys: Keys, dt: number) {
  if (r.done) return;
  r.elapsed += dt;
  r.notice = Math.max(0, r.notice - dt);
  const axis = Number(keys.has("right")) - Number(keys.has("left"));
  r.v += clamp(axis * 6.6 - r.v, -dt * 34, dt * 34);
  r.x = clamp(r.x + dt * r.v, 0.4, 124);
  if (r.queued > 0) {
    if (r.grace > 0) {
      r.vy = 7.45;
      r.grace = 0;
      r.ground = -1;
      r.queued = 0;
    } else if (r.boost) {
      r.vy = 5.45;
      r.boost = false;
      r.queued = 0;
    }
    r.queued -= dt;
  }
  const old = r.y;
  r.vy -= dt * 13.8;
  r.y += dt * r.vy;
  r.ground = -1;
  r.grace = Math.max(0, r.grace - dt);
  ledges.forEach(([a, b, h], i) => {
    if (r.x < a - 0.12 || r.x > b + 0.12 || old < h || r.y > h || r.vy > 0)
      return;
    r.ground = i;
    r.grace = 0.12;
    r.boost = true;
    r.y = h;
    r.vy = 0;
    if (saves.includes(i) && i > r.checkpoint) {
      r.checkpoint = i;
      r.notice = 1.45;
      r.hint = "安全旗已激活 · " + (saves.indexOf(i) + 1) + " / 3";
    }
  });
  pickups.forEach(([x, y], i) => {
    if (r.found & (1 << i) || Math.hypot(r.x - x, r.y + 1 - y) > 1.25) return;
    r.found |= 1 << i;
    r.notice = 1.2;
    r.hint = "回收样本 · " + count(r.found) + " / 4";
  });
  if (r.y < -3) {
    r.falls++;
    respawn(r);
  }
  if (r.ground === ledges.length - 1 && r.x >= 120) r.done = true;
}
