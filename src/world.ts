import { fieldResult } from "./field/mission";
import { frameObject } from "./optics";
import { locate } from "./bearings";
import { adjusted, calibration, type ConsoleState } from "./instruments";
import { Story } from "inkjs";
import script from "./story.ink.json";
import events from "./events.json";
import devices from "./devices.json";

export const sites = {
  hab: "居住舱",
  solar: "太阳能阵列",
  rover: "火星车",
  comms: "通信站",
  depot: "补给点",
  canyon: "石拱峡",
};
export type Site = keyof typeof sites;
export const roads: [Site, Site, number][] = [
  ["hab", "solar", 20],
  ["solar", "rover", 10],
  ["hab", "rover", 10],
  ["hab", "comms", 40],
  ["rover", "depot", 50],
  ["solar", "comms", 30],
  ["solar", "canyon", 20],
  ["depot", "canyon", 20],
  ["canyon", "comms", 20],
];
export type WorldState = ConsoleState & {
  schemaVersion: 1;
  site: Site;
  time: number;
  oxygen: number;
  energy: number;
  water: number;
  generator: boolean;
  bottles: number;
  tanks: number;
  history: string[];
  stamps: Record<string, number>;
  letter: string;
  end: "" | "A" | "B" | "C";
};
export function initial(): WorldState {
  return {
    schemaVersion: 1,
    site: "hab",
    time: 872,
    oxygen: 78,
    energy: 24,
    water: 12.6,
    generator: true,
    bottles: 0,
    tanks: 0,
    history: ["start"],
    stamps: { start: 872 },
    letter: "",
    end: "",
  };
}
export const has = (s: WorldState, id: string) => s.history.includes(id);
export const fixed = (s: WorldState) => has(s, "full") || has(s, "bridge");
export const dust = (t: number) => t % 1480 >= 1020 && t % 1480 < 1140;
export const day = (t: number) => t % 1480 >= 360 && t % 1480 < 1080;
export const supply = (s: WorldState) =>
  !fixed(s) || !day(s.time) ? 0 : dust(s.time) ? 1 : has(s, "full") ? 4 : 3;
export const base = (s: WorldState) => (has(s, "eco") ? 0.5 : 1);
export const pad = (n: number) => String(n).padStart(2, "0");
export const clock = (t: number) =>
  "SOL " +
  String(17 + Math.floor(t / 1480)).padStart(3, "0") +
  "  " +
  pad(Math.floor((t % 1480) / 60)) +
  ":" +
  pad((t % 1480) % 60);
export const record = (id: string) => events.find((e) => e[0] === id)!;
function mark(s: WorldState, id: string) {
  if (!has(s, id)) {
    s.history.push(id);
    s.stamps[id] = s.time;
  }
}
export function advanceTime(
  state: WorldState,
  minutes: number,
  outdoor = state.site !== "hab",
) {
  const s = structuredClone(state);
  for (let m = 0; m < minutes && !s.end.match(/C/); m++) {
    s.time++;
    s.water = Math.max(0, Math.round(s.water * 300 - 1) / 300);
    if ((s.time - 872) % 10 === 0) {
      s.energy = Math.max(
        0,
        Math.min(100, s.energy + supply(s) - base(s) - Number(s.generator)),
      );
      if (!s.energy) s.generator = false;
      s.oxygen = Math.max(
        0,
        Math.min(
          100,
          s.oxygen - (outdoor ? 2 : 1) + (!outdoor && s.generator ? 2 : 0),
        ),
      );
    }
    if (!s.water || !s.oxygen) {
      s.end = "C";
      mark(s, "C");
      break;
    }
    if (dust(s.time)) mark(s, "storm");
    if (!day(s.time)) mark(s, "dusk");
  }
  return s;
}
export const known = (s: WorldState, k: Site) =>
  k === "canyon"
    ? has(s, "fix")
    : k === "comms"
      ? ["log", "plan", "inspect", "relay", "dish", "ridge"].some((i) =>
          has(s, i),
        )
      : k === "depot"
        ? has(s, "drive") || has(s, "log") || has(s, "rally")
        : true;
export function route(s: WorldState, k: Site) {
  const edge = roads
    .filter(([a, b]) => a !== "solar" || b !== "rover" || has(s, "vehicle"))
    .find(([a, b]) => (a === s.site && b === k) || (a === k && b === s.site));
  const minutes = edge ? edge[2] + (dust(s.time) ? 10 : 0) : 0;
  const canyon = k === "canyon" || s.site === "canyon";
  const reason =
    k === s.site
      ? "当前位置"
      : k === "canyon" && !has(s, "fix")
        ? "先在寻踪页交叉定位"
        : canyon && (s.site === "comms" || k === "comms") && !has(s, "relay")
          ? "需点亮峡谷引航灯"
          : !known(s, k)
            ? "坐标未确认 · 查阅交接日志"
            : !has(s, "suit")
              ? "请先在居住舱气闸穿戴宇航服"
              : !edge && canyon
                ? "经阵列或补给点中转"
                : !edge
                  ? k === "depot"
                    ? "需从火星车出发"
                    : s.site === "depot"
                      ? "请先返回火星车"
                      : "请经过居住舱中转"
                  : k === "depot" &&
                      (s.oxygen <= (2 * minutes) / 10 ||
                        s.water <= minutes / 300)
                    ? "储备不足以抵达补给点"
                    : "";
  return { minutes, reason };
}
export const actions: Record<string, [string, string, number]> =
  Object.fromEntries(
    devices.map(([id, ...rest]) => [id, rest as [string, string, number]]),
  );
export function check(s: WorldState, id: string): string {
  if (s.end === "C") return "任务已终止";
  if (/^egret:[01]{3}$/.test(id))
    return s.site === "hab" && has(s, "suit") ? "" : "请先在气闸穿好宇航服";
  if (id.startsWith("field:"))
    return fieldResult(s, id) ? "" : "地点、装备或测站数量不符";
  if (id.startsWith("@")) return route(s, id.slice(1) as Site).reason;
  if (/^(turn\/[01235678]|reset\/0)$/.test(id))
    return s.site === "solar" && has(s, "inspect") && !fixed(s)
      ? ""
      : "接线箱不可用";
  if (/^(channel\/([1-9]|1[012])|phase\/[0-7])$/.test(id))
    return s.site === "comms" && has(s, "align") && !has(s, "tune")
      ? ""
      : "接收器不可用";
  if (id.startsWith("photo/")) {
    const obj = frameObject(id);
    return !["hab", "rover"].includes(s.site)
      ? "无影像终端"
      : !obj
        ? "目标未入框"
        : has(s, obj)
          ? "已识别"
          : "";
  }
  if (id.startsWith("plot/"))
    return has(s, "fix") ? "坐标已记录" : locate(s.history, id.slice(5));
  if (id.startsWith("knock/"))
    return check(s, "relay") || (id === "knock/..-.." ? "" : "信标没有回应");
  const item = actions[id];
  if (!item || !["any", s.site].includes(item[0])) return "当前位置无法操作";
  if (has(s, id)) return "已完成 · 可在日志重读";
  if (id === "fix") return "请先进行交叉定位";
  if (id === "relay" || id === "salvage") {
    if (has(s, "relay") || has(s, "salvage")) return "电芯用途已锁定";
    if (!has(s, "drone")) return "先查看探测器影像";
  }
  if (id === "discharge" && !has(s, "salvage")) return "未携带电芯";
  if (["full", "bridge"].includes(id)) {
    if (fixed(s)) return "已完成供电方案";
    if (!has(s, "inspect")) return "请先检查接头";
    if (id === "full" && !has(s, "part")) return "缺少连接器 · 火星车储物柜";
  }
  if (id === "gen" && !s.energy) return "需要电力";
  if (id === "drink" && (!s.bottles || s.water >= 20))
    return "需要水瓶和可用容量";
  if (id === "air" && (!s.tanks || s.oxygen >= 100))
    return "需要氧气罐和可用容量";
  if (["align", "tune", "local", "send", "voice"].includes(id)) {
    if (s.end) return "上行已完成";
    if (!fixed(s)) return "先恢复太阳能供电";
    if (!s.energy) return "无电 · 等待日照或接入电池";
    if (id !== "align" && !has(s, "align")) return "请先对准天线";
    if (["send", "voice"].includes(id) && !has(s, "tune"))
      return "请先锁定远程频道";
    if (id === "local" && has(s, "tune")) return "已锁定远程频道";
    if (!advanceTime(s, item[2]).energy) return "电力不足 · 可转接火星车电池";
  }
  return "";
}
function transmit(s: WorldState, formal: boolean) {
  const ink = new Story(script);
  ink.variablesState.$("heard", has(s, "tape"));
  ink.variablesState.$("stable", has(s, "full"));
  ink.variablesState.$("formal", formal);
  ink.variablesState.$("answered", has(s, "relay"));
  ink.variablesState.$("took", has(s, "salvage"));
  ink.variablesState.$("photo", has(s, "figure"));
  ink.variablesState.$("footprint", has(s, "tracks"));
  ink.ChoosePathString("message");
  return ink.ContinueMaximally().trim();
}
export function act(state: WorldState, id: string): WorldState {
  if (id.startsWith("trip:")) return pathResult(state, id);
  const reason = check(state, id) || calibration(state, id, has(state, "full"));
  if (reason) throw Error(reason);
  if (/^egret:[01]{3}$/.test(id)) {
    const n = advanceTime(state, 30, true);
    if (n.end === "C") return n;
    if (!has(n, "egret")) {
      n.energy = Math.min(100, n.energy + 12);
      mark(n, "egret");
    }
    if (id[6] === "1" && !has(n, "egretIce")) {
      n.bottles++;
      mark(n, "egretIce");
    }
    if (id[7] === "1" && !has(n, "egretAir")) {
      n.tanks++;
      mark(n, "egretAir");
    }
    if (id[8] === "1") mark(n, "egretEcho");
    return n;
  }
  const excursion = fieldResult(state, id);
  if (excursion) {
    const { mode, to, score, reward, minutes } = excursion;
    const n = advanceTime(state, minutes + (dust(state.time) ? 10 : 0), true);
    if (n.end === "C") return n;
    n.site = to;
    mark(n, to);
    mark(n, mode);
    if (score === 4 && !has(n, reward)) {
      if (mode === "rally") n.tanks++;
      else n.energy = Math.min(100, n.energy + 12);
      mark(n, reward);
    }
    return n;
  }
  if (id.startsWith("photo/")) {
    const n = structuredClone(state);
    mark(n, frameObject(id));
    return n;
  }
  if (id === "relay") throw Error("请先输入回应节奏");
  if (id.startsWith("plot/")) id = "fix";
  if (id.startsWith("knock/")) id = "relay";
  if (id.includes("/")) return { ...state, ...adjusted(state, id) };
  const travel = id.startsWith("@"),
    to = id.slice(1) as Site;
  let s = structuredClone(state);
  const minutes = travel ? route(s, to).minutes : actions[id][2];
  if (id === "discharge") s.energy = Math.min(100, s.energy + 24);
  if (id === "gen") s.generator = !s.generator;
  if (id === "eco") mark(s, id);
  if (id === "pack" || id === "cargo") {
    s.bottles += 2;
    s.tanks++;
  }
  if (id === "air") {
    s.tanks--;
    s.oxygen = Math.min(100, s.oxygen + 30);
  }
  if (id === "drink") {
    s.bottles--;
    s.water = Math.min(20, s.water + 1);
  }
  if (id === "cell" || id === "spare")
    s.energy = Math.min(100, s.energy + (id === "cell" ? 24 : 16));
  s = advanceTime(s, minutes, travel || s.site !== "hab");
  if (s.end === "C") return s;
  if (travel) s.site = to;
  if (id === "send" || id === "voice") {
    s.letter = transmit(s, id === "send");
    s.end = has(s, "full") ? "A" : "B";
    mark(s, s.end);
  } else {
    const key = travel ? to : id;
    if (record(key)) mark(s, key);
  }
  return s;
}
function pathResult(state: WorldState, command: string) {
  if (!/^trip:[a-z]+(,[a-z]+)+$/.test(command)) throw Error("路线格式无效");
  const stops = command.slice(5).split(",") as Site[];
  if (
    new Set([state.site, ...stops]).size !== stops.length + 1 ||
    stops.some((k) => !Object.hasOwn(sites, k))
  )
    throw Error("路线不可用");
  return stops.reduce((s, k) => {
    const next = act(s, "@" + k);
    if (next.end === "C") throw Error("无法安全抵达");
    return next;
  }, state);
}
