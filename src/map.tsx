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
  hab: [47, 65],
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
          {roads.map(([a, b]) => (
            <line
              key={a + b}
              x1={pos[a][0]}
              y1={pos[a][1]}
              x2={pos[b][0]}
              y2={pos[b][1]}
              stroke={known(s, a) && known(s, b) ? "#ce9969" : "#746455"}
              strokeWidth=".45"
              strokeDasharray="1 1"
            />
          ))}
        </svg>
        {Object.entries(sites).map(([k, label]) => {
          const key = k as Site,
            [x, y] = pos[key],
            r = route(s, key);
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
                    : r.minutes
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
      <div className="list">
        {Object.keys(sites).map((k) => {
          const key = k as Site,
            r = route(s, key);
          return s.site === key ? null : (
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
