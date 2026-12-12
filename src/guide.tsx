import { ArrowRight, Check, Compass } from "lucide-react";
import {
  has,
  fixed,
  check,
  sites,
  route,
  act,
  known,
  type Site,
  type WorldState,
} from "./world";
import "./guide.css";

export function guide(s: WorldState, scene: string) {
  const did = (id: string) => has(s, id);
  const next = (target: string, title: string, why: string, tip: string) => ({
    target,
    title,
    why,
    tip,
  });
  if (s.site === "canyon") {
    if (!did("drone"))
      return next(
        "drone",
        "调查失踪的探测器",
        "镜头朝着谷口，最后一帧或许还在。",
        "点左侧的白色探测器。",
      );
    if (!did("relay") && !did("salvage"))
      return !did("tracks")
        ? next(
            "tracks",
            "跟着靴印走",
            "谁曾经到过这里？",
            "检查沙地的鞋印，寻找回应信标的节奏。",
          )
        : next(
            "relay",
            "决定电芯的用途",
            "信标能指路，电芯能在断电时救急。",
            "点信标输入暗号，或拆走电芯留到断电时用。",
          );
    return next(
      "map",
      fixed(s) ? "前往通信站" : "返回太阳能阵列",
      "峡谷里的工作结束了。",
      "可从地图返回阵列。引航灯开启后可以直达通信站。",
    );
  }
  if (s.end)
    return next(
      "journal",
      "自由探索",
      "本章信号已发出。还可以寻找队伍留下的痕迹。",
      "打开日志，对照录音与设备时间。",
    );
  if (s.oxygen <= 25 && s.tanks)
    return next(
      "bag",
      "补充氧气",
      "低氧会让返程变成单程。",
      "打开背包，用备用氧气罐补充 30。",
    );
  if (s.site === "hab" && !did("suit")) {
    if (scene === "lock")
      return next(
        "suit",
        "完成出舱检查",
        "先穿好宇航服，腕屏才有地图。",
        "点击左侧白色宇航服。",
      );
    if (!did("diag"))
      return next(
        "terminal",
        "找出断电原因",
        "要告诉地球我还活着，得先让天线有电。",
        "点左侧发亮的终端，选择「诊断母线」。阅读不会耗电。",
      );
    return next(
      "lock",
      "准备出舱",
      "右侧储物箱有水和氧气。窗上的山脊相机可能拍下了车队走过的近路。",
      "可先取右边的应急包，再点正前方气闸，穿戴宇航服。",
    );
  }
  if (s.site === "depot" && !did("tape"))
    return next(
      "tape",
      "追查车辙",
      "有人把录音机留在货箱之间。",
      "听录音，再检查两侧的物资。返程经过火星车。",
    );
  if (s.site === "rover" && !did("cell") && s.energy <= 8)
    return next(
      "cell",
      "给基地送电",
      "车外后端有备用电池。",
      "返回车辆外观，转接车尾电池，可补充 24 电力。",
    );
  if (!fixed(s)) {
    if (s.site === "rover" && !did("part"))
      return next(
        scene === "cab" ? "part" : "cab",
        "寻找备用接头",
        "这台车的零件与阵列通用。",
        "进入驾驶舱，查看右侧储物柜。驾驶台另有一份航迹。",
      );
    if (s.site === "solar") {
      if (scene !== "box")
        return next(
          "box",
          "查找阵列断点",
          "顺着地上的黑色线缆找供电设备。",
          "打开右侧接线箱，检查接头。",
        );
      if (!did("inspect"))
        return next(
          "inspect",
          "确认损坏部件",
          "线路发热，先检查再动手。",
          "检查接头，比较主路与旁路的代价。",
        );
      return next(
        did("part") ? "full" : "bridge",
        "选择供电方案",
        did("part")
          ? "可以换件保留全部发电能力，也可以省时接旁路。"
          : did("vehicle")
            ? "已找到车辙，可直达火星车取件。"
            : "可立即接旁路，也可经居住舱去车上找连接器。",
        "主路晴天每十分钟发电 4，旁路发电 3。维修将锁定方案。",
      );
    }
    return next(
      "map",
      "前往太阳能阵列",
      "可以直接去阵列，也可以先找备用件。",
      s.site === "hab"
        ? "打开地图。去火星车找连接器，或选太阳能阵列做快速维修。"
        : s.site === "rover" && did("vehicle")
          ? "已发现捷径。地图上可直达太阳能阵列。"
          : s.site === "depot"
            ? "先返回火星车，再经居住舱去阵列。"
            : "沿地图实线返回居住舱，再去阵列。",
    );
  }
  if (s.site !== "comms")
    return next(
      "map",
      "前往通信站",
      "电路已接通。确认发电量和电池余量，准备发报。",
      "从阵列可以选择东脊跑酷，或者打开地图步行。居住舱也能直达通信站。",
    );
  const job = !did("align") ? "align" : !did("tune") ? "tune" : "send";
  if (check(s, job) && did("salvage") && !did("discharge"))
    return next(
      "bag",
      "接入电芯",
      "可以从背包给母线送电。",
      "使用从石拱峡回收的便携电芯。",
    );
  if (check(s, job))
    return next(
      "map",
      "恢复通信站供电",
      "电力不足以完成下一个操作。",
      !did("cell")
        ? "经居住舱去火星车，使用车尾电池。"
        : "有阳光时在背包中等待回充。若已入夜，检查补给点的备用电源。",
    );
  if (job === "align")
    return !did("note")
      ? next(
          "note",
          "查找天线参数",
          "地球在听，但碟面指错了方向。",
          "查看右手边的橙色维护箱。",
        )
      : next(
          "align",
          "对准深空天线",
          "信号要先离开火星。",
          "从站外点击左侧天线，再进入接收器。",
        );
  if (scene !== "radio")
    return next(
      "radio",
      "进入接收器",
      "天线已锁定方向。",
      "点击碟面下方的控制柜。",
    );
  return job === "tune"
    ? next(
        "freq",
        "锁定远程频道",
        "近距回声不代表地球收到了。",
        "查阅维护记录里的频道编号。",
      )
    : next(
        "uplink",
        "发出生还信号",
        "载波已锁定。",
        "发送任务报告或私人留言。发报后仍可继续探索。",
      );
}
export function Guide({
  s,
  scene,
  go,
}: {
  s: WorldState;
  scene: string;
  go: (id: string) => void;
}) {
  const g = guide(s, scene);
  const stages = [
    ["出舱", has(s, "suit")],
    ["供电", fixed(s)],
    ["通信", has(s, "tune")],
    ["发报", !!s.letter],
  ] as const;
  return (
    <>
      <div className="steps">
        {stages.map(([label, ok], i) => (
          <div key={label} className={ok ? "ok" : ""}>
            {ok ? <Check /> : "0" + (i + 1)}　{label}
          </div>
        ))}
      </div>
      <h3>{g.title}</h3>
      <p>{g.why}</p>
      <details>
        <summary>给我一个具体提示</summary>
        <p>{g.tip}</p>
      </details>
      <div className="list assist">
        <button onClick={() => go(g.target)}>
          <Compass />
          定位下一步 <ArrowRight />
        </button>
        {has(s, "suit") && g.target !== "map" && (
          <button onClick={() => go("map")}>
            查看可达路线 <ArrowRight />
          </button>
        )}
      </div>
    </>
  );
}

export function itinerary(s: WorldState, k: Site) {
  if (!known(s, k)) return "尚无航迹";
  const items: Record<Site, [string, string][]> = {
    canyon: [
      ["drone", "影像"],
      ["tracks", "靴印"],
      [has(s, "salvage") ? "salvage" : "relay", "信标"],
    ],
    hab: [
      ["log", "交接坐标"],
      ["pack", "应急包"],
      ["eco", "降低负载"],
    ],
    rover: [
      ["rally", "3D 驾驶"],
      ["part", "连接器"],
      ["drive", "导航记录"],
      ["cell", "备用电池"],
    ],
    solar: [
      ["ridge", "东脊跑酷"],
      ["inspect", "故障调查"],
      [fixed(s) ? "inspect" : "full", "恢复发电"],
    ],
    comms: [
      ["note", "维护箱"],
      ["align", "天线"],
      ["tune", "接收器"],
    ],
    depot: [
      ["cargo", "氧气与水"],
      ["tape", "失联录音"],
      ["spare", "应急电源"],
    ],
  };
  return (
    items[k]
      .filter(([id]) => !has(s, id))
      .map(([, name]) => name)
      .join(" · ") || "已调查"
  );
}
export function TravelNote({ from, to }: { from: WorldState; to: WorldState }) {
  if (to.end === "C") return null;
  const back = route(to, from.site);
  if (back.reason) return <p>{back.reason}</p>;
  const after = act(to, "@" + from.site);
  return (
    <div className="travel-note">
      可调查　{itinerary(from, to.site)}
      <br />
      若立即折返{sites[from.site]}，{back.minutes} 分钟后
      {after.end === "C" ? (
        <b className="warn">无法安全返回 · 请先补给</b>
      ) : (
        "氧气剩 " + after.oxygen + "%，电力剩 " + after.energy + "%。"
      )}
    </div>
  );
}
