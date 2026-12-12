import { useState } from "react";
import { Sun, RotateCcw } from "lucide-react";
export const panels = [30, 65, 30];
export function rotate(angles: number[], i: number, d: number) {
  return angles.map((a, j) =>
    j === i
      ? (a + 90 + 10 * d) % 90
      : j === (i + 1) % 3
        ? (a + 90 - 5 * d) % 90
        : a,
  );
}
export function Solar({ finish }: { finish: () => void }) {
  const [a, set] = useState(panels);
  return (
    <>
      <p>
        熔芯卡在跟踪架内。把三块板都调到
        45°，卸掉张力。每转动一块，相邻下一块会反转半格，第三块联动第一块。
      </p>
      <div className="egPanels">
        {a.map((v, i) => (
          <div key={i}>
            <Sun />
            <div
              className="egPlate"
              style={{ transform: "rotate(" + -v + "deg)" }}
            />
            <b>{v}°</b>
            <button
              className="secondary"
              aria-label={"阵列" + (i + 1) + "增加"}
              onClick={() => set(rotate(a, i, 1))}
            >
              ＋10°
            </button>
            <button
              className="secondary"
              aria-label={"阵列" + (i + 1) + "减少"}
              onClick={() => set(rotate(a, i, -1))}
            >
              −10°
            </button>
          </div>
        ))}
      </div>
      <details>
        <summary>卡住了？查看维修步骤</summary>
        复位后，先给第一块加两格，再给第二块减一格，最后调整第三块，让三块板同时到达
        45°。
      </details>
      <button className="secondary" onClick={() => set(panels)}>
        <RotateCcw />
        复位
      </button>
      <button
        className="primary"
        disabled={!a.every((v) => v === 45)}
        onClick={finish}
      >
        取回熔芯
      </button>
    </>
  );
}
function wave(t: number) {
  const a = ((t % 41) + 41) % 41;
  return (
    42 -
    (Math.sin(a * 0.44) * 5 +
      Math.cos(a * 0.31) * 3 +
      Math.exp(-((a - 13) ** 2) / 12) * 24 -
      Math.exp(-((a - 27) ** 2) / 6) * 24)
  );
}
export function Echo({ finish }: { finish: () => void }) {
  const [delay, set] = useState(22);
  return (
    <>
      <p>
        中继器里有两份呼吸记录。橙色是今天收到的信号，青色是撤离前的记录。移动时间轴，对齐每一处呼吸峰值。
      </p>
      <svg viewBox="0 0 300 86" className="egWave">
        {[0, delay].map((d, i) => (
          <polyline
            key={i}
            points={Array.from(
              { length: 301 },
              (_, j) => j + "," + wave(j / 4 + d),
            ).join(" ")}
            fill="none"
            stroke={i ? "#68ffe0" : "#ffb365"}
            strokeWidth={i ? 1.8 : 3.6}
          />
        ))}
      </svg>
      <b>回放偏移　{delay} 秒</b>
      <input
        type="range"
        min="10"
        max="70"
        aria-label="回放偏移"
        value={delay}
        onChange={(e) => set(+e.target.value)}
      />
      <button className="primary" disabled={delay !== 41} onClick={finish}>
        比对声纹
      </button>
    </>
  );
}
