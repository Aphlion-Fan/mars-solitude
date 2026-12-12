import { RotateCw, Undo2, Radio } from "lucide-react";
import {
  calibration,
  initialGrid,
  ports,
  trace,
  phaseFor,
} from "./instruments";
import { has, type WorldState } from "./world";
import "./instrument.css";
type Props = { s: WorldState; run: (cmd: string) => void; submit: () => void };
const pinNames = ["上", "右", "下", "左"];
const tags = ["A1", "A2", "A3", "B1", "B2", "B3", "C1", "C2", "C3"];
export function Switchboard({
  s,
  run,
  submit,
  main,
}: Props & { main: boolean }) {
  const grid = s.grid ?? initialGrid;
  const { path, ok } = trace(grid, main);
  const lane = main ? "上" : "下";
  return (
    <div className="instrument">
      <div className="scopeHead">
        <b>JCT–04　/　{main ? "主路 +4" : "旁路 +3"}</b>
        <span>模拟接线 · 不耗时</span>
      </div>
      <p>点击转动接片，让电流从左侧穿过{lane}排，再到右侧。避开烧毁的中心。</p>
      <div className="board">
        <span>阵列 →</span>
        <div className="tiles">
          {grid.map((rotation, i) => {
            const blocked = main ? i > 5 : i < 3;
            const [a, b] = ports(i, rotation);
            return i === 4 ? (
              <div className="burn" key={i}>
                ×
              </div>
            ) : (
              <button
                key={i}
                aria-label={tags[i] + " " + pinNames[a] + pinNames[b]}
                disabled={blocked}
                className={path.includes(i) ? "live" : ""}
                onClick={() => run("turn/" + i)}
              >
                <small>{tags[i]}</small>
                <svg viewBox="0 0 80 80" aria-hidden="true">
                  {[a, b].map((n) => (
                    <path
                      key={n}
                      transform={"rotate(" + 90 * n + " 40 40)"}
                      d="M40 40 V0"
                      stroke="currentColor"
                      strokeWidth="7"
                    />
                  ))}
                  <circle
                    cx="40"
                    cy="40"
                    r="9"
                    fill="#302b26"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                </svg>
              </button>
            );
          })}
        </div>
        <span>→ 母线</span>
      </div>
      <div className="scopeHead">
        <span aria-live="polite">
          {ok
            ? "✓ 负载测试通过"
            : path.length
              ? "电流止于 " + tags[path.at(-1)!]
              : "输入断开 · 从 B1 开始"}
        </span>
        <button onClick={() => run("reset/0")}>
          <Undo2 />
          复位
        </button>
      </div>
      <details>
        <summary>检修提示</summary>让 B1 从左转向{lane}
        ，中间的直管横放。亮起的接片已通电。
        {has(s, "plan") ? "终端图纸已同步。" : ""}
        <details>
          <summary>展开布线图</summary>
          {main ? "A1 右下　 A2 左右　 A3 左下" : "C1 右上　 C2 左右　 C3 左上"}
          <br />
          B1 左{lane}　　　　　　　　 B3 右{lane}
        </details>
      </details>
      <button className="primary" disabled={!ok} onClick={submit}>
        <RotateCw />
        {ok ? "接入回路" : "等待线路连通"}　·　{main ? 20 : 10} 分钟
      </button>
    </div>
  );
}
function wave(f: number, phase: number) {
  return Array.from(
    { length: 401 },
    (_, i) =>
      i +
      "," +
      (60 + Math.sin((i / 400) * Math.PI * f + (phase * Math.PI) / 4) * 34),
  ).join(" ");
}
export function Tuner({ s, run, submit }: Props) {
  const f = s.frequency ?? 3,
    phase = s.phase ?? 0,
    main = has(s, "full"),
    target = phaseFor(main);
  const error = calibration(s, "tune", main);
  const strength = Math.max(
    0,
    100 -
      Math.abs(f - 8) * 14 -
      Math.min(Math.abs(target - phase), 8 - Math.abs(target - phase)) * 6,
  );
  return (
    <div className="instrument">
      <div className="scopeHead">
        <b>RX–08　/　频谱分析</b>
        <span>本地模拟 · 不耗时</span>
      </div>
      <p>
        调节频道与相位，让橙色波形贴合虚线。频率决定波峰数量，相位控制左右偏移。
      </p>
      <svg
        viewBox="0 0 400 120"
        className="wave"
        role="img"
        aria-label="接收波形与地球参考波形"
      >
        <path d="M0 60H400" stroke="#a0967d65" />
        <polyline
          points={wave(f, phase)}
          fill="none"
          stroke="#ff9942"
          strokeWidth="3"
        />
        <polyline
          points={wave(8, target)}
          fill="none"
          stroke="#fff8dd"
          strokeWidth="2"
          strokeDasharray="4 4"
        />
      </svg>
      <div className="scopeHead" aria-live="polite">
        <span>{error || "✓ 同步完成"}</span>
        <b>匹配度 {strength}%</b>
      </div>
      {(
        [
          ["频道", "channel", f, 1, 12],
          ["相位", "phase", phase, 0, 7],
        ] as const
      ).map(([label, id, n, min, max]) => (
        <label className="tuning" key={id}>
          {label}　{String(n).padStart(2, "0")}
          <input
            type="range"
            aria-label={label}
            min={min}
            max={max}
            value={n}
            onChange={(e) => run(id + "/" + e.target.value)}
          />
          <button
            aria-label={label + "减少"}
            disabled={n === min}
            onClick={() => run(id + "/" + (n - 1))}
          >
            −
          </button>
          <button
            aria-label={label + "增加"}
            disabled={n === max}
            onClick={() => run(id + "/" + (n + 1))}
          >
            ＋
          </button>
        </label>
      ))}
      <details>
        <summary>查阅频谱线索</summary>
        {has(s, "note")
          ? "维护记录 · 地球使用 08 频道。"
          : "通信站外的橙色维护箱中有频道记录。"}
        {has(s, "local")
          ? "回声测量 · 本机相位补偿值为 " + target + "。"
          : "调节时观察匹配度，也可先测量近距回声。"}
        <details>
          <summary>直接显示参数</summary>频道 08　相位 0{target}
        </details>
      </details>
      <button className="primary" disabled={!!error} onClick={submit}>
        <Radio />
        锁定信号　·　10 分钟
      </button>
    </div>
  );
}
