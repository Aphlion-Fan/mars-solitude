import { useState } from "react";
import { Focus, Check } from "lucide-react";
import { detect, features } from "./optics";
import { has, record, type WorldState } from "./world";
import "./optics.css";

export function Optics({
  s,
  image,
  capture,
}: {
  s: WorldState;
  image: string;
  capture: (cmd: string) => void;
}) {
  const [[x, y], aim] = useState([45, 48]);
  const [result, report] = useState("");
  const [assist, setAssist] = useState(false);
  const obj = detect(x, y);
  const hits = features.filter((f) => has(s, f.id)).length;
  function shoot() {
    if (!obj) {
      report("这里只剩沙土和阴影。试着对准人工物体或队员。");
      return;
    }
    if (!has(s, obj.id)) capture("photo/" + x + "," + y);
    report(record(obj.id)[2]);
  }
  const clip = (v: number) => Math.min(100, Math.max(0, Math.round(v)));
  return (
    <div className="optics">
      <div className="scopeHead">
        <b>CAM 07　/　14:28:17</b>
        <span>已识别 {hits} / 3　·　回放不耗时</span>
      </div>
      <p>
        撤离广播响起后，谁还在谷里？单击照片选择位置，查看右侧放大图，再识别目标。
      </p>
      <div className="visor">
        <button
          className="panorama"
          aria-label="山脊全景，方向键移动，回车识别"
          onClick={(e) => {
            if (e.detail === 0) {
              shoot();
              return;
            }
            const r = e.currentTarget.getBoundingClientRect();
            aim([
              clip(((e.clientX - r.left) / r.width) * 100),
              clip(((e.clientY - r.top) / r.height) * 100),
            ]);
            report("");
          }}
          onKeyDown={(e) => {
            const dir: Record<string, number[]> = {
              ArrowUp: [0, -1],
              ArrowDown: [0, 1],
              ArrowLeft: [-1, 0],
              ArrowRight: [1, 0],
            };
            if (dir[e.key]) {
              e.preventDefault();
              const [dx, dy] = dir[e.key];
              const d = e.shiftKey ? 10 : 2;
              aim([clip(x + dx * d), clip(y + dy * d)]);
              report("");
            }
          }}
        >
          <img
            src={image}
            draggable={false}
            alt="左侧车辙通往山坡，右上山脊有建筑，近处黄旗旁有一人"
          />
          {features
            .filter((f) => has(s, f.id))
            .map((f) => (
              <i key={f.id} style={{ left: f.x + "%", top: f.y + "%" }}>
                <Check />
              </i>
            ))}
          <em style={{ left: x + "%", top: y + "%" }} />
        </button>
        <div className="loupe">
          <img
            src={image}
            alt=""
            style={{ left: 50 - x * 8 + "%", top: 50 - y * 4.5 + "%" }}
          />
          <span>× 4</span>
        </div>
      </div>
      <div className="scopeHead">
        <span aria-live="polite">
          X {x}　Y {y}　/　{obj ? "目标入框" : "搜索中"}
        </span>
        <span>方向键微调 · Shift 快移</span>
      </div>
      <p className="findings" aria-live="polite">
        {result || "这是失联三分钟后的画面。取证后，标记会留在任务日志里。"}
      </p>
      <button className="primary" onClick={shoot}>
        <Focus />
        识别目标
      </button>
      <div className="scopeHead contact">
        {features.map((f) => (
          <span key={f.id}>
            {has(s, f.id) ? "✓" : "○"} {f.name}
          </span>
        ))}
        <button onClick={() => setAssist(!assist)}>
          {assist ? "收起提示" : "查看提示"}
        </button>
      </div>
      {assist &&
        features.map((f) => (
          <p key={f.id}>
            {f.name} · {f.hint}{" "}
            <small>
              键盘定位　X {Math.round(f.x)}　Y {Math.round(f.y)}
            </small>
          </p>
        ))}
    </div>
  );
}
