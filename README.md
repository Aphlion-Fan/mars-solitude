# 火星：孤境 · MARS: SOLITUDE

![七号舱](public/art/hero.webp)

中文桌面 Web 互动小说。V0.2 首章《独在火星》从 SOL 017 14:32 的断电告警开始，到工程师发出第一份生还报告为止。后续通信回复、远征和返航留待后续章节。

## 启动

[下载离线版](https://github.com/Aphlion-Fan/mars-solitude/raw/refs/heads/main/Mars-Solitude.zip)。解压后用桌面版 Chrome 或 Edge 打开 Mars-Solitude.html。全部资源内嵌，存档与在线版独立。更新游戏后可用 npm run offline 重新打包，需要系统安装 zip。

使用 Node.js 22.12+ 或 24 和 npm。在项目目录运行以下命令。

```sh
npm ci
npm run dev
```

打开终端打印的网址。生产版执行 `npm run build`，将整个 dist 目录放在静态 HTTP 服务器上。构建使用相对资源路径。

## 操作

- 点击圆点、底部行动或 H 热点列表。Tab 选取，Enter 执行，Esc 返回或暂停。
- M 地图，I 背包，J 日志。日志中有额外录音文字与维修线索。右上角可调整字号、环境音、字幕与动态效果。
- 阅读不走时。移动、维修和等待先显示执行后的读数。气闸穿戴后可以出舱。制氧机只在舱内补氧，断电停机后需手动重启。
- 本地 IndexedDB 单存档，写入期间以 localStorage 暂存。失败时可回到最近氧气高于 25、水量高于 1 L 的舱内存档，并保留已读档案。新游戏会清除原进度。建议同一浏览器只开一个游戏标签。
- 两个成功结局后均可自由探索。重新选择维修路线需开始新游戏。

## 内容与维护

React、TypeScript、Zustand 及 inkjs。src/world.ts 负责校验、资源结算与一次性事件。src/scenes.json 保存归一化热点。src/devices.json 保存操作地点和用时。src/events.json 和 archive.json 分别提供短叙事与完整日志。编辑 story.ink 后运行 `npm run ink` 并提交编译后的 JSON。声音由 Web Audio 本地合成。

每 Sol 为 1480 分钟，06:00 到 18:00 为日照，17:00 到 19:00 有沙尘。出发时遇沙尘额外耗时 10 分钟。供电方案在维修结束后生效。所有计时以游戏开场为 tick 原点。工程数值仅用于游戏。

## 验证

```sh
npm test
npx playwright install chromium
npm run e2e
```

可设置 CHROMIUM_PATH 指向系统 Chromium。浏览器测试会先构建，随后在 127.0.0.1 的 4174 端口启动测试服务。

| 验收 | 覆盖 |
| --- | --- |
| T01–T02 | 开局告警、地图解锁、五个地点、沙尘绕行 |
| T03–T04 | 主路与旁路、昼夜变化、制氧停机与重新供电、时间余量 |
| T05–T06 | 三种结局、录音改变发报、维修后立即刷新、失败重试 |
| T07 | Chromium 1280×720 和 1920×1080，键盘选取、对话框及返回 |
| T08 | [镜头与材质参考](design/ART.md)，人工检查画面、标识和热点 |

自动化通关不能测量首次游玩时长、玩家独立维修率或审美偏好。这些指标需邀请真实玩家验证。项目沿用设计文档的 Ares / HAB 背景设定，商业发行前须复核相关权利。
