import { test, expect, type Page } from "@playwright/test";
function clicker(page: Page) {
  return async (...names: string[]) => {
    for (const name of names)
      await page
        .getByRole("button", { name: new RegExp("^" + name) })
        .first()
        .click({ timeout: 20000 });
  };
}
test("training → move → pause → quit → campaign: no resource loss", async ({
  page,
}) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const click = clicker(page);
  await page.goto("/");
  await click("行前简报", "追踪失联车队", "进入训练", "启动火星车");
  await expect(page.locator("canvas")).toBeVisible();
  await page.keyboard.down("w");
  await expect(page.locator(".speed")).toHaveText(/^[1-9]/, { timeout: 10000 });
  await page.keyboard.up("w");
  await page.keyboard.press("c");
  await page.keyboard.press("Escape");
  await expect(page.locator(".brief")).toContainText("行动暂停");
  await click("返回主菜单");
  await expect(page.getByText("继续游戏")).toHaveCount(0);
  await click(
    "新游戏",
    "气闸",
    "宇航服",
    "地图",
    "火星车",
    "确认行动",
    "驾驶火星车",
  );
  await expect(page.locator(".brief")).toContainText("20 分钟");
  await click("返回现场");
  await expect(page.locator(".location")).toContainText("14:42");
  expect(errors).toEqual([]);
});
test("no WebGL 2: accessible return and standard map route", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      id: string,
      ...args: unknown[]
    ) {
      return id === "webgl2" ? null : Reflect.apply(get, this, [id, ...args]);
    } as typeof get;
  });
  const click = clicker(page);
  await page.goto("/");
  await click("3D 驾驶");
  await expect(page.locator(".brief")).toContainText("WebGL 2");
  await click(
    "返回主菜单",
    "新游戏",
    "气闸",
    "宇航服",
    "地图",
    "太阳能阵列",
    "确认行动",
  );
  await expect(page.locator(".location")).toContainText("太阳能阵列");
});
