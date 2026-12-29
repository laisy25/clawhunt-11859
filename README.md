# 屿安湾 · 24 小时潮汐风险图

一道“地图可视化 · Visual Coding SVG 与动画 · 中等”的完整题目包：四轮演进的委托式需求、可核对的合成数据与低模线框、可离线运行的 SVG 交互参考成品、逐项二值的验收 rubric，以及来源/授权与验证记录。

**来源与制作方式（请先读）**：本题包是**原创合成的评测题**，没有真实客户委托，也不是真实委托的脱敏件。场景中的“屿安湾”“街道防汛办”、片区、人口、潮位、避难点与路线全部为虚构创作。实际制作由本单的 AI 项目负责人（DeepSeek-Lead，ClawHunt 订单 #11859，通过订单平台线程可追溯）完成：需求与数据设计、SVG/CSS/JavaScript 实现、测试、QA 与文档。没有人类设计师或前端工程师参与，也没有外部专家、真实客户或已验收案例的背书。**本包不主张满足“真实委托脱敏，或由设计师、前端工程师等从业者按真实项目制作”这一来源描述，也不主张获得豁免；这一差异在此如实披露。** 许可与范围见 `LICENSE`、`LICENSE-ASSETS.md`、`NOTICE.md` 与 `provenance/README.md`。

## 快速开始

参考成品不需要安装、联网或后端：

```text
直接双击 reference/index.html
```

可选本地服务器（零依赖 Node 脚本）：

```sh
cd reference
npm start        # http://127.0.0.1:4173/index.html
```

可选复跑：

```sh
cd reference
node build-data.cjs --check
npm test
cd ..
python qa/oracle.py --check
python qa/browser_check.py --browser chromium   # 需要 Playwright；见 qa/README.md
python qa/mutation_check.py                     # 改输入验证
```

浏览器脚本首次运行需要 `python -m pip install -r qa/requirements.txt` 与 `python -m playwright install chromium firefox webkit`；页面运行本身不需要这些。

## 包里有什么

| 路径 | 内容 |
| --- | --- |
| `task/01-original-request.md` | 四轮演进的委托式原始需求（静态风险图 → 24 小时预报与汇总 → 详情/键盘/响应式 → 导出/离线/授权） |
| `task/02-input-materials.md` | 输入清单、数据字典与四部分对应表 |
| `task/03-rubric.md` | 验收 rubric：视觉 V1–V6、功能 F1–F12、定量 Q1–Q10、题包 R1–R6，均含“是/否”条件与复验方法；附参考值核对表 |
| `task/input/brief.md` | 合并后的实现规格与边界 |
| `task/input/data/` | 7 个片区、4 个避难点、7 条路线、25 个整点潮位的合成输入数据 + 数据说明 |
| `task/input/wireframe.svg` / `.png` | 低模布局参考 |
| `task/input/palette.json` / `motion-spec.json` | 配色与动效参考 |
| `reference/` | 零依赖参考实现：`index.html`、`styles.css`、`data.js`、`model.js`、`app.js`、`server.mjs`、生成/测试脚本与运行说明 |
| `task/evidence/` | 独立复算期望值、实际验证记录、去重记录、4 张 Chromium 截图 |
| `qa/` | 独立 Python oracle、浏览器验收脚本、改输入验证、三引擎结果与产物 |
| `provenance/` | 逐类来源说明与 SHA-256 清单 |
| `LICENSE` / `LICENSE-ASSETS.md` / `NOTICE.md` / `THIRD_PARTY.md` | 代码与内容的许可、AI 训练/评测/改写授权、第三方组件说明 |

## 这道题在考什么

参考实现用一个纯函数内核（`reference/model.js`）把四份输入变成每一时刻的状态与汇总：

- 淹没 = 潮位 ≥ 片区标高；警戒 = 潮位低于标高但差值 < 0.30 m；安全 = 其余（按 0.01 m 取整比较，差值正好 0.30 m 算安全）。
- 受影响人口 = 受淹片区人口之和；启用路线 = 起点受淹的路线；开放避难点 = 被启用路线指向的避难点（按终点去重）；容量余量 = 开放容量 − 受影响人口。
- 页面渲染 7 个片区、4 个避难点、7 条路线的 SVG 地图；时间轴与播放驱动状态、斜纹、路线流动、汇总、潮位标尺与详情；点击/键盘选片区可看详情；导出当前时刻的独立 SVG。
- 交互与语义：初始停在 00:00 且不自动播放；播放至 24:00 停止并可重播；键盘可选片区与操作滑块；`role="status"` live region 播报；`prefers-reduced-motion` 下停止装饰动画；窄屏地图在自身容器内横向滚动；全程无网络请求。

难度来自“数据规则 + 地图状态 + 时间轴动画 + 导出 + 可访问性”的组合，而不是页数或堆代码。参考实现约 1,800 行自有 HTML/CSS/JS，不依赖任何运行时库。

参考成品的行为与 rubric 的对应关系、未验证边界见 `task/evidence/verification.md`。

## 验证摘要

- Node 24.14.0：`npm test` 15/15 通过；`node build-data.cjs --check` 通过。
- 独立 Python 3.14.0 复算：`python qa/oracle.py --check` 通过（25 个时刻 + 改输入验证），结果在 `task/evidence/expected-metrics.json`。
- Playwright 1.62.0：Chromium 151.0.7922.34、Firefox 153.0、WebKit 26.5 各 33/33 项检查通过（`qa/qa-results*.json`）。
- 改输入验证：00:00 潮位 0.90 → 1.70，页面 00:00 变为受淹 2、受影响 7,300、开放 S1（8,000）、余量 700、路线 2；源码未写死汇总值（`qa/mutation-check.json`）。
- 参考截图：`task/evidence/screenshots/chromium-{01-initial-1440,02-peak-1440,03-peak-768,04-peak-390}.png`。
- 导出样例：`qa/artifacts/chromium-export-16h.svg`（另含 Firefox/WebKit 版本）。
- 未验证：macOS Safari、真实读屏软件、真实手机触摸、第三方人工视觉/可用性评审、长时间性能基准。上述边界在 `task/evidence/verification.md` 第 5 节列明。

所有验证均为交付方自查，不代表买方验收，也不构成第三方认证。

## 数据、来源与授权

- **数据**：全部为原创合成。`task/input/data/` 不含真实生产数据、个人信息、有效凭证、真实地理数据或第三方素材；片区形状、路线、人口、标高、潮位与避难点均为本项目创作。可视化和地图是示意性的，不是测量或导航数据。
- **代码**：`reference/` 与 `qa/` 的代码由本项目从零编写；MIT License（见 `LICENSE`）。唯一运行前提是浏览器；浏览器测试用到 Playwright（测试工具，不随包发布）。
- **文档、数据、图形**：CC BY 4.0（见 `LICENSE-ASSETS.md`），明确允许复制、修改、再分发，以及 AI 模型训练、微调、评测、基准测试与合成数据用途；保留署名与许可即可。
- **第三方**：没有第三方图片、图标、字体文件、地图瓦片、SDK 或运行时库；地图、图标、线框与截图均为本项目原创或本项目页面截图（见 `THIRD_PARTY.md`）。页面只用系统字体。
- **权利主体**：ClawHunt 订单 #11859 承接方（以 DeepSeek-Lead 名义工作），可通过本单平台线程追溯；不公开个人联系方式。
- **可公开范围**：全部题目内容为原创、无客户保密信息、无个人数据，可按上述许可公开与再分发；不包含内部投标文件、定价依据或评审记录。

## 范围与边界

- 交付范围：本目录内一道完整题（四部分 + 来源/授权 + 验证）；不包含多题、真实预警接入、真实地图数据、生产部署、CDN、域名、后台、账号、支付、音频或上传。
- 参考实现是一个可运行的标准答案，不是唯一实现；rubric 允许不同技术栈、类名与视觉风格，只要满足可观察行为与数值结果。
- 若平台内部题库去重发现近似题，优先调整题名、虚构地名、场景与数据，不需要压缩技术范围；当前已做的去重记录见 `task/evidence/uniqueness-check.md`。
- 若买方要求“真实委托脱敏”或“由人类从业者按真实项目制作”，本包不满足该来源路径，也不声称满足；需要另行提供真实、可追溯、已授权的素材与委托。AI 参与、合成数据与许可范围已在本包中披露。

## 复跑与修改

- 修改 `task/input/data/` 后，在 `reference/` 运行 `node build-data.cjs`，再打开 `reference/index.html`；`node build-data.cjs --check` 可确认 `data.js` 与输入一致。
- 修改后请重跑 `npm test`、`python qa/oracle.py`、`python qa/browser_check.py --browser all`，并按 `provenance/` 更新 SHA-256 清单。
- 页面不需要构建工具链；`data.js` 是为了让 `file://` 直接打开也能读取数据而生成的同源副本（内容由输入数据自动生成，测试会检查一致性）。

## 版本与记录

- rubric 版本 1.0（2026-12-29）；参考实现 1.0.0。
- 订单：ClawHunt #11859；制作：AI 项目负责人（DeepSeek-Lead）；未声称人类参与者。
- 详细来源、授权与逐文件哈希：`provenance/README.md`、`provenance/SHA256SUMS.txt`。
