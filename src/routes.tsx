import { useState } from "react";
import { Route, ArrowRight } from "lucide-react";
import {
  clock,
  dust,
  known,
  has,
  sites,
  type Site,
  type WorldState,
} from "./world";
import { journeys } from "./expedition";
import { itinerary } from "./guide";
import "./routes.css";
export function Planner({
  s,
  go,
}: {
  s: WorldState;
  go: (cmd: string) => void;
}) {
  const [to, pick] = useState<Site>(s.site === "solar" ? "hab" : "solar");
  const paths = journeys(s, to);
  return (
    <>
      <div className="scopeHead">
        <b>
          {sites[s.site]}　/　{clock(s.time)}
        </b>
        <span>选择目的地</span>
      </div>
      <div className="destinations">
        {(Object.keys(sites) as Site[])
          .filter((k) => known(s, k) && k !== s.site)
          .map((k) => (
            <button key={k} aria-pressed={k === to} onClick={() => pick(k)}>
              {sites[k]}
            </button>
          ))}
      </div>
      <p>
        沿途不停留，按每段出发时的天气结算。需要取件或补给时，请选中途站作为目的地。
      </p>
      {!paths.length && (
        <p className="warn">
          {!has(s, "suit")
            ? "请先穿戴宇航服。"
            : "没有能安全抵达的路线，请先在背包补给。"}
        </p>
      )}
      <div className="list">
        {paths.slice(0, 3).map(({ stops, arrival: n }, i) => (
          <button
            className="trip"
            key={stops.join()}
            onClick={() =>
              go(stops.length === 1 ? "@" + to : "trip:" + stops.join(","))
            }
          >
            <div>
              <b>
                {i === 0 ? "最快　" : "备选　"}
                {stops.map((k) => sites[k]).join(" → ")}
              </b>
              <small>
                {clock(n.time)}　{dust(n.time) ? "沙尘　" : ""}余氧 {n.oxygen}
                %　电力 {n.energy}%
              </small>
            </div>
            <span>
              {n.time - s.time} 分钟 <ArrowRight />
            </span>
          </button>
        ))}
      </div>
      <p>目的地　{itinerary(s, to)}</p>
    </>
  );
}
export function Debrief({ s }: { s: WorldState }) {
  const done = (id: string) => has(s, id);
  const locations = ["hab", ...Object.keys(sites).filter((k) => done(k))].map(
    (k) => sites[k as Site],
  );
  const notes = [
    done("vehicle") ? "从照片中找到了阵列与停车点之间的近路。" : "",
    done("tape") ? "在补给点听到了林岚反复呼叫七号舱。" : "",
    done("fix") ? "交叉测向锁定了南侧的石拱峡。" : "",
    done("relay")
      ? "把电芯留给引航灯，打通东脊小径。"
      : done("salvage")
        ? done("discharge")
          ? "把峡谷电芯接入母线，度过了供电危机。"
          : "把电芯收在背包，留作应急。"
        : "",
    done("figure") && done("tracks")
      ? "背包与左靴的痕迹让林岚的最后行踪有了答案。"
      : "",
  ].filter(Boolean);
  const tip = !done("vehicle")
    ? "七号舱的相机拍到了一辆驶离营地的车。"
    : !done("fix")
      ? "留意不同地点收到的脉冲，试试「寻踪」。"
      : !done("drone")
        ? "峡谷深处，探测器的镜头还朝着入口。"
        : !done("tape")
          ? "另一辆车去过西南补给点。"
          : !done("figure")
            ? "在照相机的回放中留意黄色的旗子。"
            : !done("tracks")
              ? "去石拱峡看看地上的鞋印。"
              : "";
  return (
    <details className="recap">
      <summary>
        <Route />
        　行动回顾　·　{locations.length} 处地点　·　{s.time - 872} 分钟
      </summary>
      <p>到访　{locations.join("、")}</p>
      {notes.map((n) => (
        <p key={n}>{n}</p>
      ))}
      {tip && <p className="travel-note">尚未解开的线索　{tip}</p>}
    </details>
  );
}
