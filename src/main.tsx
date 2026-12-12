import { Traverse } from "./traverse/Traverse";
import { Briefing } from "./field/Briefing";
import { Field } from "./field/Field";
import type { Mode } from "./field/physics";
import { CarFront, Mountain, Compass } from "lucide-react";
import { Planner, Debrief } from "./routes";
import { Optics } from "./optics-panel";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  Map,
  BookOpen,
  Backpack,
  Settings2,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  ChevronLeft,
  X,
  TriangleAlert,
  Droplet,
  Wind,
  Zap,
  Radio,
  Orbit,
  Scan,
  Pause,
  Check,
} from "lucide-react";
import "@fontsource/barlow-condensed/600.css";
import "./style.css";
import {
  initial,
  act,
  actions,
  check,
  has,
  fixed,
  supply,
  day,
  dust,
  base,
  sites,
  record,
  clock,
  type Site,
} from "./world";
import { useGame } from "./save";
import { MapPanel } from "./map";
import { sound, beep } from "./audio";
import archiveText from "./archive.json";
const archive: Record<string, string> = archiveText;
import { Guide, guide, TravelNote } from "./guide";
import { Switchboard, Tuner } from "./console";
import { phaseFor } from "./instruments";
import { Trail, Knock } from "./trail";
import { fixes } from "./bearings";
import scenes from "./scenes.json";

type Scene = keyof typeof scenes;
const keys = Object.keys(scenes);
const files = ["hero", "opened", "survey", ...keys];
const art = (id: string) =>
  document.getElementById("art-" + id)?.textContent ?? "./art/" + id + ".webp";
const fmt = (v: number) => Number(v.toFixed(2));
const labels: Record<string, string> = {
  optics: "山脊相机 · 撤离影像",
  trail: "寻踪 · 第六个信号",
  knock: "回应信标",
  board: "布设回路",
  tuner: "手动调频",
  freq: "频道旋钮",
  uplink: "上行链路",
  guide: "任务指引",
  routes: "比较路线",
  map: "区域地图",
  bag: "随身背包",
  journal: "任务日志",
  settings: "系统设置",
  pause: "任务暂停",
  terminal: "能源控制终端",
  new: "开始新游戏",
  confirm: "确认行动",
  end: "章节记录",
  help: "操作指南",
  list: "场景热点",
};
const prefs = {
  guidance: true,
  sound: true,
  motion: !matchMedia("(prefers-reduced-motion: reduce)").matches,
  large: false,
  captions: true,
};
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      aria-label={title}
    >
      <article>
        <header>
          <h2>{title}</h2>
          <button aria-label="关闭" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </article>
    </dialog>
  );
}

function App() {
  const { ready, data, start, load, run, retry, error } = useGame();
  const s = data?.current ?? initial();
  const [mode, changeMode] = useState<Mode | "egret" | null>(null);
  const [playing, play] = useState(false),
    [detail, zoom] = useState<Scene | null>(null);
  const [stack, setStack] = useState<string[]>([]),
    [pending, plan] = useState(""),
    [last, tell] = useState("");
  const [count, setCount] = useState(0),
    [failed, fail] = useState(false);
  const [full, setFull] = useState(!!document.fullscreenElement);
  const [opt, set] = useState<typeof prefs>(() => {
    try {
      return {
        ...prefs,
        ...JSON.parse(localStorage.getItem("mars-options") || "{}"),
      };
    } catch {
      return prefs;
    }
  });
  const page = stack.at(-1) || "";
  const open = (name: string) => setStack((a) => [...a, name]);
  const back = () => setStack((a) => a.slice(0, -1));
  const toggle = (k: keyof typeof prefs) => {
    const v = { ...opt, [k]: !opt[k] };
    set(v);
    try {
      localStorage.setItem("mars-options", JSON.stringify(v));
    } catch {
      /* Session-only preferences */
    }
  };
  const scene = detail || s.site;
  const step = guide(s, scene);
  const [code, name, spots] = scenes[scene] as [
    string,
    string,
    [string, number, number, string][],
  ];
  const done = (id: string) => has(s, id);
  const weather = dust(s.time) ? "沙尘" : day(s.time) ? "晴朗" : "夜间";
  const low = s.energy <= 20 || s.oxygen <= 25 || s.water <= 1;
  const title = playing ? name : "火星：孤境";
  const terminal = page === "terminal";
  const isDead = s.end === "C";
  const loaded = ready && count === files.length;
  useEffect(() => {
    load();
    files.forEach((id) => {
      const img = new Image();
      img.src = art(id);
      img
        .decode()
        .then(() => setCount((n) => n + 1))
        .catch(() => fail(true));
    });
    document.onfullscreenchange = () => setFull(!!document.fullscreenElement);
  }, []);
  useEffect(
    () => sound(playing && !mode && opt.sound, s.site),
    [playing, mode, opt.sound, s.site],
  );
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (mode || page || !playing || e.ctrlKey || e.metaKey || e.altKey)
        return;
      if (e.key === "Escape") {
        if (detail) {
          zoom(null);
          tell("return");
        } else open("pause");
      }
      const panel = (
        {
          t: "trail",
          g: "guide",
          m: "map",
          j: "journal",
          i: "bag",
          h: "list",
        } as Record<string, string>
      )[e.key.toLowerCase()];
      if (panel && !isDead) open(panel);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [mode, page, playing, detail, isDead]);
  function enter(fresh: boolean) {
    if (fresh) {
      start();
      try {
        localStorage.removeItem("egret-v1-story");
      } catch {}
    }
    play(true);
    zoom(null);
    tell(!fresh && s.history.length > 1 ? "return" : "");
    setStack(!fresh && s.end ? ["end"] : []);
    if (opt.sound) setTimeout(() => beep(350, 0.42), 120);
  }
  function execute(id: string) {
    const next = act(s, id);
    run(id);
    if (opt.sound) {
      beep(next.energy <= 20 ? 220 : 640, 0.2);
      if (["gen", "eco", "full", "bridge", "align"].includes(id))
        setTimeout(() => beep(135, 0.12), 85);
    }
    const moved =
      id.startsWith("field:") || id.startsWith("@") || id.startsWith("trip:");
    if (moved) zoom(null);
    const triggered = next.history.slice(s.history.length);
    const newEvent = triggered.at(-1);
    tell(newEvent || (moved ? "return" : id));
    setStack(next.end !== s.end ? ["end"] : []);
  }
  function choose(id: string) {
    if (id === "rally" || id === "ridge" || id === "egret") {
      setStack([]);
      changeMode(id);
      return;
    }
    if (id.startsWith("trip:")) {
      plan(id);
      open("confirm");
      return;
    }
    if (id.startsWith("plot/")) {
      execute(id);
      return;
    }
    if (id === "relay" && !check(s, id)) {
      open("knock");
      return;
    }
    if (keys.includes(id)) {
      zoom(id as Scene);
      tell("");
      setStack([]);
      return;
    }
    if (!actions[id] && !id.startsWith("@")) {
      open(id);
      return;
    }
    if (check(s, id)) {
      if (done(id)) open("read" + id);
      return;
    }
    if (
      id.startsWith("@") ||
      actions[id][2] ||
      ["gen", "drink", "air", "discharge"].includes(id)
    ) {
      plan(id);
      open(
        id === "tune"
          ? "tuner"
          : ["bridge", "full"].includes(id)
            ? "board"
            : "confirm",
      );
    } else execute(id);
  }
  const action = (id: string, label?: string) => {
    const reason = check(s, id),
      a = actions[id];
    return (
      <button
        key={id}
        disabled={!!reason && !done(id)}
        onClick={() => choose(id)}
      >
        {label || a?.[1] || labels[id]}
        <small>
          {done(id) ? "重读" : reason || (a?.[2] ? a[2] + " 分钟" : "↗")}
        </small>
      </button>
    );
  };
  const tips: Record<string, string> = {
    lock: done("suit")
      ? "气密检查完成。地图通往首章各站。选择「白鹭远征」可驾驶火星车前往北境，找回失联科考站的黑匣子。"
      : "先穿戴左侧的宇航服。离开气闸后，每十分钟消耗 2 单位氧气，制氧机无法为我补给。",
    box: fixed(s)
      ? "线路已锁定。可经地图前往通信站。"
      : "检查接头后选择接法。重接主路需一枚连接器，晴天输出 4。旁路无需零件，输出 3。本次选择不可更改。",
    cab: "从右侧储物柜取备用件。可以读取上次航迹，也可以直接启动火星车，自行寻找补给点。",
    radio: done("tune")
      ? "载波锁定。选择给地球的最后一段话。"
      : "从右侧旋钮进入手动调频。近距回声可以测相位，站外维护记录写着频道编号。",
    pressure:
      "内外压差稳定。气闸的联锁灯从黄转白。穿好宇航服后就能打开地图出发。",
    panel:
      "晴天每十分钟发电 " +
      (done("bridge") ? 3 : 4) +
      "。当前入网 " +
      supply(s) +
      "。" +
      (fixed(s) ? "线路已接通。" : "需要先检修接线箱。"),
    power:
      "备用电池" +
      (done("cell") ? "已转接至基地。" : "仍有 24 单位，车外后侧可转接。"),
    return: step.why,
    gen: "制氧机已" + (s.generator ? "启动。" : "关闭。注意氧气余量。"),
    drink: "饮用了一瓶水。喉咙终于不再发疼。",
    air: "换上备用氧气罐。面罩上的雾气散开了。",
    wait: "三十分钟过去了。腕表上的秒针还在走。",
    rest: "一小时过去了。做了个关于下雨的梦。",
  };
  const choices: Record<string, string[]> = {
    canyon: ["drone", "tracks", "relay", "salvage"],
    hab: ["terminal", "lock", "log", "pack"],
    solar: ["box", "ridge", "tool", "panel"],
    rover: ["rally", "cab", "cell", "optics"],
    comms: ["align", "radio", "note", "ridge"],
    depot: ["cargo", "tape", "spare", "rally"],
    lock: done("suit") ? ["suit", "map", "egret"] : ["suit", "map"],
    cab: ["part", "drive", "rally"],
    box: ["inspect", "full", "bridge"],
    radio: done("tune") ? ["send", "voice"] : ["local", "tune"],
  };
  const names: Record<string, string> = {
    ridge: "东脊跑酷",
    rally: "驾驶火星车",
    egret: "白鹭远征",
    optics: "回放山脊相机",
    lock: "进入气闸",
    box: "打开接线箱",
    cab: "进入驾驶舱",
    radio: "操作接收器",
    panel: "查看光伏板",
  };
  const info = record(
    last ||
      (!detail && s.site === "hab" && !done("diag") && !done("suit")
        ? "start"
        : ""),
  );
  const msg =
    last === "local"
      ? "近距回波测得相位补偿值 0" +
        phaseFor(done("full")) +
        "。记下这个数字，用它对齐远程波形。"
      : info?.[2] || tips[last] || tips[scene] || tips.return;
  const alert =
    (scene === "hab" && !fixed(s)) ||
    (scene === "box" && !fixed(s)) ||
    (scene === "radio" && !done("tune"));

  const heading = info?.[1] || name;
  const warnings = [
    s.energy === 0 ? "电力耗尽 · 设备停机" : s.energy <= 20 ? "电力偏低" : "",
    s.oxygen <= 25 ? "氧气危急" : "",
    s.water <= 1 ? "水量危急" : "",
  ]
    .filter(Boolean)
    .join(" / ");
  const caption =
    s.site === "hab"
      ? s.energy
        ? "通风机低鸣"
        : "备用风扇低鸣"
      : s.site === "comms"
        ? "无线电杂音"
        : "面罩内的呼吸声";
  const controls = (
    <>
      <button
        aria-label={opt.sound ? "静音" : "启用声音"}
        onClick={() => toggle("sound")}
      >
        {opt.sound ? <Volume2 /> : <VolumeX />}
      </button>
      <button
        aria-label="全屏"
        onClick={() =>
          full
            ? document.exitFullscreen()
            : document.documentElement.requestFullscreen()
        }
      >
        {full ? <Minimize /> : <Maximize />}
      </button>
      <button aria-label="系统设置" onClick={() => open("settings")}>
        <Settings2 />
      </button>
    </>
  );
  const brand = (
    <div className="brand">
      <Orbit />
      <div>
        ARES <b>V</b>
        <small>EXPLORATION PROGRAM</small>
      </div>
    </div>
  );
  function panel() {
    if (page === "optics")
      return (
        <Optics
          s={s}
          image={art("survey")}
          capture={(cmd) => {
            run(cmd);
            if (opt.sound) beep(820, 0.17);
          }}
        />
      );
    if (page === "trail") return <Trail s={s} choose={choose} />;
    if (page === "knock")
      return (
        <Knock
          s={s}
          sound={opt.sound}
          signal={(cmd) => {
            plan(cmd);
            open("confirm");
          }}
        />
      );
    if (page === "guide")
      return (
        <Guide
          s={s}
          scene={scene}
          go={(id) => {
            setStack([]);
            if (id === "cell" && detail) {
              zoom(null);
              tell("return");
              return;
            }
            if (
              ["map", "terminal", "journal", "bag", "freq", "uplink"].includes(
                id,
              )
            ) {
              setStack([id]);
              return;
            }
            if (keys.includes(id)) {
              choose(id);
              return;
            }
            if (!spots.some((x) => x[3] === id)) zoom(null);
            requestAnimationFrame(() =>
              document
                .querySelector<HTMLButtonElement>('[data-spot="' + id + '"]')
                ?.focus(),
            );
          }}
        />
      );
    if (page === "settings")
      return (
        <div className="list">
          {(Object.keys(prefs) as (keyof typeof prefs)[]).map((k) => (
            <button key={k} onClick={() => toggle(k)}>
              {
                {
                  guidance: "推荐热点标记",
                  sound: "环境音与提示音",
                  large: "大号文字",
                  captions: "环境音字幕",
                  motion: "场景动态效果",
                }[k]
              }
              <span>{opt[k] ? "开启" : "关闭"}</span>
            </button>
          ))}
          <button onClick={() => open("help")}>
            操作指南 <ArrowRight />
          </button>
        </div>
      );
    if (page === "help")
      return (
        <>
          <Briefing
            practice={
              !playing
                ? (m) => {
                    setStack([]);
                    changeMode(m);
                  }
                : undefined
            }
          />
          <p>
            点击场景内的圆点，或使用底部行动栏。Tab 切换焦点，Enter 确认。Esc
            逐层返回或暂停。
          </p>
          <p>点击「寻踪」或按 T 追查未知信号。任意两条方位记录就够了。</p>
          <p>
            火星车 ⇄ 补给点　接通两座测站，驶入绿色终点刹停。太阳能阵列 ⇄
            通信站　跳过裂谷，在空中再次按跳跃喷推。也可走地图路线。
          </p>
          <p>G 任务指引　M 地图　J 日志　I 背包　H 热点列表</p>
          <p>
            阅读不耗时。每十分钟耗氧 1，户外耗 2。制氧机耗电 1，仅在舱内补氧
            2。每小时耗水 0.2 L。水或氧气耗尽后可从安全存档重试。
          </p>
          <p>进度保存在本浏览器。首章目标是恢复供电，向地球发出信号。</p>
        </>
      );
    if (page === "pause")
      return (
        <div className="list">
          <button onClick={back}>继续游戏</button>
          <button onClick={() => open("settings")}>系统设置</button>
          <button
            onClick={() => {
              play(false);
              setStack([]);
            }}
          >
            返回主菜单
          </button>
        </div>
      );
    if (page === "new")
      return (
        <>
          <p>这将覆盖本地进度和已读档案。</p>
          <button className="primary" onClick={() => enter(true)}>
            确认重新开始
          </button>
        </>
      );
    if (page === "routes") return <Planner s={s} go={choose} />;
    if (page === "map") return <MapPanel s={s} go={choose} />;
    if (page === "list")
      return (
        <div className="list">
          {spots.map(([n, , , id]) => (
            <button
              key={n}
              onClick={() => {
                setStack([]);
                if (check(s, id) && actions[id] && !done(id)) open("hint" + id);
                else choose(id);
              }}
            >
              {n}
              <ArrowRight />
            </button>
          ))}
        </div>
      );
    if (page === "journal")
      return (
        <>
          {s.letter && <p>{s.letter}</p>}
          {["hab", "rover"].includes(s.site) && !isDead && (
            <div className="list">
              <button onClick={() => open("optics")}>
                回放山脊相机 <ArrowRight />
              </button>
            </div>
          )}
          {data?.archive
            .slice()
            .reverse()
            .map((k) => (
              <details key={k}>
                <summary>
                  {record(k)[1]}{" "}
                  <small>{done(k) ? clock(s.stamps[k]) : "历史档案"}</small>
                </summary>
                <p>{record(k)[2]}</p>
                <p>{archive[k]}</p>
              </details>
            ))}
        </>
      );
    if (page.startsWith("read"))
      return (
        <>
          <p>{record(page.slice(4))[2]}</p>
          <p>{archive[page.slice(4)]}</p>
        </>
      );
    if (page.startsWith("hint")) return <p>{check(s, page.slice(4))}</p>;
    if (page === "bag")
      return (
        <>
          <p>
            宇航服　{done("suit") ? "气密正常" : "未穿戴"}　 /　连接器 ×{" "}
            {Number(done("part") && !done("full"))}
          </p>
          <p>
            水瓶 × {s.bottles}　 /　氧气罐 × {s.tanks}
          </p>
          <div className="list">
            {done("salvage") && !done("discharge") && action("discharge")}
            {action("air")}
            {action("drink")}
            {action("wait")}
            {s.site === "hab" && action("rest")}
          </div>
        </>
      );
    if (terminal)
      return (
        <>
          <p>
            每 10 分钟　太阳能 +{supply(s)}　基础 −{base(s)}　制氧 −
            {Number(s.generator)}
          </p>
          <p>
            {!fixed(s)
              ? "回流异常 · 请检查舱外接线箱"
              : done("full")
                ? "主路正常"
                : "旁路运行"}
            　/　制氧机{s.generator ? "运行" : "停机"}
          </p>
          <div className="list">
            {action("diag")}
            <button onClick={() => open("optics")}>
              回放山脊相机 <ArrowRight />
            </button>
            {action("plan")}
            {action("eco")}
            {action("gen", s.generator ? "关闭制氧机" : "启动制氧机")}
          </div>
        </>
      );
    const adjust = (cmd: string) => {
      run(cmd);
      if (opt.sound) beep(240 + Number(cmd.split("/")[1]) * 36, 0.05);
    };
    if (page === "board")
      return (
        <Switchboard
          s={s}
          main={pending === "full"}
          run={adjust}
          submit={() => open("confirm")}
        />
      );
    if (page === "tuner")
      return <Tuner s={s} run={adjust} submit={() => open("confirm")} />;
    if (page === "confirm") {
      const n = act(s, pending),
        fatal = n.end === "C",
        trip = pending.startsWith("trip:"),
        move = pending.startsWith("@") || trip;
      return (
        <>
          <h3>
            {move
              ? "前往" +
                sites[n.site === s.site ? (pending.slice(1) as Site) : n.site]
              : actions[pending.startsWith("knock/") ? "relay" : pending][1]}
            　·　{n.time - s.time} 分钟
          </h3>
          <p>
            {clock(s.time)} → {clock(n.time)}
          </p>
          <div className="preview">
            {[
              ["氧气", s.oxygen, n.oxygen],
              ["电力", s.energy, n.energy],
              ["水 / L", s.water, n.water],
            ].map(([k, a, b]) => (
              <div key={k}>
                {k}
                <strong>
                  {fmt(+a)} → {fmt(+b)}
                </strong>
              </div>
            ))}
          </div>
          {trip ? (
            <p className="travel-note">
              连续行进　
              {pending
                .slice(5)
                .split(",")
                .map((k) => sites[k as Site])
                .join(" → ")}
              <br />
              经过中转站时不会自动拾取物品或操作设备。
            </p>
          ) : (
            move && <TravelNote from={s} to={n} />
          )}{" "}
          {["bridge", "full"].includes(pending) && (
            <p>
              此方案将锁定本章线路。
              {pending === "full"
                ? "消耗一枚连接器，晴天输出 4。"
                : "晴天输出降至 3。"}
            </p>
          )}
          {pending.startsWith("knock/") && (
            <p>电芯将留在信标里。解锁通往通信站的小径，无法再取走电芯。</p>
          )}
          {pending === "salvage" && (
            <p>
              取走电芯将永久关闭引航灯。背包可随时补电 24，去通信站需绕经阵列。
            </p>
          )}
          {["send", "voice"].includes(pending) && (
            <p>发报后首章结束，可继续探索。</p>
          )}
          <p className="warn">
            {fatal
              ? "危险 · 生存资源将在行动中耗尽，任务将失败。"
              : (n.oxygen <= 25 || n.water <= 1
                  ? "警告 · 生存资源不足，请尽快补给。"
                  : "") +
                (n.energy === 0
                  ? "电力耗尽，制氧机将停机。"
                  : n.energy <= 20
                    ? "电力偏低。"
                    : "")}
          </p>
          <button className="primary" onClick={() => execute(pending)}>
            {fatal ? "仍要冒险" : "确认行动"} <ArrowRight />
          </button>
        </>
      );
    }
    if (page === "end")
      return (
        <>
          <div className="eyebrow">CHAPTER 01　/　ENDING {s.end}</div>
          <h2>{record(s.end)[1]}</h2>
          <p>{isDead ? (s.oxygen ? "水量耗尽。" : "氧气耗尽。") : s.letter}</p>
          <p>{record(s.end)[2]}</p>
          <Debrief s={s} />
          <div className="list">
            {isDead ? (
              <button
                onClick={() => {
                  retry();
                  zoom(null);
                  tell("return");
                  setStack([]);
                }}
              >
                从安全存档重试 <small>{clock(data!.safe.time)}</small>
              </button>
            ) : (
              <button onClick={back}>
                继续探索 <ArrowRight />
              </button>
            )}
            <button onClick={() => open("journal")}>查看档案</button>
            <button
              onClick={() => {
                play(false);
                setStack([]);
              }}
            >
              返回主菜单
            </button>
          </div>
        </>
      );
    if (page === "freq" || page === "uplink")
      return (
        <div className="list">
          {(page === "freq" ? ["local", "tune"] : ["send", "voice"]).map((id) =>
            action(id),
          )}
        </div>
      );
    return <p>{tips[page]}</p>;
  }
  const status: Record<string, string> = {
    canyon: done("relay")
      ? "引航灯开启"
      : done("salvage")
        ? "电芯已取"
        : "信标待机",
    box: fixed(s) ? "线路接通" : "断路",
    radio: s.end ? "已发报" : done("tune") ? "08 锁定" : "离线",
    cab: done("part") ? "已取件" : "备件 × 1",
    depot: done("cargo") ? "已清点" : "未开启",
    lock: done("suit") ? "舱门开启" : "已密封",
  };
  if (mode === "egret")
    return (
      <Traverse
        world={playing ? s : undefined}
        sound={opt.sound}
        motion={opt.motion}
        leave={() => changeMode(null)}
        commit={(cmd) => {
          zoom(null);
          execute(cmd);
          changeMode(null);
        }}
      />
    );
  if (mode)
    return (
      <Field
        mode={mode}
        s={playing ? s : undefined}
        sound={opt.sound}
        motion={opt.motion}
        leave={() => changeMode(null)}
        commit={(cmd) => {
          execute(cmd);
          changeMode(null);
        }}
      />
    );
  return (
    <main className={(opt.large ? "large " : "") + (opt.motion ? "" : "still")}>
      {!playing ? (
        <div
          className="menu"
          style={{ backgroundImage: "url(" + art("hero") + ")" }}
        >
          <nav>
            {brand}
            <aside>{controls}</aside>
          </nav>
          <section>
            <div className="eyebrow">
              <i /> ARES FIELD MISSION　/　01
            </div>
            <h1>
              火星<span>:</span>孤境
            </h1>
            <div className="english">MARS: SOLITUDE</div>
            <div className="routesIntro">
              你是七号舱最后一名工程师。
              <br />
              诊断断电，前往阵列，设法向地球发报。
            </div>
            {!loaded ? (
              <div className="loading">
                {failed ? (
                  <button onClick={() => location.reload()}>
                    资源加载失败 · 重试
                  </button>
                ) : (
                  <>
                    HAB-07　/　SOL 017　　
                    {Math.round((count / files.length) * 100)}%
                    <progress value={count} max={files.length} />
                    <small>
                      场景载入中　·　{count} / {files.length}
                      <br />
                      白鹭远征 · WASD 驾驶，空格停稳后按 E 下车。拖动观察，按 M
                      标记探索目标。
                    </small>
                    <button className="secondary" onClick={() => open("help")}>
                      <BookOpen />
                      查看行前简报
                    </button>
                  </>
                )}
              </div>
            ) : (
              <div className="start">
                {data && (
                  <button className="primary" onClick={() => enter(false)}>
                    继续游戏 <small>{clock(s.time)}</small>
                    <ArrowRight />
                  </button>
                )}
                <button
                  className={data ? "secondary" : "primary"}
                  onClick={() => (data ? open("new") : enter(true))}
                >
                  新游戏 <ArrowRight />
                </button>
                <button
                  className="secondary egOpen"
                  onClick={() => changeMode("egret")}
                >
                  <Compass />
                  白鹭远征<small>开放探索 · 3D</small>
                  <ArrowRight />
                </button>
                <div className="practice">
                  <button onClick={() => changeMode("rally")}>
                    <span>
                      <CarFront />
                      3D 驾驶
                    </span>
                    <small>自由训练 · WASD</small>
                  </button>
                  <button onClick={() => changeMode("ridge")}>
                    <span>
                      <Mountain />
                      东脊跑酷
                    </span>
                    <small>自由训练 · 二段跳</small>
                  </button>
                </div>
                <button className="guide" onClick={() => open("help")}>
                  <BookOpen /> 行前简报与操作指南
                </button>
              </div>
            )}
          </section>
          <footer>
            <span>
              <i /> HAB-07　 /　 SOL 017　 ·　 V0.5.1
            </span>
            <span>14.32° N　 175.48° E　　+　　MARS</span>
          </footer>
        </div>
      ) : (
        <div className="stage">
          <div
            className={
              "shot " +
              (low && s.site === "hab" ? "dim " : "") +
              (!day(s.time) ? "night " : "") +
              (dust(s.time) ? "dust" : "")
            }
            key={scene}
          >
            <img
              src={art(scene === "lock" && done("suit") ? "opened" : scene)}
              alt={title}
            />
            <div className="air" />
            {["hab", "box", "radio"].includes(scene) && (
              <i className={"light led-" + scene + (alert ? " alarm" : "")} />
            )}
            {status[scene] && (
              <div className={"state " + scene}>{status[scene]}</div>
            )}
            {spots.map(([label, x, y, id]) => (
              <button
                key={label}
                data-spot={id}
                className={
                  "point " +
                  (done(id) ? "used" : "") +
                  (opt.guidance &&
                  (step.target === id ||
                    (id === "optics" &&
                      done("diag") &&
                      !done("vehicle") &&
                      !done("suit"))) &&
                  label !== "侧门"
                    ? " lead"
                    : "")
                }
                style={{ left: x * 100 + "%", top: y * 100 + "%" }}
                aria-label={label}
                onClick={() =>
                  actions[id] && check(s, id) && !done(id)
                    ? open("hint" + id)
                    : choose(id)
                }
              >
                {done(id) ? <Check /> : <i />}
                <span>{label}</span>
              </button>
            ))}
          </div>
          <nav>
            <div className="location">
              <button aria-label="暂停" onClick={() => open("pause")}>
                <Pause />
              </button>
              <div>
                {code}　{name}
                <small>
                  {clock(s.time)}　/　{weather}
                </small>
              </div>
            </div>
            <div className="meters">
              {[
                [Wind, "氧气", s.oxygen, 25],
                [Zap, "电力", s.energy, 20],
                [Droplet, "水", s.water, 1],
              ].map(([Icon, label, value, limit]: any) => (
                <div key={label} className={value <= limit ? "warn" : ""}>
                  <Icon />
                  <div>
                    <small>{label}</small>
                    {fmt(value)}
                    {label === "水" ? " L" : "%"}
                  </div>
                </div>
              ))}
            </div>
            <aside>
              {[
                [Map, "地图", "map"],
                [BookOpen, "日志", "journal"],
                [Backpack, "背包", "bag"],
                [Scan, "热点", "list"],
                [Settings2, "设置", "settings"],
              ].map(([Icon, label, id]: any) => (
                <button key={id} aria-label={label} onClick={() => open(id)}>
                  <Icon />
                  <small>{label}</small>
                </button>
              ))}
            </aside>
          </nav>
          <button
            className="mission"
            onClick={() => open("guide")}
            aria-label="任务指引"
          >
            <Radio />
            {step.title} <em>查看指引　G</em>
            {low && (
              <span className="warn">
                <TriangleAlert />
                {warnings}
              </span>
            )}
          </button>
          {!done("fix") && (
            <button className="trailBadge" onClick={() => open("trail")}>
              <Radio />
              寻踪　{fixes(s.history).length}/4{" "}
              <small>
                {fixes(s.history).length >= 2
                  ? "可以定位"
                  : fixes(s.history).length
                    ? "收到方位"
                    : "未知脉冲"}
              </small>
            </button>
          )}
          <div className="dock">
            <div className="story">
              <div className="eyebrow">
                {detail && (
                  <button
                    onClick={() => {
                      zoom(null);
                      tell("return");
                    }}
                  >
                    <ChevronLeft />
                    返回
                  </button>
                )}
                {heading}
                {info && archive[info[0]] && (
                  <button
                    className="more"
                    onClick={() => open("read" + info[0])}
                  >
                    <BookOpen />
                    完整日志
                  </button>
                )}
              </div>
              <p aria-live="polite">{msg}</p>
            </div>
            <div className="choices">
              {choices[scene].map((id) =>
                actions[id] ? (
                  action(id)
                ) : (
                  <button
                    key={id}
                    className={
                      id === "rally" || id === "ridge" || id === "egret"
                        ? "fieldEntry"
                        : ""
                    }
                    onClick={() => choose(id)}
                  >
                    {id === "rally" ? (
                      <CarFront />
                    ) : id === "ridge" ? (
                      <Mountain />
                    ) : null}
                    {names[id] || labels[id]}
                    <ArrowRight />
                  </button>
                ),
              )}
            </div>
          </div>
          {opt.captions && opt.sound && (
            <small className="caption">〔{caption}〕</small>
          )}
        </div>
      )}
      {error && <div className="error">本地存档不可用，请勿刷新</div>}
      {page && (
        <Modal
          key={page}
          title={
            labels[page] ||
            (page.startsWith("hint")
              ? "操作受限"
              : record(page.slice(4))?.[1]) ||
            actions[page.slice(4)]?.[1] ||
            name
          }
          close={() =>
            isDead && page === "end" ? (play(false), setStack([])) : back()
          }
        >
          {panel()}
        </Modal>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
