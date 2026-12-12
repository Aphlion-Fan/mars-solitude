export const readings = [
  {
    key: "diag",
    name: "居住舱",
    hint: "能源终端的诊断缓存",
    origin: "D2",
    dir: "正南 ↓",
    dx: 0,
    dy: 1,
  },
  {
    key: "drive",
    name: "火星车",
    hint: "驾驶台的航迹",
    origin: "B2",
    dir: "东南 ↘",
    dx: 1,
    dy: 1,
  },
  {
    key: "tool",
    name: "阵列",
    hint: "接线箱旁的检修盒",
    origin: "F2",
    dir: "西南 ↙",
    dx: -1,
    dy: 1,
  },
  {
    key: "tape",
    name: "补给点",
    hint: "遗落的录音机",
    origin: "A4",
    dir: "正东 →",
    dx: 1,
    dy: 0,
  },
];
export const fixes = (history: string[]) =>
  readings.filter((r) => history.includes(r.key));
export const onRay = (r: (typeof readings)[number], cell: string) => {
  const x = cell.charCodeAt(0) - r.origin.charCodeAt(0);
  const y = Number(cell[1]) - Number(r.origin[1]);
  return x * r.dy === y * r.dx && x * r.dx + y * r.dy > 0;
};
export const coordinates = Array.from(
  { length: 35 },
  (_, i) => "ABCDEFG"[i % 7] + (Math.floor(i / 7) + 1),
);
export function locate(history: string[], cell: string) {
  const logs = fixes(history);
  if (logs.length < 2) return "至少需要两个不同地点的方位。";
  if (!coordinates.includes(cell)) return "无效坐标";
  const mismatch = logs.find((r) => !onRay(r, cell));
  return mismatch
    ? "与" +
        mismatch.name +
        "的测向不符。请从 " +
        mismatch.origin +
        " 朝" +
        mismatch.dir +
        " 延伸。"
    : "";
}
