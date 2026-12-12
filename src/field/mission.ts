import type { Site, WorldState } from "../world";
import type { Mode } from "./physics";
export const challenges = {
  rally: {
    title: "赤沙越野",
    id: "MRV–02",
    goal: "接通任意两座橙色测站，再到绿色终点刹停。",
    control: "W / S 加速与倒车　A / D 转向　空格刹车　C 切换视角",
    origin: "火星车或补给点",
    reward: "四站全收集，首次获得一罐氧气。",
    minutes: 20,
  },
  ridge: {
    title: "飞跃东脊",
    id: "EVA–07",
    goal: "向右越过断崖，经过三面安全旗，抵达终点。",
    control: "A / D 移动　空格起跳　空中再按一次喷推",
    origin: "太阳能阵列或通信站",
    reward: "集齐四份样本，首次回收 12 单位电力。",
    minutes: 10,
  },
};
export function destination(mode: Mode, site: Site): Site | null {
  if (mode === "rally")
    return site === "rover" ? "depot" : site === "depot" ? "rover" : null;
  return site === "solar" ? "comms" : site === "comms" ? "solar" : null;
}
export function fieldResult(s: WorldState, id: string) {
  const m = /^field:(rally|ridge):([0-4])$/.exec(id);
  if (!m) return null;
  const mode = m[1] as Mode;
  const to = destination(mode, s.site);
  const score = Number(m[2]);
  if (!to || !s.history.includes("suit") || (mode === "rally" && score < 2))
    return null;
  return {
    mode,
    to,
    score,
    minutes: challenges[mode].minutes,
    reward: mode === "rally" ? "surveyGas" : "ridgePower",
  };
}
