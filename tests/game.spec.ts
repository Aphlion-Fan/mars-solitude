import { test, expect, type Page } from "@playwright/test";
function controls(p: Page) {
  const click = async (...names: string[]) => {
    for (const name of names)
      await p
        .getByRole("button", { name: new RegExp("^" + name) })
        .first()
        .click();
  };
  const go = (site: string) => click("地图", site, "确认行动");
  return { click, go };
}
for (const main of [true, false]) {
  test(
    "T06–08 " + (main ? "主路及补给点" : "旁路与即时刷新"),
    async ({ page: p }) => {
      const errors: string[] = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.setViewportSize(
        main ? { width: 1920, height: 1080 } : { width: 1280, height: 720 },
      );
      const { click, go } = controls(p);
      await p.goto("/");
      await click("新游戏");
      await expect(p.locator(".story")).toContainText("24%");
      await p.keyboard.press("Tab");
      await expect(p.locator(".point").first()).toBeFocused();
      await p.keyboard.press("Enter");
      await click("诊断母线", "气闸", "宇航服");
      if (main) {
        await go("火星车");
        await click("驾驶舱", "取备用连接器", "驾驶台");
        await go("补给点");
        await click("录音机", "货箱", "配件", "确认行动");
        await go("火星车");
        await go("居住舱");
      }
      await go("太阳能阵列");
      await click(
        "接线箱",
        "检查接头",
        main ? "重接主路" : "旁路供电",
        "确认行动",
      );
      const before = await p.locator(".meters").innerText();
      await p.reload();
      await click("继续游戏");
      expect(await p.locator(".meters").innerText()).toBe(before);
      await expect(p.locator(".mission")).toContainText("前往通信站");
      await go("通信站");
      if (main) {
        await expect(p.locator(".choices")).toContainText("电力不足");
        await click("背包", "补氧", "确认行动");
        await go("居住舱");
        await go("火星车");
        await click("电池", "确认行动");
        await go("居住舱");
        await go("通信站");
      }
      await click(
        "维护记录",
        "天线",
        "确认行动",
        "接收器",
        "08",
        "确认行动",
        main ? "发送私人留言" : "发送任务报告",
        "确认行动",
      );
      await expect(p.locator("dialog")).toContainText(
        main ? "稳定恢复" : "临时维持",
      );
      if (main) await expect(p.locator("dialog")).toContainText("西南站录音");
      await click("继续探索", "日志");
      await expect(p.locator("dialog")).toContainText("接头");
      expect(errors).toEqual([]);
    },
  );
}
test("C / 失败重试保留录音档案", async ({ page: p }) => {
  const { click, go } = controls(p);
  await p.goto("/");
  await click("新游戏", "交接日志", "气闸", "宇航服");
  await go("火星车");
  await go("补给点");
  await click("录音机");
  for (let i = 0; i < 10; i++) await click("背包", "原地等待", "确认行动");
  await click("背包", "原地等待", "仍要冒险");
  await expect(p.locator("dialog")).toContainText("氧气耗尽");
  await click("从安全存档重试", "日志");
  await expect(p.locator("dialog")).toContainText("行车录音");
  await p.keyboard.press("Escape");
  await expect(p.locator(".location")).toContainText("居住舱");
});
test("指引可逐级展开，定位与查看路线不耗时间", async ({ page: p }) => {
  const { click } = controls(p);
  await p.goto("/");
  await click("新游戏");
  await expect(p.locator(".lead")).toHaveAccessibleName("能源终端");
  await p.keyboard.press("g");
  await p.getByText("给我一个具体提示").click();
  await click("定位下一步", "诊断母线", "气闸", "宇航服", "地图", "太阳能阵列");
  await expect(p.locator(".travel-note")).toContainText("折返");
  await p.keyboard.press("Escape");
  await p.keyboard.press("Escape");
  await expect(p.locator(".location")).toContainText("14:32");
});
