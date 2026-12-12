// Positions refer to the uncropped ridge camera frame in percent.
export const features = [
  {
    id: "vehicle",
    x: 10.8,
    y: 39.2,
    w: 4,
    h: 5,
    name: "一号车",
    hint: "沿辙印向左上方寻找扬尘。",
  },
  {
    id: "dish",
    x: 78.6,
    y: 13.6,
    w: 2.8,
    h: 3.5,
    name: "天线",
    hint: "右上方山脊，电线的尽头。",
  },
  {
    id: "figure",
    x: 50.2,
    y: 75.2,
    w: 2.6,
    h: 8,
    name: "旗手",
    hint: "下方黄旗的左侧，对准人的背包。",
  },
];
export function detect(x: number, y: number) {
  return features.find(
    (obj) => Math.abs(x - obj.x) <= obj.w && Math.abs(y - obj.y) <= obj.h,
  );
}
export function frameObject(cmd: string) {
  const matches = /^photo\/(\d{1,3}),(\d{1,3})$/.exec(cmd);
  return (matches && detect(Number(matches[1]), Number(matches[2]))?.id) || "";
}
