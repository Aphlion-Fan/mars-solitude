import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Map,
  Radio,
  CarFront,
  Mountain,
  Zap,
} from "lucide-react";
import type { Mode } from "./physics";
const cards = [
  {
    title: "先让基地来电",
    where: "居住舱 → 气闸",
    icon: Zap,
    text: "从左侧能源终端诊断母线。相机里能找到近路，右侧储物箱里有应急氧气。穿好宇航服，再打开地图。",
    keys: "G 逐步提示 · H 热点 · I 背包",
  },
  {
    title: "追踪失联车队",
    where: "火星车 ⇄ 补给点",
    icon: CarFront,
    text: "驾驶舱可以取备用件。开车穿过两对橙色标杆，进入绿色停靠区后刹停。想绕路收集时，在小地图上点选测站。",
    keys: "W / S 前进与倒车 · A / D 转向 · 空格刹车",
  },
  {
    title: "接通回路，跃过东脊",
    where: "太阳能阵列 ⇄ 通信站",
    icon: Mountain,
    text: "先检查接线箱，转动接片完成主路或旁路。穿越时小缺口只跳一次，安全旗后的宽裂谷要在空中再次喷推。",
    keys: "A / D 左右移动 · 空格跳跃 · R 复位",
  },
  {
    title: "让地球听见你",
    where: "东脊通信站",
    icon: Radio,
    text: "在站外读维护记录，对准天线。进入接收器，调整频道和相位，让波形重合。发报后可以继续探索。",
    keys: "J 查记录 · T 寻踪 · Esc 返回",
  },
  {
    title: "选自己的路线",
    where: "区域地图 · 可选调查",
    icon: Map,
    text: "驾驶和跑酷能节省旅途时间，也可以直接选择地图步行。收集两条方位，用寻踪推算隐藏地点。行动前记得看一眼返程余氧。",
    keys: "M 地图 · T 寻踪 · 点击地图比较路线",
  },
];
export function Briefing({ practice }: { practice?: (mode: Mode) => void }) {
  const [ix, set] = useState(0);
  const card = cards[ix];
  return (
    <div className="course">
      <div className="lessons">
        {cards.map(({ icon: Icon, title }, i) => (
          <button
            aria-label={title}
            aria-pressed={ix === i}
            key={title}
            onClick={() => set(i)}
          >
            <Icon />0{i + 1}
          </button>
        ))}
      </div>
      <small>{card.where}</small>
      <h3>{card.title}</h3>
      <p>{card.text}</p>
      <div className="keynote">{card.keys}</div>
      <div className="turnPage">
        <button onClick={() => set((ix + 4) % 5)}>
          <ArrowLeft />
          上一页
        </button>
        {practice && (ix === 1 || ix === 2) && (
          <button onClick={() => practice(ix === 1 ? "rally" : "ridge")}>
            进入训练
          </button>
        )}
        <button onClick={() => set((ix + 1) % 5)}>
          {ix === 4 ? "回到开头" : "下一页"}
          <ArrowRight />
        </button>
      </div>
    </div>
  );
}
