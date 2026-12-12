// Ports run clockwise: north, east, south, west. The centre is the burnt contact.
export const initialGrid = [0, 0, 3, 1, -1, 2, 3, 0, 1];
export const ports = (index: number, rotation: number) => [
  rotation,
  (rotation + (index === 1 || index === 7 ? 2 : 1)) % 4,
];
export function trace(grid: number[], main: boolean) {
  const path: number[] = [];
  let at = 3,
    entry = 3;
  while (at >= 0 && at < 9 && at !== 4 && !path.includes(at)) {
    const ends = ports(at, grid[at]);
    if (!ends.includes(entry)) break;
    path.push(at);
    const exit = ends.find((e) => e !== entry)!;
    if (at === 5 && exit === 1) return { path, ok: true };
    if ((exit === 3 && at % 3 === 0) || (exit === 1 && at % 3 === 2)) break;
    at += [-3, 1, 3, -1][exit];
    if (main ? at > 5 : at < 3) break;
    entry = (exit + 2) % 4;
  }
  return { path, ok: false };
}
export const phaseFor = (main: boolean) => (main ? 2 : 6);
export type ConsoleState = {
  grid?: number[];
  frequency?: number;
  phase?: number;
};
export function adjusted(s: ConsoleState, id: string): ConsoleState {
  const [type, num] = id.split("/");
  const n = Number(num);
  if (type === "turn") {
    const grid = [...(s.grid ?? initialGrid)];
    grid[n] = (grid[n] + 1) % (n === 1 || n === 7 ? 2 : 4);
    return { grid };
  }
  if (type === "reset") return { grid: [...initialGrid] };
  return type === "channel" ? { frequency: n } : { phase: n };
}
export function calibration(s: ConsoleState, id: string, main: boolean) {
  if (id === "full" || id === "bridge")
    return trace(s.grid ?? initialGrid, id === "full").ok ? "" : "线路尚未连通";
  if (id === "tune")
    return s.frequency !== 8
      ? "未找到深空载波"
      : s.phase !== phaseFor(main)
        ? "相位未同步"
        : "";
  return "";
}
