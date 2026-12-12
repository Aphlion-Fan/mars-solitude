import { Solar, Echo } from "./Instruments";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Map,
  Pause,
  CarFront,
  Footprints,
  Compass,
  X,
  ChevronRight,
} from "lucide-react";
import { display } from "../field/render";
import { newRunner, clamp, wrap, hazards } from "../field/physics";
import { act, day, type WorldState } from "../world";
import { motor, beep } from "../audio";
import {
  got,
  here,
  lab,
  loads,
  mark,
  names,
  notes,
  objective,
  online,
  places,
  poi,
  prompt,
  range,
  recall,
  startTrip,
  tick,
  use,
  watts,
  type Trip,
  type Place,
} from "./sim";
import "./traverse.css";

function Chart({ s, pin }: { s: Trip; pin?: (p: number[]) => void }) {
  const p = here(s),
    [, goal] = objective(s),
    inside = s.foot && lab(p.x, p.z);
  const view = inside ? [-15, -326, 30, 41] : [-150, -360, 300, 410],
    u = inside ? 0.1 : 1;
  return (
    <svg
      className="egChart"
      viewBox={view.join(" ")}
      onClick={(e) => {
        const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(
          e.currentTarget.getScreenCTM()!.inverse(),
        );
        pin?.([clamp(q.x, -121, 121), clamp(-q.y, -32, 342)]);
      }}
    >
      <defs>
        <pattern
          id="gridE"
          width={30 * u}
          height={30 * u}
          patternUnits="userSpaceOnUse"
        >
          <path
            d={inside ? "M3 0H0V3" : "M30 0H0V30"}
            fill="none"
            stroke="#e9ba8638"
            strokeWidth={u}
          />
        </pattern>
      </defs>
      <rect x="-150" y="-360" width="300" height="410" fill="url(#gridE)" />
      {!inside &&
        s.visited.map(([x, z], i) => (
          <circle key={i} cx={x} cy={-z} r={33} fill="#c595611a" />
        ))}
      {hazards.map(([x, z, r]) => (
        <circle key={x + ":" + z} cx={x} cy={-z} r={r + 2} fill="#cf8059" />
      ))}
      <path
        d="M-2 -294H-12V-318H12V-294H2M-12 -308H-2M12 -308H2"
        fill="none"
        stroke="#e1d9c4"
        strokeWidth={u * 3}
      />
      <line
        x1={p.x}
        y1={-p.z}
        x2={goal[0]}
        y2={-goal[1]}
        stroke="#ffb258"
        strokeWidth={u * 2.5}
        strokeDasharray={u * 6}
      />
      {places.map((id) => {
        const [x, z] = poi[id],
          near =
            range(s, poi[id]) < 40 ||
            s.visited.some(([a, b]) => Math.hypot(a - x, b - z) < 40);
        if (
          (["relay", "air", "ice"].includes(id) && !near && !got(s, id)) ||
          (!inside && lab(x, z) && id !== "gate")
        )
          return null;
        return (
          <g
            key={id}
            transform={"translate(" + x + " " + -z + ") scale(" + u + ")"}
          >
            <circle r={8} fill={got(s, id) ? "#7dffe0" : "#ffc683"} />
            {pin && (
              <text textAnchor="middle" y={-14} fill="#fff6e2" fontSize={12}>
                {names[id]}
              </text>
            )}
          </g>
        );
      })}
      {s.foot && <circle cx={s.car.x} cy={-s.car.z} r={u * 9} fill="#95ceff" />}
      <circle
        cx={goal[0]}
        cy={-goal[1]}
        r={u * 13}
        fill="none"
        stroke="#fff"
        strokeWidth={u * 2}
      />
      <path
        transform={
          "translate(" +
          p.x +
          " " +
          -p.z +
          ") rotate(" +
          (p.yaw * 180) / Math.PI +
          ") scale(" +
          u +
          ")"
        }
        d="M0 -15L10 11L0 7L-10 11Z"
        fill="#88ffe6"
        stroke="#15242b"
        strokeWidth="2"
      />
    </svg>
  );
}
type Panel =
  | "intro"
  | "pause"
  | "map"
  | "fail"
  | "finish"
  | "error"
  | "reset"
  | Place
  | "";
const keys: Record<string, string> = {
  KeyW: "up",
  KeyA: "left",
  KeyD: "right",
  KeyS: "down",
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "turnL",
  ArrowRight: "turnR",
  ShiftLeft: "run",
  Space: "jump",
};
function load(key: string): Trip | null {
  try {
    const s = JSON.parse(localStorage.getItem(key) || "null");
    return s &&
      Array.isArray(s.found) &&
      Array.isArray(s.visited) &&
      Number.isFinite(s.car?.x) &&
      Number.isFinite(s.filter)
      ? s
      : null;
  } catch {
    return null;
  }
}
export function Traverse({
  world,
  leave,
  commit,
  sound,
  motion,
}: {
  world?: WorldState;
  leave: () => void;
  commit: (id: string) => void;
  sound: boolean;
  motion: boolean;
}) {
  const key = "egret-v1-" + (world ? "story" : "free");
  const [saved] = useState(() => load(key));
  const state = useRef(saved || startTrip()),
    cv = useRef<HTMLCanvasElement>(null),
    held = useRef(new Set<string>()),
    panel = useRef<Panel>("intro"),
    view = useRef(0);
  const [page, setPage] = useState<Panel>("intro"),
    [, paint] = useState(0),
    [angle, tune] = useState(60),
    [mask, switches] = useState(0),
    [warn, warning] = useState(false);
  const refresh = () => paint((n) => n + 1);
  const audio = useRef<ReturnType<typeof motor> | null>(null);
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(state.current));
    } catch {
      warning(true);
    }
  }
  function show(next: Panel) {
    held.current.clear();
    panel.current = next;
    setPage(next);
    if (next) audio.current?.update(0, false);
    else if (sound && !audio.current) audio.current = motor();
    if (next !== "error") save();
    refresh();
  }
  function interact() {
    const s = state.current;
    const id = use(s);
    if (sound) beep(id ? 840 : 380);
    show(s.done ? "finish" : id || "");
  }
  function play() {
    const s = state.current;
    show(s.done ? "finish" : s.filter <= 0 ? "fail" : "");
  }
  function restart() {
    state.current = startTrip();
    switches(0);
    tune(60);
    view.current = 0;
    play();
  }
  useEffect(() => {
    const canvas = cv.current!;
    let gfx: ReturnType<typeof display>;
    try {
      gfx = display(
        canvas,
        false,
        world ? !day(world.time) : false,
        false,
        motion,
        true,
      );
    } catch {
      show("error");
      return;
    }
    const runner = newRunner();
    let footstep = 0,
      warningAt = 60;
    let raf = 0,
      prev = 0,
      carry = 0,
      last = 0,
      stored = 0,
      idle = false;
    function frame(ms: number) {
      const s = state.current;
      if (!panel.current) {
        carry += Math.min(0.15, (ms - prev) / 1000);
        while (carry >= 1 / 120) {
          tick(s, held.current, 1 / 120);
          carry -= 1 / 120;
        }
        if (
          sound &&
          s.foot &&
          s.seconds > footstep &&
          ["up", "down", "left", "right"].some((k) => held.current.has(k))
        ) {
          beep(78, 0.1);
          footstep = s.seconds + (held.current.has("run") ? 0.31 : 0.52);
        }
        if (s.filter > 60) warningAt = 60;
        if (sound && s.filter < warningAt) {
          beep(950, 0.25);
          warningAt = warningAt > 15 ? warningAt - 15 : warningAt - 3;
        }
        if (s.filter <= 0) show("fail");
        if (ms - last > 85) {
          refresh();
          last = ms;
        }
        if (ms - stored > 3000) {
          save();
          stored = ms;
        }
        audio.current?.update(Math.abs(s.car.v), !s.foot && !panel.current);
      }
      prev = ms;
      if (!idle || !panel.current) gfx.draw(s.car, runner, view.current, s);
      idle = !!panel.current;
      raf = requestAnimationFrame(frame);
    }
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.code,
        p = panel.current;
      if (p) {
        if (
          !e.repeat &&
          (k === "Escape" || (k === "KeyM" && p === "map")) &&
          !(["error", "fail", "finish", "intro", "reset"] as Panel[]).includes(
            p,
          )
        )
          play();
        return;
      }
      if (!state.current.foot && (k === "ArrowLeft" || k === "ArrowRight")) {
        e.preventDefault();
        held.current.add(k === "ArrowLeft" ? "left" : "right");
        return;
      }
      if (keys[k]) {
        e.preventDefault();
        held.current.add(keys[k]);
        return;
      }
      if (e.repeat) return;
      if (k === "Escape") show("pause");
      if (k === "KeyM") show("map");
      if (k === "KeyC") view.current = (view.current + 1) % 3;
      if (k === "KeyE") interact();
      if (k === "KeyR") recall(state.current);
    };
    const up = (e: KeyboardEvent) => {
      held.current.delete(keys[e.code]);
      if (e.code === "ArrowLeft") held.current.delete("left");
      if (e.code === "ArrowRight") held.current.delete("right");
    };
    const pause = () => {
      if (!panel.current) show("pause");
    };
    const lost = () => show("error");
    canvas.addEventListener("webglcontextlost", lost);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", pause);
    window.addEventListener("pagehide", save);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      gfx.dispose();
      audio.current?.close();
      canvas.removeEventListener("webglcontextlost", lost);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", pause);
      window.removeEventListener("pagehide", save);
    };
  }, []);
  const s = state.current,
    p = here(s),
    [goal, g] = objective(s);
  const inside = s.foot && lab(s.x, s.z);
  const direction = wrap(Math.atan2(g[0] - p.x, g[1] - p.z) - p.yaw);
  const cmd =
    "egret:" +
    Number(got(s, "ice")) +
    Number(got(s, "air")) +
    Number(got(s, "relay"));
  const result = world && s.done ? act(world, cmd) : null;
  const heading =
    (
      {
        intro: "白鹭失联",
        pause: "远征暂停",
        reset: "重新出发？",
        map: "勘测图与日志",
        error: "无法启动三维场景",
        finish: "黑匣子已带回基地",
        fail: "滤芯饱和",
      } as Record<string, string>
    )[page] || names[page as Place];
  const log = notes[page as Place];
  const signal = Math.max(0, 100 - Math.abs(angle - 215) * 0.57);
  const close = (
    <button className="secondary" onClick={leave}>
      <X /> {world ? "返回气闸" : "返回主菜单"}
    </button>
  );
  return (
    <div className={"field eg" + (inside ? " egInside" : "")}>
      <canvas
        ref={cv}
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          if (s.foot && e.buttons && !page) {
            s.yaw = wrap(s.yaw + e.movementX * 0.006);
            s.pitch = clamp(s.pitch - e.movementY * 0.005, -1, 1);
          }
        }}
      />
      {!page && (
        <>
          <div className="egTop">
            <section>
              <small>
                EGRET　 /　{inside ? "LAB 04" : s.foot ? "EVA 07" : "MRV 02"}
              </small>
              <strong>
                {got(s, "core")
                  ? "沙尘暴 · 滤芯 " + Math.ceil(s.filter) + " s"
                  : inside
                    ? "白鹭站 · 调查档案"
                    : "北境远征 · 搜寻黑匣子"}
              </strong>
            </section>
            <button onClick={() => show("map")}>
              <Map /> M　地图
            </button>
            <button onClick={() => show("pause")}>
              <Pause /> Esc
            </button>
          </div>
          <div className="egTask">
            {got(s, "core")
              ? s.foot
                ? "走南门回车 · 出站后可按 R"
                : "沿绿灯返回 · 停稳按 E 交付"
              : !got(s, "east") || !got(s, "west")
                ? "熔芯 " +
                  (got(s, "east") ? "✓" : "○") +
                  "　导航数据 " +
                  (got(s, "west") ? "✓" : "○")
                : !inside
                  ? "南门下车 · 沿坡道步行入站"
                  : !got(s, "log")
                    ? "检查右侧值班台"
                    : !got(s, "power")
                      ? "接通西侧配电柜"
                      : "进入北侧档案室"}
          </div>
          <div className="egBearing">
            <ArrowUp style={{ transform: "rotate(" + direction + "rad)" }} />
            {goal}　{Math.round(range(s, g))} m
            <div
              className="egScale"
              style={{ backgroundPositionX: -p.yaw * 96 + "px" }}
            >
              <b>{(Math.round((p.yaw * 180) / Math.PI) + 360) % 360}°</b>
            </div>
          </div>
          <button
            className="egRadar"
            aria-label="展开勘测图"
            onClick={() => show("map")}
          >
            <Chart s={s} />
          </button>
          {s.foot && <div className="egDot" />}
          <div className="egBottom">
            <span>
              {s.foot ? (
                <>
                  <Footprints /> EVA
                </>
              ) : (
                <>
                  <b>{Math.round(Math.abs(s.car.v) * 3.6)}</b> km/h
                  <i
                    className="egMeter"
                    style={{ width: (Math.abs(s.car.v) / 19) * 100 + "%" }}
                  />
                </>
              )}
            </span>
            <section>
              {s.ttl > 0 && <p>{s.notice}</p>}
              <button onClick={interact}>
                <kbd>E</kbd> {prompt(s)}
              </button>
              <small>
                {inside
                  ? "WASD 移动 · 拖动或 ← → 转身 · R 面向出口"
                  : s.foot
                    ? "WASD 移动 · 拖动或 ← → 转身 · Shift 跑 · R 回车内"
                    : "WASD 驾驶 · 空格刹车 · C 视角 · R 对准航点"}
              </small>
            </section>
            <span>
              <b>{String(s.found.length).padStart(2, "0")}</b> / 08　发现
            </span>
          </div>
        </>
      )}
      {page && (
        <div className="egShade">
          <article className={"egCard " + (page === "map" ? "egAtlas" : "")}>
            <small>
              ARES　/　NORTH BASIN　　 {world ? "剧情远征" : "独立远征"}　·　05
            </small>
            <h2>{heading}</h2>
            {warn && <p>无法写入存档，请勿刷新。</p>}
            {(page === "intro" || page === "pause") && (
              <>
                <p>
                  白鹭站断电后，仍在发送你的呼吸声。调查东西两处残留信号，进入北端科考站，带回黑匣子。
                </p>
                <div className="egList">
                  <div>
                    <CarFront /> WASD 驾驶，空格刹停，E 上下车
                  </div>
                  <div>
                    <Footprints /> 拖动转身，靠近橙色菱形按 E 调查
                  </div>
                  <div>
                    <Compass /> M 标航点，R 调整车头或返回车内
                  </div>
                </div>
                <p>
                  {world
                    ? "确认返航后消耗 30 分钟，补给和发现写入首章。"
                    : "独立存档 · 不影响首章。剧情中穿好宇航服可从气闸进入。"}
                </p>
                <button className="primary" onClick={play}>
                  {saved || page === "pause" ? "继续远征" : "出发探索"}
                  <ChevronRight />
                </button>
                {(saved || page === "pause") && (
                  <button className="secondary" onClick={() => show("reset")}>
                    重新开始远征
                  </button>
                )}
                {close}
              </>
            )}
            {page === "error" && (
              <>
                <p>请启用 WebGL 2 和浏览器硬件加速。仍可使用首章地图旅行。</p>
                {close}
              </>
            )}
            {page === "reset" && (
              <>
                <p>只覆盖本次远征的车位、物品与进度。</p>
                <button className="primary" onClick={restart}>
                  确认重新开始
                </button>
                <button className="secondary" onClick={() => show("pause")}>
                  取消
                </button>
              </>
            )}
            {page === "map" && (
              <div className="egColumns">
                <Chart
                  s={s}
                  pin={(q) => {
                    s.pin = q;
                    play();
                  }}
                />
                <section>
                  <b>{inside ? "站内平面图" : "北 ↑　点击地图设置航点"}</b>
                  <p>
                    {p.x < 0 ? "西" : "东"} {Math.round(Math.abs(p.x))}　
                    {p.z < 0 ? "南" : "北"} {Math.round(Math.abs(p.z))}
                    　·　蓝点为车辆
                  </p>
                  {(
                    [
                      "east",
                      "west",
                      "gate",
                      "log",
                      "power",
                      "core",
                      "home",
                    ] as Place[]
                  ).map((id) => (
                    <button
                      key={id}
                      onClick={() => {
                        s.pin = poi[id];
                        play();
                      }}
                    >
                      {got(s, id) ? "✓" : "◇"}　{names[id]}
                      <small>{Math.round(range(s, poi[id]))} m</small>
                    </button>
                  ))}
                  <button
                    className="primary"
                    onClick={() => {
                      s.pin = null;
                      play();
                    }}
                  >
                    恢复任务导航
                  </button>
                  <button className="secondary" onClick={play}>
                    关闭地图
                  </button>
                  <h3>现场记录</h3>
                  {s.found.map((id) => (
                    <p key={id}>
                      {names[id]}　
                      {notes[id] || "黑匣子已封装，返回七号舱停车坪。"}
                    </p>
                  ))}
                  <p>
                    野外可下车按 E 扫描 55
                    米内的物资。沙尘来临后沿薄荷色路灯返回。站内走中央通道穿过隔断。
                  </p>
                </section>
              </div>
            )}
            {page === "east" && !got(s, "east") && (
              <Solar
                finish={() => {
                  mark(s, "east");
                  show("east");
                }}
              />
            )}
            {page === "relay" && !got(s, "relay") && (
              <Echo
                finish={() => {
                  mark(s, "relay");
                  show("relay");
                }}
              />
            )}
            {page === "west" && !got(s, "west") && (
              <>
                <p>
                  旋转天线，找出信号峰值以修复坠毁舱的语音。信号超过 95%
                  即可锁定。
                </p>
                <b>
                  方位 {angle}°　信号 {Math.round(signal)}%
                </b>
                <progress value={signal} max="100" />
                <input
                  aria-label="天线方位"
                  type="range"
                  min="0"
                  max="360"
                  step="5"
                  value={angle}
                  onChange={(e) => tune(+e.target.value)}
                />
                <button
                  className="primary"
                  disabled={signal <= 95}
                  onClick={() => {
                    mark(s, "west");
                    show("west");
                  }}
                >
                  锁定信号
                </button>
              </>
            )}
            {page === "power" && !got(s, "power") && (
              <>
                <p>熔芯已装入。按三份记录调整负载，给黑匣子恢复供电。</p>
                <b>总功率　{watts(mask)} / 17 kW</b>
                {loads.map(([name, n], i) => (
                  <button
                    className="egSwitch"
                    key={name}
                    aria-pressed={!!((mask >> i) & 1)}
                    onClick={() => switches(mask ^ (1 << i))}
                  >
                    {name}　{n} kW{" "}
                    <span>{(mask >> i) & 1 ? "已接入" : "断开"}</span>
                  </button>
                ))}
                <details>
                  <summary>查阅检修要求</summary>
                  冷却泵和存储器必须保持在线。照明、加热互斥。总功率恰好 17 kW。
                </details>
                <button
                  className="primary"
                  disabled={!online(mask)}
                  onClick={() => {
                    mark(s, "power");
                    show("power");
                  }}
                >
                  接通电源
                </button>
              </>
            )}
            {log && got(s, page as Place) && <p>{log}</p>}
            {page === "core" && (
              <>
                <p>
                  风暴前沿已抵达。取出记录器会切断过滤系统。你有 120
                  秒车载滤芯余量，步行消耗更快。穿过隔断，从南门出站。站外按 R
                  回车，再按 R 对准南方停车坪。沿薄荷色路标绕开岩石。
                </p>
                <button
                  className="primary"
                  onClick={() => {
                    mark(s, "core");
                    s.yaw = Math.atan2(-s.x, 308 - s.z);
                    s.pitch = 0;
                    play();
                  }}
                >
                  取出黑匣子，开始返航
                </button>
              </>
            )}
            {places.includes(page as Place) && (
              <button className="secondary" onClick={play}>
                返回探索
              </button>
            )}
            {page === "fail" && (
              <>
                <p>
                  过滤器已被沙尘堵塞。保留全部调查结果，从科考站外重新返航。
                </p>
                <button
                  className="primary"
                  onClick={() => {
                    s.filter = 120;
                    s.storm = 0;
                    s.attempt++;
                    s.foot = false;
                    s.pin = null;
                    s.car = { ...startTrip().car, z: 283, yaw: Math.PI };
                    play();
                  }}
                >
                  重试返航
                </button>
                {close}
              </>
            )}
            {page === "finish" && (
              <>
                <p>
                  {got(s, "relay")
                    ? "录音里的咳嗽又响了一次。我终于记起来，是我让中继器重复播放，给撤离的队友多争取一次搜救。"
                    : "我把黑匣子接到终端。每隔四十一秒，同一段呼吸就会再次传来。坠毁舱留下的坐标，还值得再去一趟。"}
                </p>
                <p>
                  探索 {Math.ceil(s.seconds / 60)} 分钟　·　发现{" "}
                  {s.found.length}/8　·　返航重试 {s.attempt} 次
                </p>
                <p>
                  回收黑匣子 {got(s, "ice") ? " · 饮用水" : ""}
                  {got(s, "air") ? " · 氧气" : ""}
                  {got(s, "relay") ? " · 工牌" : ""}
                </p>
                {result && world ? (
                  <>
                    <p>
                      耗时 30 分钟　氧气 {world.oxygen} → {result.oxygen}　电力{" "}
                      {world.energy} → {result.energy}。各物资仅首次回收发放。
                      {result.end === "C"
                        ? "警告：资源不足，确认将导致任务终止。"
                        : ""}
                    </p>
                    <button
                      className="primary"
                      onClick={() => {
                        try {
                          localStorage.removeItem(key);
                        } catch {}
                        commit(cmd);
                      }}
                    >
                      确认入库
                    </button>
                    {close}
                  </>
                ) : (
                  <>
                    <button className="primary" onClick={leave}>
                      完成远征
                    </button>
                    <button className="secondary" onClick={restart}>
                      再探索一次
                    </button>
                  </>
                )}
              </>
            )}
          </article>
        </div>
      )}
    </div>
  );
}
