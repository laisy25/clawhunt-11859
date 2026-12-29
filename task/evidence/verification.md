# 验证记录｜屿安湾 · 24 小时潮汐风险图

本文件记录参考实现的实跑结果、环境、覆盖范围、未验证边界与已知取舍。所有结果都可按下面命令重跑；原始逐项结果在 `qa/`。这是交付方自行验证，不是第三方认证。

## 1. 环境

- Windows 11 家庭版（NT 10.0.26300），x64。
- Node.js v24.14.0（npm 11.9.0）。
- Python 3.14.0，Playwright 1.62.0。
- Chromium 151.0.7922.34、Firefox 153.0、WebKit 26.5（Playwright 自带构建）。
- 页面通过 `file:///.../reference/index.html` 直接打开；交互检查在一个浏览器上下文中完成，全程收集请求、控制台错误与页面异常。
- 减少动态在独立上下文中用 `reduced_motion="reduce"` 模拟。
- 截图与导出文件：Chromium 的 4 张截图在 `task/evidence/screenshots/`；Firefox / WebKit 的截图与三个引擎的 16:00 导出 SVG 在 `qa/artifacts/`。

## 2. 可复跑命令

在题包根目录：

```sh
cd reference
node build-data.cjs --check
npm test
cd ..
python qa/oracle.py --check
python qa/browser_check.py --browser chromium   # 或 firefox / webkit / all
python qa/mutation_check.py
```

可选安装（只有跑浏览器脚本才需要）：

```sh
python -m pip install -r qa/requirements.txt
python -m playwright install chromium firefox webkit
```

页面本身不需要 Node、Python、Playwright 或网络；运行 `index.html` 即可。`npm start` 也只是可选的本地静态服务器。

## 3. 实跑结果

| 检查 | 结果 | 证据 |
| --- | --- | --- |
| 数据与 `data.js` 一致性 | `node build-data.cjs --check` 通过 | 终端输出；`reference/tests/data-consistency.test.cjs` |
| Node 单元测试 | 15/15 通过 | `npm test`；覆盖规则边界、9 个抽样时刻、峰值、路线/避难点去重、改输入、数据契约 |
| 独立 Python 复算 | 通过 | `python qa/oracle.py --check`；输出 `task/evidence/expected-metrics.json`（25 个整点 + 改输入验证） |
| 浏览器验收（Chromium） | 33/33 通过 | `qa/qa-results.json` |
| 浏览器验收（Firefox） | 33/33 通过 | `qa/qa-results-firefox.json` |
| 浏览器验收（WebKit） | 33/33 通过 | `qa/qa-results-webkit.json` |
| 改输入验证 | 通过 | `qa/mutation-check.json`：00:00 潮位 0.90→1.70 后，00:00 显示受淹 2、受影响 7,300、开放 1 个避难点（S1）、容量 8,000、余量 700、路线 2；`app.js`/`model.js`/`index.html` 未写死 13,100、6,400、16:00、3.22 等汇总值 |
| 导出 SVG | XML 可解析 | `qa/artifacts/chromium-export-16h.svg`（Firefox/WebKit 同名变体）；无 script/image/外部引用；7 个片区路径、5 个受淹片区、5 条启用路线；无选中态 |
| 截图 | 已生成 | `task/evidence/screenshots/chromium-01-initial-1440.png`、`chromium-02-peak-1440.png`、`chromium-03-peak-768.png`、`chromium-04-peak-390.png` |

浏览器检查共 33 项，分组：A 交付与启动 4 项、B 功能与交互 16 项、C 视觉与布局 7 项、D 导出 2 项、E 无障碍与减动态 4 项。完整编号与值见 `qa/qa-results.json` 的 `checks`，每项有 `id`、`section`、`name`、`pass`、`detail`。

## 4. 覆盖了什么

- **规则**：淹没/警戒/安全按 0.01 m 取整比较；00:00、01:00、08:00、09:00、10:00、11:00、12:00、14:00、15:00、16:00、20:00、24:00 的抽样结果与独立 oracle 一致；峰值 16:00、3.22 m。
- **派生量**：受影响人口、占全域比例、启用路线、开放避难点（按终点去重）、开放容量、容量余量；08:00 的 2/7,300/1/8,000/700，16:00 的 5/13,100/4/19,500/6,400，24:00 的 2/7,300/1/8,000/700。
- **交互**：初始不自动播放；滑块/前后小时/跳到峰值；播放 900 ms/小时；到 24:00 停止并显示“重播”；重播回 00:00；播放中手动操作暂停；暂停 1.2 s 时间不变；片区点击/Enter/Space 选中、Esc 取消；详情字段；live region 手动播报与播放期间不逐小时打断。
- **导出**：`yuan-bay-tide-16h.svg`；导出内容含题注、7 个片区、5 个受淹、5 条启用路线；无脚本/图片/外部引用/选中描边/选中类。
- **视觉与布局**：1440/1024/768/390/360 无整页横向溢出；390 下地图容器可横向滚动；片区标签互不重叠且在地图内；三档状态填充互异；受淹斜纹可见；主要色对对比度最低约 4.5:1 以上（实际最低见 `qa-results.json` C5）；按钮高度 ≥40 px；1440 下片区名渲染高度 ≥11 px。
- **无障碍**：`lang=zh-CN`、主标题、SVG title/desc、7 个片区 `role=button` + `tabindex=0` + `aria-pressed`、滑块 label、live region `role=status`/`aria-live=polite`、0 外部请求、Tab 可达主要控件。
- **减少动态**：海浪/启用路线动画 `animation-name: none`、片区过渡 `0s`；不自动播放；手动操作与主动播放仍可用。
- **离线**：页面请求仅来自本地 `file://`；没有 http(s) 请求、失败资源、console error 或 pageerror。

## 5. 未验证 / 边界

- 未在 macOS 上的 Safari 实测；WebKit 26.5 的 Linux/Windows 构建只是近似，不等同 Safari。
- 未用真实读屏软件（NVDA、VoiceOver）逐句试听；只验证了 ARIA 属性、live region 文本与可访问名称。
- 未在真实手机/平板触摸设备上测试；390/360 为桌面浏览器视口仿真。
- 没有第三方人工视觉评审或用户可用性测试；V6 是本项目按 rubric 硬缺陷口径自查。
- 没有做长时间性能/内存基准；参考实现规模很小（零运行时依赖、单页），未做大屏/超长数据压力测试。
- 没有接入真实地理数据或真实预警；地图为示意几何，片区形状、路线走向、人口和潮位均为合成。
- 没有做 Safari 之外的其他小众浏览器、强制高对比度模式或 200% 系统缩放的完整矩阵。
- 浏览器自动检查只覆盖可自动判定的布局/状态/数值/导出/减动态；审美与“是否像一张真实公告图”的主观判断不在自动覆盖内。

## 6. 过程中发现并修复的问题

- 片区标签层最初覆盖在片区之上并拦截点击；给标注层/路线/避难点/装饰层加 `pointer-events: none`，保留地图滚动区域与片区的键盘可达性。
- 初始版本受淹状态文字对比度约 4.33:1，低于 4.5:1；把受淹文字改为 `#6a1c12`（约 5.11:1），警戒文字改为 `#5e4309`（约 6.17:1）。
- 页面初版 HTML 里留有“16:00 / 3.22 / 5”等首屏回退文字；为避免被误认为硬编码，改为加载中占位，所有数值由 `data.js` → `model.js` 计算后写入；改输入验证确认没有残留写死值。
- 修复 `data.js` 生成与输入的一致性检查、Node 测试 glob 在 Windows 下的写法（`node --test "tests/*.test.cjs"`）。
- 初始 1440 截图原先在 16:00 → 00:00 切换后立即截取，0.4 s 的颜色/斜纹过渡尚未结束，会出现“标签已是安全、填充仍是旧色”的中间态；QA 脚本改为切换后等待 650 ms 再截，并用三引擎重新生成 00:00 与 16:00 截图。C1/C5 的颜色与对比度取样也在 16:00 切换后等待 650 ms，避免记录到过渡中的颜色尾数。功能、规则与数值未变。
- 修正 done 早于验收的表述：本文件只记录实际跑过的命令与结果，不代替买方验收。

## 7. 结论

参考实现覆盖了 rubric 的 V/F/Q 要求；除第 5 节列出的边界外，自动化与人工自查未发现未解决项。题目包四部分、授权、去重记录与来源披露见根 `README.md`、`provenance/` 与本目录其他文件。
