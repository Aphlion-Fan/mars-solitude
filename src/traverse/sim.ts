import {
  clamp,
  cos,
  dist,
  driveTick,
  hazards,
  newCar,
  sin,
  wrap,
} from "../field/physics";

export const poi = {
  home: [0, 0],
  east: [53, 124],
  west: [-60, 156],
  gate: [0, 294],
  power: [-9, 301],
  log: [9, 301],
  core: [0, 316],
  relay: [-65, 270],
  ice: [74, 208],
  air: [-91, 98],
};
export type Place = keyof typeof poi;
export const names: Record<Place, string> = {
  home: "七号舱 · 停车坪",
  east: "东翼光伏场",
  west: "西侧坠毁舱",
  gate: "白鹭科考站",
  power: "配电柜",
  log: "值班台",
  core: "黑匣子",
  relay: "无人中继器",
  ice: "水冰箱",
  air: "氧气箱",
};
export const places = Object.keys(poi) as Place[];
export const notes: Partial<Record<Place, string>> = {
  east: "拔下光伏板下方的陶瓷熔芯。背面贴着白鹭站的负载限制：照明和加热不得同时开启。熔芯可以带回科考站。",
  west: "解码完成。领航员的最后一句话是「白鹭的记录器需要 17 千瓦，别关冷却泵。」舱底还刻着一组位置：西 65，北 270。那里本该什么也没有。",
  log: "值班记录 03:12　我又听见七号舱的呼吸。每隔四十一秒，连咳嗽都一模一样。有人把我的工牌插进了西北的中继器。配电柜里，给存储器留一条线路。",
  relay:
    "拆下工牌，呼吸声戛然而止。中继器在循环播放撤离前的体检音频。设备日志里有一条手动指令：「让搜索队相信这里还有人。」签名栏里，是你自己的编号。",
  power: "冷却泵开始转动。隔断上的门锁变绿。北侧档案室里传出硬盘旋转的声音。",
  ice: "回收一瓶密封水。返航后入库。",
  air: "回收一罐氧气。返航后入库。",
};
export const walls = [
  [-7, 294, 10, 0.5],
  [7, 294, 10, 0.5],
  [0, 318, 24, 0.5],
  [-12, 306, 0.5, 24],
  [12, 306, 0.5, 24],
  [-7, 308, 10, 0.5],
  [7, 308, 10, 0.5],
  [-9, 301, 2, 1.5],
  [9, 301, 2, 1.5],
  [0, 316, 3, 1.5],
  [-16, -12, 14, 8],
  [53, 128, 14, 5],
  [-60, 160, 10, 5],
];
export const lab = (x: number, z: number) =>
  Math.abs(x) < 12 && z >= 294 && z < 318;
export function startTrip() {
  return {
    car: newCar(),
    foot: false,
    x: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    found: [] as Place[],
    pin: null as number[] | null,
    seconds: 0,
    storm: 0,
    filter: 120,
    visited: [] as number[][],
    notice: "",
    ttl: 0,
    done: false,
    attempt: 0,
  };
}
export type Trip = ReturnType<typeof startTrip>;
export const here = (s: Trip) => (s.foot ? s : s.car);
export const got = (s: Trip, id: Place) => s.found.includes(id);
export const range = (s: Trip, p: number[]) => dist(here(s).x, here(s).z, p);
export const carPoint = (s: Trip) => [s.car.x, s.car.z];
export function blocked(s: Trip, x: number, z: number, car = false) {
  const r = car ? 2.6 : 0.38;
  if (
    Math.abs(x) > 124 ||
    z < -35 ||
    z > 345 ||
    hazards.some((p) => dist(x, z, p) < p[2] + r)
  )
    return true;
  if (
    ["east", "west", "air", "ice", "relay"].some(
      (id) => dist(x, z, poi[id as Place]) < r + 0.6,
    )
  )
    return true;
  if (car && Math.abs(x) < 15 && z > 290 && z < 321) return true;
  if (!car && dist(x, z, carPoint(s)) < 2.65) return true;
  if (!got(s, "power") && Math.abs(x) < 2.5 && Math.abs(z - 308) < 0.65)
    return true;
  return walls.some(
    ([a, b, w, d]) =>
      Math.abs(x - a) < w / 2 + r && Math.abs(z - b) < d / 2 + r,
  );
}
export function mark(s: Trip, id: Place) {
  if (!got(s, id)) s.found.push(id);
  s.pin = null;
}
export function say(s: Trip, t: string) {
  s.notice = t;
  s.ttl = 3;
}
export const nearby = (s: Trip) =>
  places
    .filter(
      (id) =>
        id !== "gate" &&
        id !== "home" &&
        (!["power", "log", "core"].includes(id) || lab(s.x, s.z)) &&
        !got(s, id) &&
        range(s, poi[id]) < 3.7,
    )
    .sort((a, b) => range(s, poi[a]) - range(s, poi[b]))[0] as
    Place | undefined;
export function objective(s: Trip): [string, number[]] {
  const c = carPoint(s);
  if (s.pin && range(s, s.pin) > 4) return ["自定航点", s.pin];
  if (got(s, "core")) {
    if (lab(s.x, s.z) && s.foot)
      return s.z > 309 ? ["穿过隔断", [0, 308]] : ["穿过南门", poi.gate];
    if (s.foot) return ["回到火星车", c];
    return ["返回停车坪刹停", poi.home];
  }
  const targets: Place[] = (["east", "west"] as Place[])
    .filter((k) => !got(s, k))
    .sort((a, b) => range(s, poi[a]) - range(s, poi[b]));
  const next =
    targets[0] ||
    (!s.foot || !lab(s.x, s.z)
      ? "gate"
      : !got(s, "log")
        ? "log"
        : !got(s, "power")
          ? "power"
          : "core");
  if (
    s.foot &&
    range(s, poi[next]) > 38 &&
    !lab(s.x, s.z) &&
    range(s, c) < range(s, poi[next])
  )
    return ["回到火星车", c];
  if (next === "core" && s.z < 307) return ["穿过隔断", [0, 308]];
  if (next === "gate" && !s.foot && range(s, poi.gate) < 18)
    return ["南门外停稳下车", poi.gate];
  return [names[next], poi[next]];
}
export function prompt(s: Trip) {
  if (!s.foot) {
    if (got(s, "core") && range(s, poi.home) < 11) return "刹停并交付黑匣子";
    return Math.abs(s.car.v) > 0.8 ? "空格刹车 · 停稳后下车" : "下车探索";
  }
  const id = nearby(s);
  return id
    ? "调查" + names[id]
    : range(s, carPoint(s)) < 5
      ? "登车"
      : "扫描周边";
}
export function use(s: Trip): Place | undefined {
  const c = s.car;
  if (!s.foot) {
    if (Math.abs(c.v) > 0.8) {
      say(s, "按住空格，停稳再操作");
      return;
    }
    if (got(s, "core") && range(s, poi.home) < 11) {
      s.done = true;
      return;
    }
    for (const a of [
      Math.PI / 2,
      -Math.PI / 2,
      0,
      Math.PI,
      ...Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8),
    ]) {
      const x = c.x + 3.4 * sin(c.yaw + a),
        z = c.z + 3.4 * cos(c.yaw + a);
      if (!blocked(s, x, z)) {
        s.x = x;
        s.z = z;
        s.foot = true;
        s.pitch = 0;
        c.v = 0;
        s.yaw = c.yaw;
        const id = nearby(s);
        if (id) s.yaw = Math.atan2(poi[id][0] - x, poi[id][1] - z);
        return;
      }
    }
    say(s, "两侧受阻，移车后再试");
    return;
  }
  const id = nearby(s);
  if (id) {
    if (
      id === "power" &&
      (!got(s, "east") || !got(s, "west") || !got(s, "log"))
    ) {
      say(s, "缺少熔芯、坠毁舱数据或值班记录 · M 查看");
      return;
    }
    if (id === "core" && !got(s, "power")) return;
    if (id === "air" || id === "ice" || id === "log") mark(s, id);
    return id;
  }
  if (range(s, carPoint(s)) < 5) {
    s.foot = false;
    return;
  }
  const p = places
    .filter(
      (k) =>
        k !== "home" && k !== "gate" && !got(s, k) && range(s, poi[k]) < 55,
    )
    .sort((a, b) => range(s, poi[a]) - range(s, poi[b]))[0];
  if (p) {
    s.pin = poi[p];
    say(s, "扫描发现 " + names[p] + " · 已标记");
  } else say(s, "55 米内无新回波");
}
export function recall(s: Trip) {
  if (s.foot) {
    if (lab(s.x, s.z)) {
      s.pin = null;
      s.yaw = Math.atan2(-s.x, (s.z > 308 ? 308 : 294) - s.z);
      say(s, "已转向出口 · 从南门出站后可回车");
      return;
    }
    s.foot = false;
    s.pin = null;
    say(s, "安全索回收 · 已返回车辆");
    return;
  }
  const c = s.car;
  c.v = 0;
  c.steer = 0;
  const [, p] = objective(s);
  c.yaw = Math.atan2(p[0] - c.x, p[1] - c.z);
  say(s, "车头已转向当前航点");
}
export function tick(s: Trip, k: Set<string>, dt: number) {
  if (s.done || s.filter <= 0) return;
  s.seconds += dt;
  s.ttl -= dt;
  if (got(s, "core")) {
    s.storm += dt;
    s.filter = Math.max(0, s.filter - dt * (s.foot ? 1.35 : 1));
  }
  if (!s.foot) {
    const c = s.car;
    driveTick(c, k, dt, (x, z) => blocked(s, x, z, true));
    if (c.notice > 0 && s.ttl < 0) say(s, "前方受阻 · S 倒车，转向绕行");
  } else {
    s.yaw = wrap(s.yaw + dt * 2 * (+k.has("turnR") - +k.has("turnL")));
    const f = +k.has("up") - +k.has("down"),
      r = +k.has("right") - +k.has("left");
    const v = (dt * (k.has("run") ? 6 : 3.7)) / Math.max(1, Math.hypot(f, r));
    const x = s.x + v * (sin(s.yaw) * f + cos(s.yaw) * r),
      z = s.z + v * (cos(s.yaw) * f - sin(s.yaw) * r);
    if (!blocked(s, x, s.z)) s.x = x;
    if (!blocked(s, s.x, z)) s.z = z;
  }
  if (s.pin && range(s, s.pin) < 4) s.pin = null;
  if (!s.visited.some((p) => range(s, p) < 15))
    s.visited.push([here(s).x, here(s).z]);
}
export const loads = [
  ["冷却泵", 5],
  ["照明", 3],
  ["加热", 8],
  ["存储器", 4],
  ["天线", 6],
] as const;
export const watts = (m: number) =>
  loads.reduce((n, [, v], i) => n + ((m >> i) & 1 ? v : 0), 0);
export const online = (m: number) =>
  watts(m) === 17 && (m & 9) === 9 && (m & 6) !== 6;
