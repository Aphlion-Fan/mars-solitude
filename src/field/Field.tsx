import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  ArrowRight,
  ArrowLeft,
  ArrowDown,
  Flag,
  Pause,
  RotateCcw,
  Camera,
  Play,
  X,
  Compass,
} from "lucide-react";
import { act, has, sites, dust, day, type WorldState } from "../world";
import { beep, motor } from "../audio";
import { display } from "./render";
import { challenges, destination } from "./mission";
import {
  newCar,
  newRunner,
  driveTick,
  runnerTick,
  recover,
  respawn,
  stations,
  bearing,
  dist,
  count,
  clamp,
  hazards,
  type Mode,
  type Car,
} from "./physics";
import "./field.css";

function Radar({ car, aim }: { car: Car; aim: (i: number) => void }) {
  return (
    <div className="radar" aria-label="测站导航">
      <svg viewBox="-142 -360 284 410" preserveAspectRatio="none">
        {hazards.map(([x, z, r]) => (
          <circle key={z} cx={x} cy={-z} r={r + 2} fill="#a98b72" />
        ))}
        <line
          x1={car.x}
          y1={-car.z}
          x2={stations[car.target][0]}
          y2={-stations[car.target][1]}
          stroke="#ffdc99"
          strokeWidth="2"
          strokeDasharray="7 6"
        />
        <path
          transform={
            "translate(" +
            car.x +
            " " +
            -car.z +
            ") rotate(" +
            (car.yaw * 180) / Math.PI +
            ")"
          }
          d="M0 -18 L12 13 0 8 -12 13Z"
          fill="#fff"
          stroke="#21180f"
          strokeWidth="2"
        />
      </svg>
      {stations.map(([x, z], i) => (
        <button
          key={i}
          aria-label={i === 4 ? "定位终点" : "定位测站 " + (i + 1)}
          className={
            (car.found & (1 << i) ? "visited " : "") +
            (car.target === i ? "tracked" : "")
          }
          style={{
            left: (100 * (142 + x)) / 284 + "%",
            top: (100 * (360 - z)) / 410 + "%",
          }}
          onClick={() => aim(i)}
        >
          {i === 4 ? "◆" : i + 1}
        </button>
      ))}
    </div>
  );
}
const binds: Record<string, string> = {
  KeyW: "up",
  ArrowUp: "up",
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
  KeyS: "down",
  ArrowDown: "down",
  Space: "jump",
};
type Status = "ready" | "active" | "paused" | "finish" | "unsupported";
export function Field({
  mode,
  s,
  sound,
  motion,
  leave,
  commit,
}: {
  mode: Mode;
  s?: WorldState;
  sound: boolean;
  motion: boolean;
  leave: () => void;
  commit: (id: string) => void;
}) {
  const ridge = mode === "ridge",
    task = challenges[mode];
  const canvas = useRef<HTMLCanvasElement>(null);
  const car = useRef(newCar()),
    runner = useRef(newRunner());
  const keys = useRef(new Set<string>()),
    view = useRef(0);
  const state = useRef<Status>("ready");
  const [status, show] = useState<Status>("ready");
  const [, refresh] = useState(0);
  const [mounted, ready] = useState(false);
  const [best, setBest] = useState(() => {
    try {
      return Number(localStorage.getItem("best-" + mode));
    } catch {
      return 0;
    }
  });
  const bestTime = useRef(best);
  const audio = useRef<ReturnType<typeof motor> | null>(null);
  function phase(next: Status) {
    if (sound && next === "active" && !audio.current) audio.current = motor();
    if (next !== "active") audio.current?.update(0, false);

    keys.current.clear();
    state.current = next;
    show(next);
    if (next === "active") canvas.current?.focus();
  }
  function reset() {
    car.current = newCar();
    runner.current = newRunner();
    view.current = 0;
    phase("active");
  }
  function press(k: string) {
    if (k === "pause") {
      if (state.current === "active") phase("paused");
      else if (state.current === "paused") phase("active");
      return;
    }
    if (state.current !== "active") return;
    if (k === "reset") {
      canvas.current?.focus();
      if (ridge) respawn(runner.current);
      else recover(car.current);
      return;
    }
    if (k === "camera") {
      canvas.current?.focus();
      view.current = (view.current + 1) % 3;
      return;
    }
    if (k === "jump" && ridge && !keys.current.has(k)) {
      runner.current.queued = 0.11;
      if (sound) beep(runner.current.ground === -1 ? 590 : 390, 0.12);
    }
    keys.current.add(k);
  }
  useEffect(() => {
    const el = canvas.current!;
    let engine: ReturnType<typeof display>;
    try {
      engine = display(
        el,
        ridge,
        !!s && !day(s.time),
        !!s && dust(s.time),
        motion,
      );
    } catch (e) {
      console.error(e);
      phase("unsupported");
      return;
    }
    let animation = 0,
      last = 0,
      uiTime = 0,
      acc = 0,
      redraw = true;
    function frame(now: number) {
      const c = car.current,
        r = runner.current,
        unit = ridge ? r : c;
      const delta = last ? clamp((now - last) / 1000, 0, 0.125) : 0;
      last = now;
      if (state.current === "active") {
        const previous = unit.found,
          oldGround = r.ground,
          oldHits = c.hits;
        acc += delta;
        while (acc >= 1 / 120) {
          if (ridge) runnerTick(r, keys.current, 1 / 120);
          else driveTick(c, keys.current, 1 / 120);
          acc -= 1 / 120;
        }
        if (sound && ridge && oldGround < 0 && r.ground >= 0) beep(118, 0.14);
        if (sound && !ridge && oldHits !== c.hits) beep(86, 0.21);
        if (!ridge) audio.current?.update(Math.abs(c.v), true);
        if (previous !== unit.found && sound) beep(895, 0.26);
        if (unit.done) {
          if (sound) beep(1060, 0.55);
          phase("finish");
          if (!bestTime.current || unit.elapsed < bestTime.current) {
            bestTime.current = unit.elapsed;
            setBest(unit.elapsed);
            try {
              localStorage.setItem("best-" + mode, String(unit.elapsed));
            } catch {}
          }
        }
        redraw = true;
        if (now - uiTime > 65 || unit.done) {
          refresh((v) => v + 1);
          uiTime = now;
        }
      }
      if (redraw) {
        engine.draw(c, r, view.current);
        redraw = false;
        ready(true);
      }
      animation = requestAnimationFrame(frame);
    }
    const down = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.code === "Escape") {
        e.preventDefault();
        if (!e.repeat) {
          if (state.current === "ready" || state.current === "unsupported")
            leave();
          else press("pause");
        }
        return;
      }
      if (state.current !== "active") return;
      const k =
        binds[e.code] ??
        ({ KeyC: "camera", KeyR: "reset" } as Record<string, string>)[e.code];
      if (!k) return;
      if (
        e.code === "Space" &&
        e.target instanceof HTMLButtonElement &&
        e.target.matches(":focus-visible")
      )
        return;
      e.preventDefault();
      if (!e.repeat) press(k);
    };
    const up = (e: KeyboardEvent) => keys.current.delete(binds[e.code]);
    const blur = () => {
      if (state.current === "active") phase("paused");
    };
    const redrawFrame = () => {
      redraw = true;
    };
    const lost = (e: Event) => {
      e.preventDefault();
      phase("unsupported");
    };
    window.addEventListener("resize", redrawFrame);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    el.addEventListener("webglcontextlost", lost);
    animation = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(animation);
      audio.current?.close();
      engine.dispose();
      window.removeEventListener("resize", redrawFrame);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      el.removeEventListener("webglcontextlost", lost);
    };
  }, []);
  const c = car.current,
    r = runner.current,
    u = ridge ? r : c;
  const total = count(u.found),
    live = status === "active";
  const end = s && destination(mode, s.site);
  const command = "field:" + mode + ":" + (ridge ? total : Math.max(2, total));
  const after = !live && s && end ? act(s, command) : null;
  const fatal = after?.end === "C";
  const target = c.target === 4 ? "停靠区" : "测站 0" + (c.target + 1);
  const direction = bearing(c);
  const far = dist(c.x, c.z, stations[c.target]);
  const summary = ridge ? r.falls + " 次跌落" : c.hits + " 次碰撞";
  const label = ridge ? "样本" : "测站";
  const hint = ridge
    ? r.x < 5
      ? "向右跑，到边缘按空格起跳"
      : r.x > 116
        ? "继续向右，抵达终点旗"
        : [
              [27, 39],
              [55, 67],
              [85, 98],
            ].some(([a, b]) => r.x >= a && r.x < b)
          ? "宽裂谷 · 跳到最高点再按空格喷推"
          : "短跳即可 · 松开方向键可以减速"
    : c.found === 0 && c.z < 9
      ? "按住 W 加速，穿过第一对橙色标杆"
      : far < 16 && c.target === 4
        ? "进入绿色标杆之间，按空格刹停"
        : Math.abs(direction) > 0.25
          ? (direction > 0 ? "向右转" : "向左转") + " · 让箭头朝上"
          : "沿箭头前进 · 留意路面岩石";
  function pad(key: string, icon: React.ReactNode, name: string) {
    return (
      <button
        aria-label={name}
        className={keys.current.has(key) ? "held" : ""}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          press(key);
        }}
        onLostPointerCapture={() => keys.current.delete(key)}
        onPointerUp={() => keys.current.delete(key)}
        onPointerCancel={() => keys.current.delete(key)}
      >
        {icon}
      </button>
    );
  }
  return (
    <div className="field">
      <canvas ref={canvas} tabIndex={-1} aria-label={task.title} />
      <div className="fieldTop">
        <div className="fieldTitle">
          <Flag />
          <div>
            <small>
              {s ? "实地任务" : "训练模式"}　 /　{task.id}
            </small>
            {task.title}
            {end ? "　→　" + sites[end] : ""}
          </div>
        </div>
        <div className="fieldStats">
          {label}　{total} / 4　　{u.elapsed.toFixed(1)} s
        </div>
        {live ? (
          <>
            <button aria-label="复位" onClick={() => press("reset")}>
              <RotateCcw /> R
            </button>
            {!ridge && (
              <button aria-label="切换视角" onClick={() => press("camera")}>
                <Camera /> C
              </button>
            )}
            <button aria-label="暂停挑战" onClick={() => press("pause")}>
              <Pause />
            </button>
          </>
        ) : (
          <button aria-label="离开挑战" onClick={leave}>
            <X />
          </button>
        )}
      </div>
      {live && (
        <>
          <div className="waypoint">
            {ridge ? (
              <>
                <span>
                  东脊　{Math.round(100 * clamp((r.x - 2) / 118, 0, 1))}%
                </span>
                <span>{r.boost ? "喷推可用" : "落地充能"}</span>
              </>
            ) : (
              <>
                <ArrowUp
                  style={{ transform: "rotate(" + direction + "rad)" }}
                />
                {target}　{Math.round(far)} m
              </>
            )}
          </div>
          {!ridge && (
            <>
              <Radar
                car={c}
                aim={(i) => {
                  c.target = i;
                  canvas.current?.focus();
                }}
              />
              <div className="speed">
                {Math.round(Math.abs(c.v) * 3.6)}{" "}
                <small>km/h　{c.v < 0 ? "R" : "D"}</small>
              </div>
            </>
          )}
          <div className="tip">
            {u.notice > 0 ? u.hint : hint}
            <small>
              {ridge
                ? "A / D 移动　空格 跳跃 · 喷推"
                : "W / S 前进 · 倒车　A / D 转向　空格 刹车"}
            </small>
          </div>
          <div className="pad steer">
            {pad("left", <ArrowLeft />, "左")}
            {pad("right", <ArrowRight />, "右")}
          </div>
          <div className="pad throttle">
            {!ridge && pad("down", <ArrowDown />, "倒车")}
            {pad("jump", ridge ? "跳跃" : "刹车", ridge ? "跳跃" : "刹车")}
            {!ridge && pad("up", <ArrowUp />, "加速")}
          </div>
        </>
      )}
      {!live && (
        <div className="fieldCover">
          <div className="brief">
            <div className="eyebrow">
              <Compass />
              {s ? "现场行动" : "自由练习　/　不会覆盖存档"}
            </div>
            <h2>
              {status === "unsupported"
                ? "无法启动 3D 场景"
                : status === "finish"
                  ? "已抵达终点"
                  : status === "paused"
                    ? "行动暂停"
                    : task.title}
            </h2>
            {status === "unsupported" ? (
              <p>
                请使用支持 WebGL 2
                的浏览器并打开硬件加速。主线仍可通过地图步行完成。
              </p>
            ) : (
              <>
                {status === "finish" ? (
                  <>
                    <p>
                      用时 {u.elapsed.toFixed(1)} 秒　·　{summary}　·　{label}{" "}
                      {total}/4
                    </p>
                    <p>{total === 4 ? "全部收集完成！" : task.reward}</p>
                  </>
                ) : (
                  <>
                    <p>{task.goal}</p>
                    <div className="binding">
                      {task.control}
                      <br />R 返回安全点　Esc 暂停
                    </div>
                    <p>
                      {ridge
                        ? "落地会重新充能。宽裂谷需要连续两次起跳。"
                        : "小地图上点选目标，箭头朝上时直行。避开巨石。"}
                      {task.reward}
                    </p>
                  </>
                )}
                {after && s ? (
                  <div className="binding">
                    {sites[s.site]} →{" "}
                    {sites[after.site === s.site ? end! : after.site]}　
                    {after.time - s.time} 分钟
                    <br />
                    氧气 {s.oxygen} → {after.oxygen}　电力 {s.energy} →{" "}
                    {after.energy}　水 {after.water.toFixed(2)} L
                    {fatal ? (
                      <div className="warn">余量不足，请先返回补给。</div>
                    ) : (
                      <small>
                        {has(s, ridge ? "ridgePower" : "surveyGas")
                          ? "本次任务的首通物资已领取。"
                          : "抵达并确认后才扣除资源，途中退出不消耗。"}
                      </small>
                    )}
                  </div>
                ) : (
                  <small>
                    {best ? "个人最快　" + best.toFixed(1) + " 秒　·　" : ""}
                    主线入口　{task.origin}
                  </small>
                )}
                {status === "finish" ? (
                  <>
                    {s && (
                      <button
                        className="primary"
                        disabled={fatal}
                        onClick={() => commit(command)}
                      >
                        完成任务，前往{end && sites[end]}
                        <ArrowRight />
                      </button>
                    )}
                    <button
                      className={s ? "secondary" : "primary"}
                      onClick={reset}
                    >
                      再挑战一次 <RotateCcw />
                    </button>
                  </>
                ) : (
                  <button
                    className="primary"
                    disabled={!mounted || fatal}
                    onClick={() => phase("active")}
                  >
                    {!mounted
                      ? "正在构建地形…"
                      : status === "paused"
                        ? "继续行动"
                        : ridge
                          ? "开始穿越"
                          : "启动火星车"}
                    <Play />
                  </button>
                )}
              </>
            )}
            <button className="leave" onClick={leave}>
              {s ? "返回现场" : "返回主菜单"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
