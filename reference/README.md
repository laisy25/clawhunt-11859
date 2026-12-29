# 参考实现｜屿安湾 · 潮汐风险图

零依赖静态页。直接打开 `index.html` 即可；不需要联网、账号、密钥或后端。

## 运行

```text
双击 index.html
```

或者：

```sh
npm start          # http://127.0.0.1:4173/index.html（零依赖 Node 静态服务器）
```

`index.html` 通过三个普通 `<script>` 引入：`data.js`（生成的数据）、`model.js`（纯函数计算）、`app.js`（DOM/交互）。不依赖 ES module 或 fetch，因此 `file://` 也能运行。

## 文件

| 文件 | 作用 |
| --- | --- |
| `index.html` | 页面结构、SVG 地图骨架、地图内静态样式（`#map-style`，导出时会带入导出文件） |
| `styles.css` | 页面布局、面板、响应式与所有动画（海浪、路线流动、过渡、减少动态） |
| `data.js` | **生成文件**：由 `build-data.cjs` 从 `../task/input/data` 合成，挂到 `window.TIDEWATCH_DATA` |
| `model.js` | 纯函数计算：状态规则、峰值、汇总、格式；同时被页面和 Node 测试使用（UMD） |
| `app.js` | 数据驱动渲染地图、时间轴/播放、片区选择、详情、live region、导出 |
| `build-data.cjs` | 读取四份输入并校验（7 片区/25 时刻/4 避难点/7 路线、人口合计、路线端点），生成 `data.js`；`--check` 只校验 |
| `server.mjs` | 可选的本地静态服务器；页面运行不依赖它 |
| `tests/` | Node 内置测试；`tests/model.test.cjs`（规则/数值/边界）与 `tests/data-consistency.test.cjs`（数据契约与生成一致性） |
| `package.json` | scripts：`start`、`test`、`build:data`、`check:data`；无 dependencies |

## 改数据

1. 编辑 `../task/input/data/` 下的 `districts.json`、`tide-forecast.csv`、`shelters.json` 或 `routes.json`；
2. 在本目录运行 `node build-data.cjs`，生成新的 `data.js`；
3. 重新打开 `index.html`。

`node build-data.cjs --check` 会检查 `data.js` 是否与当前输入一致；`npm test` 也会检查。页面所有数值都由 `model.js` 从数据计算，不应写死；唯一写死的业务常量是 0.01 m 的取整精度和 0.30 m 的警戒差值（后者来自 `meta.advisory_margin_m`，可改数据）。

如果修改了 `hour` 数量，需要同步调整时间轴上限；本题固定为 00:00–24:00 共 25 个整点。

## 行为约定

- 初始 00:00，不自动播放；峰值文案由数据计算（16:00 / 3.22 m / 5 个片区）。
- 滑块 0–24、步长 1；上一小时 / 下一小时 / 跳到峰值 / 播放-暂停 / 重播 / 导出。
- 播放每 900 ms 前进 1 小时；到 24:00 自动停止并显示“重播”；重播从 00:00 开始。播放中手动操作先暂停，暂停后时间不变。
- 规则：淹没 = 潮位 ≥ 标高；警戒 = 低于标高且差值 < 0.30 m；其余安全（0.01 m 取整）。
- 路线启用只取决于起点片区是否淹没；开放避难点按路线终点去重；容量余量 = 开放容量 − 受影响人口。
- 点击/Enter/Space 选择片区；再次操作或 Esc 取消；详情含标高、人口、潮位关系、避难点、路线与启用状态；`aria-pressed` 同步。
- live region 在手动切换时刻时播报摘要；播放过程中不逐小时打断，暂停时播报最终状态。
- `prefers-reduced-motion: reduce`：海浪、路线流动与过渡停止；仍不自动播放；手动操作与用户主动播放可用。
- 导出：`yuan-bay-tide-HHh.svg`（如 `yuan-bay-tide-16h.svg`）；独立 XML，带题注、当前状态与启用路线；无脚本/图片/外部引用/选中描边。
- 窄屏（≤760px）地图在自身容器内横向滚动，页面不横向滚动；桌面左右两栏。

## 设计与实现要点

- 地图由数据渲染：`app.js` 创建片区 `<g>`、路线 `<path>`、避难点 `<g>`、片区标注与潮位标尺；装饰（海、海岸线、等高线、罗盘）是静态 SVG。
- 计算与渲染分离：`model.js` 的 `stateAt()` 对任一时刻返回 rows、淹没/警戒、启用路线、开放避难点、容量与余量；app 不保存派生计数。
- 状态不只靠颜色：片区标注始终显示“安全/警戒/淹没”；受淹片区叠加斜纹；aria-label 含状态与潮位差；启用路线有流动动画，未启用路线保持弱虚线。
- 导出：克隆 `#map-svg`，移除交互属性、选择态与选择描边；把 `#map-style` 的静态样式放进 `<style>`，追加题注条并扩大 viewBox；不引入脚本或外链。地图动画样式只在 `styles.css`，因此不会被导出。
- 键盘：片区 `role=button`、`tabindex=0`、Enter/Space；滑块原生键盘；document 级 Esc 清除选择；焦点在片区上时用独立描边路径显示焦点。
- 无障碍：`lang=zh-CN`；SVG `<title>`/`<desc>`；滑块关联 `<label>`；`#live` 是 `role=status` + `aria-live=polite`；按钮有可读文案与 `aria-label`。

## 测试

```sh
npm test                                  # 15 项，Node 内置 test runner；无依赖
node build-data.cjs --check               # 输入与 data.js 一致性
```

浏览器验收与独立复算在包根的 `qa/`：

```sh
python qa/oracle.py --check
python qa/browser_check.py --browser chromium   # 或 firefox / webkit / all
python qa/mutation_check.py
```

最近一次结果见 `../task/evidence/verification.md`。浏览器测试依赖 Playwright（测试工具，不是页面运行时依赖）。

## 已知边界

- 页面只用系统字体；不同系统的中文字形会略有差异。
- 未在 macOS Safari、真实读屏软件、真实手机触摸设备上测试；详见 `../task/evidence/verification.md` 第 5 节。
- 地图是虚构示意；片区形状、路线、人口、潮位不对应真实地理或真实预警。
- 不连接后端、不读写本机存储；刷新回到 00:00。

## 许可

代码 MIT；文档、数据、图形与截图 CC BY 4.0。详见包根 `LICENSE`、`LICENSE-ASSETS.md`、`NOTICE.md`。
