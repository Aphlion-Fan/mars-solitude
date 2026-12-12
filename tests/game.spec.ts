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
        ...(main
          ? ["B1", "B1", "A1", "A2", "A3", "A3", "A3", "B3", "B3"]
          : ["B1", "C1", "C2", "C3", "C3", "B3", "B3", "B3"]),
        "接入回路",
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
      await click("维护记录", "天线", "确认行动", "接收器", "手动调频");
      await expect(
        p.getByText("锁定信号", { exact: false }).last(),
      ).toBeDisabled();
      await p.getByRole("slider", { name: "频道" }).focus();
      for (let i = 0; i < 5; i++) await p.keyboard.press("ArrowRight");
      await p.getByRole("slider", { name: "相位" }).focus();
      for (let i = 0; i < (main ? 2 : 6); i++)
        await p.keyboard.press("ArrowRight");
      await click(
        "锁定信号",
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
test("接片转动后立即刷新，保留形状且未扣维修费", async ({ page: p }) => {
  const { click, go } = controls(p);
  await p.goto("/");
  await click("新游戏", "气闸", "宇航服");
  await go("太阳能阵列");
  await click("接线箱", "检查接头", "旁路供电", "B1");
  await p.reload();
  await click("继续游戏", "接线箱", "旁路供电");
  await expect(p.locator(".live").first()).toHaveAccessibleName("B1 下左");
  await expect(p.locator(".location")).toContainText("14:52");
  await expect(p.getByText("等待线路连通", { exact: false })).toBeDisabled();
});
for (const saveLight of [true, false])
  test(
    "寻踪与峡谷 / " + (saveLight ? "回应信标" : "拆取电芯"),
    async ({ page: p }) => {
      const { click, go } = controls(p);
      await p.goto("/");
      await click("新游戏", "能源终端", "诊断母线", "气闸", "宇航服");
      await go("太阳能阵列");
      await click("检修盒", "寻踪", "坐标 D3");
      await expect(p.getByText("写入地图", { exact: false })).toBeDisabled();
      await click("坐标 D4", "写入地图");
      await go("石拱峡");
      await click("探测器", "靴印");
      if (saveLight) {
        await click(
          "信标",
          "长按",
          "清空",
          "短按",
          "短按",
          "长按",
          "短按",
          "短按",
          "点亮引航灯",
          "确认行动",
        );
        await go("通信站");
        await expect(p.locator(".location")).toContainText("通信站");
      } else {
        await click("电芯", "确认行动", "背包", "接入便携电芯", "确认行动");
        await expect(p.locator(".meters")).toContainText("38%");
        await click("地图");
        await expect(p.locator("dialog")).toContainText("需点亮峡谷引航灯");
      }
    },
  );
test("山脊回放支持鼠标取证、键盘微调与路线解锁", async ({ page: p }) => {
  const { click, go } = controls(p);
  await p.goto("/");
  await click("新游戏", "山脊相机");
  const frame = p.locator(".panorama");
  const size = (await frame.boundingBox())!;
  await frame.click({
    position: { x: size.width * 0.11, y: size.height * 0.39 },
  });
  await click("识别目标");
  await expect(p.locator(".findings")).toContainText("只需十分钟");
  await frame.click({
    position: { x: size.width * 0.45, y: size.height * 0.75 },
  });
  await frame.focus();
  await p.keyboard.press("ArrowRight");
  await p.keyboard.press("ArrowRight");
  await p.keyboard.press("Enter");
  await expect(p.locator(".findings")).toContainText("林岚");
  await p.keyboard.press("Escape");
  await click("气闸", "宇航服");
  await go("火星车");
  await go("太阳能阵列");
  await expect(p.locator(".location")).toContainText("14:52");
});
test("兼容 v0.2 既有维修存档", async ({ page: p }) => {
  await p.goto("/");
  await p.evaluate(async () => {
    const current = {
      schemaVersion: 1,
      site: "solar",
      time: 902,
      oxygen: 72,
      energy: 18,
      water: 12.5,
      generator: true,
      bottles: 0,
      tanks: 0,
      history: ["start", "suit", "solar", "inspect", "bridge"],
      stamps: { start: 872, suit: 872, solar: 892, inspect: 892, bridge: 902 },
      letter: "",
      end: "",
    };
    const safe = {
      ...current,
      site: "hab",
      history: ["start", "suit"],
      time: 872,
      oxygen: 78,
      energy: 24,
      water: 12.6,
    };
    await new Promise<void>((resolve, reject) => {
      const r = indexedDB.open("mars-solitude", 1);
      r.onsuccess = () => {
        const tx = r.result.transaction("mission", "readwrite");
        tx.objectStore("mission").put(
          {
            current,
            safe,
            archive: current.history,
            schemaVersion: 1,
            revision: 5,
          },
          1,
        );
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      };
    });
  });
  await p.reload();
  const { click, go } = controls(p);
  await click("继续游戏");
  await expect(p.locator(".mission")).toContainText("前往通信站");
  await go("通信站");
  await click("天线", "确认行动", "接收器", "手动调频");
  await expect(p.locator(".wave")).toBeVisible();
});
test("规划中转行程可以取消再执行", async ({ page: p }) => {
  const { click } = controls(p);
  await p.goto("/");
  await click(
    "新游戏",
    "交接日志",
    "气闸",
    "宇航服",
    "地图",
    "比较路线",
    "补给点",
    "最快",
  );
  await expect(p.locator("dialog")).toContainText("火星车 → 补给点");
  await p.keyboard.press("Escape");
  await expect(p.locator(".location")).toContainText("14:32");
  await click("补给点", "最快", "确认行动");
  await expect(p.locator(".location")).toContainText("补给点");
  await expect(p.locator(".location")).toContainText("15:32");
  await expect(p.locator(".meters")).toContainText("66%");
});
test("完整调查路线 / 影像、捷径、测向、信标、发报及行动回顾", async ({
  page: p,
}) => {
  const { click, go } = controls(p);
  if (process.env.OFFLINE_HTML) {
    await p.context().setOffline(true);
    await p.route("http://offline.invalid/game.html", (r) =>
      r.fulfill({ path: process.env.OFFLINE_HTML }),
    );
    await p.goto("http://offline.invalid/game.html");
  } else await p.goto("/");
  await click("新游戏", "能源终端", "诊断母线", "山脊相机");
  const frame = p.locator(".panorama");
  const size = (await frame.boundingBox())!;
  for (const [x, y] of [
    [0.11, 0.39],
    [0.5, 0.75],
    [0.78, 0.14],
  ]) {
    await frame.click({ position: { x: size.width * x, y: size.height * y } });
    await click("识别目标");
  }
  await expect(p.locator(".optics")).toContainText("3 / 3");
  await p.keyboard.press("Escape");
  await click("气闸", "宇航服");
  await go("火星车");
  await click("驾驶舱", "取备用连接器");
  await go("太阳能阵列");
  await click(
    "检修盒",
    "接线箱",
    "检查接头",
    "重接主路",
    "B1",
    "B1",
    "A1",
    "A2",
    "A3",
    "A3",
    "A3",
    "B3",
    "B3",
    "接入回路",
    "确认行动",
  );
  await click("寻踪", "坐标 D4", "写入地图");
  await go("石拱峡");
  await click(
    "靴印",
    "探测器",
    "信标",
    "短按",
    "短按",
    "长按",
    "短按",
    "短按",
    "点亮引航灯",
    "确认行动",
  );
  await go("通信站");
  await click("天线", "确认行动", "接收器", "手动调频");
  await p.getByRole("slider", { name: "频道" }).focus();
  for (let i = 0; i < 5; i++) await p.keyboard.press("ArrowRight");
  await click(
    "相位增加",
    "相位增加",
    "锁定信号",
    "确认行动",
    "发送私人留言",
    "确认行动",
  );
  await expect(p.locator("dialog")).toContainText("左靴");
  await p.locator(".recap summary").click();
  await expect(p.locator(".recap")).toContainText("5 处地点");
  await expect(p.locator(".recap")).toContainText("打通东脊小径");
  await click("继续探索");
});
