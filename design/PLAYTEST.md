# 首章探索版 · 评审记录

从 V0.2 迭代到 V0.3。下列版本依次累加，每次提交均包含对应的单文件 ZIP。对比时建议解压到不同目录，保留原存档。新游戏会替换当前浏览器在该地址下的本地进度。

| 试玩包 | 这一版要解决的问题 | 可以亲手验证的变化 |
| --- | --- | --- |
| [01 引导](https://github.com/Aphlion-Fan/mars-solitude/raw/8877fa9a387ed6698f13a39adc2644f22c27fab4/Mars-Solitude.zip) | 找不到操作入口 | 开局按 G 展开提示，出舱前查看目的地与折返预算 |
| [02 工程](https://github.com/Aphlion-Fan/mars-solitude/raw/5be2e07428e64f4cae3d371c579e127de626d456/Mars-Solitude.zip) | 选择答案就完成维修 | 旋转接片，观察电流停在哪里。转动一个接片后刷新。两种供电方式的补偿相位不同 |
| [03 寻踪](https://github.com/Aphlion-Fan/mars-solitude/raw/434c83a94679793909773ff1dc621013d6b3a681/Mars-Solitude.zip) | 额外地点缺少调查动机 | 在任意两个测向点取证，推算新坐标。现场的设备用途只能选一次 |
| [04 影像](https://github.com/Aphlion-Fan/mars-solitude/raw/da1174aac5216d14cb6b7dfd8821896ec4d1d24d/Mars-Solitude.zip) | 只点标好的热点就能拿到情报 | 在全景中定位目标。鼠标点击取景，键盘方向键微调，回车识别。对照取证前后的地图 |
| [05 行程与回顾](https://github.com/Aphlion-Fan/mars-solitude/raw/e677d979591ae08ba6ee8b6be2404cedcaa0a46c/Mars-Solitude.zip) | 多次中转时成本不直观，结局看不出探索成果 | 地图比较最多三条可用路线。行动回顾列出到访地点、发现、选择及遗留线索 |

## 建议对照的两次游玩

第一轮只看主任务，尝试尽快恢复通信。第二轮留意相机、现场的测向数据和队员留下的标记。比较两次出发的路线、剩余电力、结局电文与行动回顾。紧张来自每次确认后的时间成本，查看提示和反复调整仪器不计时。

## 还需要真人试玩验证的部分

记录初次进入气闸和第一次维修分别花费几分钟，在哪一步需要提示，能否说明取舍，以及发报前是否主动追查脉冲。自动测试验证可达性和数值，无法代替首次玩家对引导、节奏和趣味性的评价。

## 复测

- 用 npm test 验证模拟、接线、调频、方位组合、相机识别、分支互斥和跨沙尘窗口行程。
- 用 npm run e2e 在生产构建中验证浏览器交互和旧存档。已安装的系统 Chromium 可通过 CHROMIUM_PATH 指定。
- 用 npm run offline 生成离线包。将 OFFLINE_HTML 设为解压后 HTML 的绝对路径，执行 npx playwright test -g '完整调查路线'。该测试在浏览器断网后从本地读取 HTML，拦截一次页面请求提供文件内容。与桌面浏览器直接双击打开时的本地文件权限可能不同。

## 各版实机画面

<details>
<summary>展开查看，含探索线索</summary>

### 01　逐步指引
![任务指引](review/guide.jpg)

### 02　布设回路
![接线板](review/wires.jpg)

### 03　交叉定位
![寻踪方位](review/plot.jpg)

### 04　山脊相机
![相机取景](review/v4photo.jpg)

### 05　行程规划
![比较路线](review/planner.jpg)

</details>
