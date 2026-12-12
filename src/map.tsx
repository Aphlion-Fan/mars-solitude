import { Route } from "lucide-react";
import { itinerary } from "./guide";
import {
  sites,
  roads,
  known,
  route,
  dust,
  has,
  type Site,
  type WorldState,
} from "./world";
const pos: Record<Site, number[]> = {
  hab: [47, 42],
  canyon: [47, 82],
  solar: [65, 21],
  comms: [86, 68],
  rover: [29, 22],
  depot: [12, 70],
};
export function MapPanel({
  s,
  go,
}: {
  s: WorldState;
  go: (id: string) => void;
}) {
  return (
    <>
      <div className="chart">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          {roads
            .filter(
              ([a, b]) => a !== "solar" || b !== "rover" || has(s, "vehicle"),
            )
            .filter(
              ([a, b]) =>
                ![a, b].includes("canyon") ||
                (has(s, "fix") &&
                  (![a, b].includes("comms") || has(s, "relay"))),
            )
            .map(([a, b]) => (
              <line
                key={a + b}
                x1={pos[a][0]}
                y1={pos[a][1]}
                x2={pos[b][0]}
                y2={pos[b][1]}
                stroke={known(s, a) && known(s, b) ? "#ce9969" : "#746455"}
                strokeWidth=".45"
                strokeDasharray={known(s, a) && known(s, b) ? undefined : "1 1"}
              />
            ))}
        </svg>
        {Object.entries(sites).map(([k, label]) => {
          const key = k as Site,
            [x, y] = pos[key],
            r = route(s, key);
          if (key === "canyon" && !known(s, key)) return null;
          return (
            <button
              key={k}
              style={{ left: x + "%", top: y + "%" }}
              className={s.site === k ? "here" : ""}
              disabled={!!r.reason}
              onClick={() => go("@" + k)}
            >
              {known(s, key) ? label : "? 未确认"}
              <small>
                {s.site === k
                  ? "所在位置"
                  : !known(s, key)
                    ? "—"
                    : r.minutes && !r.reason
                      ? r.minutes + " 分钟"
                      : has(s, k) || k === "hab"
                        ? "已访问"
                        : "—"}
              </small>
            </button>
          );
        })}
      </div>
      <p>
        {dust(s.time)
          ? "沙尘 · 路程已增加 10 分钟"
          : "17:00–19:00 沙尘 · 18:00 日落"}
        　往返沿同一路线
      </p>
      <button className="compare" onClick={() => go("routes")}>
        <Route />
        比较路线与中转消耗 <span>规划行程 →</span>
      </button>
      <div className="list">
        {!has(s, "fix") && (
          <button onClick={() => go("trail")}>
            追查未知信号 <span>方位交汇 →</span>
          </button>
        )}
        {Object.keys(sites).map((k) => {
          const key = k as Site,
            r = route(s, key);
          return s.site === key ||
            (key === "canyon" && !known(s, key)) ? null : (
            <button key={k} disabled={!!r.reason} onClick={() => go("@" + k)}>
              <div className="mapitem">
                {known(s, key) ? sites[key] : "未确认坐标"}
                <small>{itinerary(s, key)}</small>
              </div>
              <span>{r.reason || r.minutes + " 分钟 →"}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
