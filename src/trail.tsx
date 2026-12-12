import { useState } from "react";
import { ArrowRight, MapPin, Signal, Undo2 } from "lucide-react";
import { coordinates, fixes, locate, onRay, readings } from "./bearings";
import { has, type WorldState } from "./world";
import { beep } from "./audio";
import "./trail.css";

export function Trail({
  s,
  choose,
}: {
  s: WorldState;
  choose: (id: string) => void;
}) {
  const [cell, select] = useState("");
  const [draw, setDraw] = useState(false);
  const logs = fixes(s.history);
  const done = has(s, "fix");
  const warning = cell && locate(s.history, cell);
  if (done)
    return (
      <>
        <div className="scopeHead">
          <b>D4　 /　石拱峡</b>
          <span>已定位</span>
        </div>
        <p>
          {has(s, "relay")
            ? "引航灯已接通。可经峡谷直达东脊通信站。"
            : has(s, "salvage")
              ? "信标已停机。" +
                (has(s, "discharge") ? "电芯已用完。" : "背包中可接入电芯。")
              : "信标藏在石拱下。可以从太阳能阵列或补给点走进峡谷。影像和脚印也许能告诉我是谁留下了它。"}
        </p>
        <button className="primary" onClick={() => choose("map")}>
          规划路线 <ArrowRight />
        </button>
      </>
    );
  return (
    <>
      <div className="scopeHead">
        <b>周期 42 s　/　重复信号</b>
        <span>方位记录 {logs.length} / 4</span>
      </div>
      <p>
        一段脉冲每 42
        秒出现一次。从两个不同的测向点沿箭头延伸，在下方选出它们相交的格子。上北下南。
      </p>
      <div className="logs">
        {readings.map((r) => (
          <div className={logs.includes(r) ? "found" : ""} key={r.key}>
            {r.name}
            <small>{logs.includes(r) ? r.origin + "　" + r.dir : r.hint}</small>
          </div>
        ))}
      </div>
      <div className="survey">
        {coordinates.map((key) => {
          const origin = logs.find((r) => r.origin === key);
          const lines = logs.filter((r) => onRay(r, key)).length;
          return (
            <button
              key={key}
              className={
                (draw && lines ? "ray " : "") + (cell === key ? "pick" : "")
              }
              onClick={() => select(key)}
              aria-label={"坐标 " + key}
              aria-pressed={cell === key}
            >
              {key}
              {origin && <b>{origin.dir.slice(-1)}</b>}
            </button>
          );
        })}
      </div>
      <div className="scopeHead">
        <span aria-live="polite">
          {logs.length < 2
            ? "还需要 " + (2 - logs.length) + " 个方位"
            : warning || (cell ? "✓ 所有方位吻合" : "选择信号源坐标")}
        </span>
        <button aria-pressed={draw} onClick={() => setDraw(!draw)}>
          {draw ? "隐藏辅助线" : "绘制辅助线"}
        </button>
      </div>
      <button
        className="primary"
        disabled={!cell || !!warning}
        onClick={() => choose("plot/" + cell)}
      >
        <MapPin />
        写入地图　{cell}
      </button>
    </>
  );
}

export function Knock({
  s,
  signal,
  sound,
}: {
  s: WorldState;
  signal: (cmd: string) => void;
  sound: boolean;
}) {
  const [seq, setSeq] = useState("");
  const correct = seq === "..-..";
  return (
    <>
      <div className="scopeHead">
        <b>短距呼叫　/　D4</b>
        <span>预演不耗时</span>
      </div>
      <p>天线底座有五个磨亮的小窗。按队员约定的节奏回敲，让引航灯认出我。</p>
      <div className="knock">
        {Array.from({ length: 5 }, (_, i) => (
          <span key={i}>{seq[i] ? (seq[i] === "." ? "短" : "长") : "·"}</span>
        ))}
      </div>
      <div className="knockButtons">
        {["短", "长"].map((key, i) => (
          <button
            key={key}
            disabled={seq.length >= 5}
            onClick={() => {
              if (sound) beep(415, i ? 0.55 : 0.14);
              setSeq(seq + (i ? "-" : "."));
            }}
          >
            {key}按
          </button>
        ))}
        <button onClick={() => setSeq("")}>
          <Undo2 />
          清空
        </button>
      </div>
      <p aria-live="polite">
        {correct
          ? "握手成功。可用探测器电芯维持引航灯。"
          : seq.length === 5
            ? "节奏不匹配。清空重试，或回到场景查看脚印。"
            : has(s, "tracks") || has(s, "tape")
              ? "线索记录　两短，一长，两短。"
              : "靴印指向旗杆，那里可能有她留下的暗号。"}
      </p>
      <button
        className="primary"
        disabled={!correct}
        onClick={() => signal("knock/" + seq)}
      >
        <Signal />
        点亮引航灯　·　10 分钟
      </button>
    </>
  );
}
