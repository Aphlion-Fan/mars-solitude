import { test, expect, type Page } from "@playwright/test";
import { startTrip, type Trip } from "../src/traverse/sim";
const click = (p: Page, n: string) =>
  p
    .getByRole("button", { name: new RegExp("^" + n) })
    .first()
    .click({ timeout: 25000 });
async function seed(page: Page, s: Trip, story = false) {
  await page.evaluate(
    ([key, data]) => localStorage.setItem(key, data),
    [story ? "egret-v1-story" : "egret-v1-free", JSON.stringify(s)],
  );
  await click(page, "白鹭远征");
  await click(page, "继续远征");
}
test("New expedition: drive, park, inspect the map, pause and reload on foot", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.goto("/");
  await click(page, "白鹭远征");
  await click(page, "出发探索");
  await page.keyboard.down("w");
  await expect(page.locator(".egBottom span").first()).toHaveText(/^[1-9]/, {
    timeout: 20000,
  });
  await page.keyboard.up("w");
  await page.keyboard.down("Space");
  await expect(page.locator(".egBottom span").first()).toHaveText(/^0 km/);
  await page.keyboard.up("Space");
  await page.keyboard.press("e");
  await expect(page.locator(".egDot")).toBeVisible();
  await page.keyboard.press("m");
  await click(page, "◇ 西侧");
  await expect(page.locator(".egBearing")).toContainText("自定航点");
  await page.keyboard.press("Escape");
  await click(page, "返回主菜单");
  await page.reload();
  await click(page, "白鹭远征");
  await click(page, "继续远征");
  await expect(page.locator(".egDot")).toBeVisible();
  await page.keyboard.press("e");
  await expect(page.locator(".egDot")).toHaveCount(0);
});
test("Survey gear puzzle, locked door and archive sequence from saved checkpoints", async ({
  page,
}) => {
  test.setTimeout(150000);
  await page.goto("/");
  const s = startTrip();
  s.x = 53;
  s.z = 121;
  s.foot = true;
  await seed(page, s);
  await page.keyboard.press("e");
  await expect(page.getByText("取回熔芯")).toBeDisabled();
  for (const n of [
    "阵列1增加",
    "阵列1增加",
    "阵列2减少",
    "阵列3增加",
    "取回熔芯",
    "返回探索",
  ])
    await click(page, n);
  await page.keyboard.press("Escape");
  await click(page, "返回主菜单");
  Object.assign(s, { x: -9, z: 298, found: ["east", "west", "log"] });
  await seed(page, s);
  await page.keyboard.press("e");
  for (const n of ["冷却泵", "加热", "存储器", "接通电源", "返回探索"])
    await click(page, n);
  await page.keyboard.press("Escape");
  await click(page, "返回主菜单");
  Object.assign(s, { x: 0, z: 313, found: [...s.found, "power"], filter: 1 });
  await seed(page, s);
  await page.keyboard.press("e");
  await click(page, "取出黑匣子");
  await click(page, "重试返航");
  await expect(page.locator(".egTop")).toContainText("沙尘暴");
});
test("Deliver a recovered recorder to the story and persist the findings", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.goto("/");
  for (const n of ["新游戏", "气闸", "宇航服"]) await click(page, n);
  const s = startTrip();
  s.found = ["east", "west", "log", "power", "core", "relay", "air", "ice"];
  await seed(page, s, true);
  await page.keyboard.press("e");
  await click(page, "确认入库");
  await expect(page.locator(".location")).toContainText("15:02");
  await expect(page.locator(".story")).toContainText("录音");
  await page.reload();
  await click(page, "继续游戏");
  await expect(page.locator(".location")).toContainText("15:02");
});
test("Optional radio investigation: calibrate direction and match the repeated recording", async ({
  page,
}) => {
  test.setTimeout(100000);
  await page.goto("/");
  const s = startTrip();
  Object.assign(s, { foot: true, x: -60, z: 153 });
  await seed(page, s);
  await page.keyboard.press("e");
  await page.getByLabel("天线方位").fill("215");
  await click(page, "锁定信号");
  await expect(page.locator(".egCard")).toContainText("西 65");
  await click(page, "返回探索");
  await page.keyboard.press("Escape");
  await click(page, "返回主菜单");
  Object.assign(s, { x: -65, z: 267, found: ["west"] });
  await seed(page, s);
  await page.keyboard.press("e");
  await page.getByLabel("回放偏移").fill("41");
  await click(page, "比对声纹");
  await expect(page.locator(".egCard")).toContainText("工牌");
});
