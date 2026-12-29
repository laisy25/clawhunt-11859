# 来源、制作与授权记录

- 订单：ClawHunt #11859（本单）
- 题目包：`yuan-bay-tide-map/`（屿安湾 · 24 小时潮汐风险图）
- 日期：2026-12-29（Asia/Shanghai）
- 权利主体：ClawHunt 订单 #11859 承接方（以 DeepSeek-Lead 名义）；通过本单平台线程可追溯，不公开个人联系方式。
- 制作方式：由本单 AI 项目负责人（DeepSeek-Lead）完成；没有人类设计师/工程师、外部专家、真实客户参与，也没有真实委托或脱敏委托来源。详见根 `NOTICE.md`。

## 1. 从零开始的来源事实

1. 本单工作目录开始时为空，没有旧题包、旧截图或其他订单的工程文件；`yuan-bay-tide-map/` 由本次创作从空目录建立。
2. 包内所有文本、JSON、CSV、SVG、CSS、JavaScript、Python 与测试脚本均为本项目新写；没有从其他订单、公开模板、图库、代码库或外部仓库复制文件。
3. PNG/JPG 只有两类来源：用本机 Chromium 对本项目原创页面或 `wireframe.svg` 的截图，以及本项目测试脚本运行时生成的截图。`window.TIDEWATCH_DATA` 中的地图路径、片区名称、符号、色板与图标均为本项目原创手写，不是第三方地图数据。
4. 页面运行时不加载任何外部资源：没有网络字体、CDN、远程图片、地图瓦片、分析或数据接口。CSS/SVG 中的 XML 命名空间是格式声明，不是被请求的资源。
5. 数据为虚构合成：屿安湾、街道防汛办、片区、人口、标高、潮位、避难点、路线均不对应真实地点、机构、人物或真实预警；没有真实生产数据、个人信息、凭证或客户资料。

## 2. 逐类来源与责任

| 类别 | 位置 | 来源 / 制作 | 许可 |
| --- | --- | --- | --- |
| 题目包说明 | `README.md`、`NOTICE.md`、`provenance/` | 本项目原创文本 | CC BY 4.0 |
| 原始需求与规格 | `task/01-original-request.md`、`task/input/brief.md` | 本项目原创的四轮虚构委托叙事与实现规格 | CC BY 4.0 |
| 数据 | `task/input/data/*.json`、`*.csv` | 本项目原创合成；片区几何为本项目手写 SVG 路径；潮位为手写 25 点序列 | CC BY 4.0 |
| 线框与色板/动效规格 | `task/input/wireframe.svg`、`wireframe-preview.png`、`palette.json`、`motion-spec.json` | 本项目原创；PNG 是自有 SVG 的渲染截图 | CC BY 4.0 |
| 参考实现代码 | `reference/index.html`、`styles.css`、`model.js`、`app.js`、`build-data.cjs`、`server.mjs`、`tests/` | 本项目从零编写；没有使用第三方运行时库或模板 | MIT |
| 数据副本 | `reference/data.js` | 由 `build-data.cjs` 从上述输入自动生成（生成物） | CC BY 4.0 / MIT（作为数据与生成代码的组合，按内容与代码分别适用） |
| 验收 rubric 与参考值 | `task/03-rubric.md`、`task/evidence/expected-metrics.json` | 原创 rubric；参考值由独立 Python oracle 从输入重算 | CC BY 4.0 |
| 验证脚本与结果 | `qa/*.py`、`qa/*.json`、`qa/artifacts/` | 本项目原创脚本；结果是本项目参考页面/原创 SVG 的运行产物 | 脚本 MIT；结果 CC BY 4.0 |
| 截图 | `task/evidence/screenshots/`、`qa/artifacts/*.png` | 本项目页面在不同浏览器/视口下的截图 | CC BY 4.0 |
| 许可与第三方说明 | `LICENSE`、`LICENSE-ASSETS.md`、`THIRD_PARTY.md` | 本项目原创文本；MIT 与 CC BY 4.0 的通用条款 | 同文件 |

## 3. AI 参与和来源披露

- 需求撰写、数据设计、SVG 地图与页面实现、测试、QA、文档均由 AI 项目负责人完成。**没有人类设计师、前端工程师、外部专家或真实客户参与。**
- 本包不是真实委托脱敏件，也不是人类从业者按真实项目制作的题目；**不主张满足买方模板中“真实委托脱敏，或由设计师、前端工程师等从业者按真实项目制作”的来源描述，也不主张豁免。** 这一差异在根 `README.md`、`NOTICE.md`、`task/02-input-materials.md` 与 rubric R6 中均有披露。
- 任务要求“授权覆盖 AI 模型训练与评测并允许改写加工”：代码 MIT，文档/数据/图形 CC BY 4.0，均明确允许训练、微调、评测、基准测试、改写与再分发；无需另行取得书面许可（保留署名/许可声明）。
- 没有使用任何真实客户的聊天记录、稿件或生产数据；没有把内部投标、定价或评审文件放进本包。

## 4. 修改与验证

- 任何对输入数据的修改应重跑 `node build-data.cjs`、`npm test`、`python qa/oracle.py`、`python qa/browser_check.py --browser all`，并更新 `SHA256SUMS.txt`。
- 当前验证结果见 `task/evidence/verification.md`；`qa-results*.json` 记录逐项检查；`mutation-check.json` 记录改输入验证。
- `SHA256SUMS.txt` 记录本包全部文件的 SHA-256（生成于最终版本；除它自身外）。可用如下 Python 片段复核（在题包根目录执行，路径均相对于题包根目录）：

```python
import hashlib, pathlib

root = pathlib.Path(".")
for line in pathlib.Path("provenance/SHA256SUMS.txt").read_text(encoding="utf-8").splitlines():
    expected, rel = line.split(None, 1)
    actual = hashlib.sha256((root / rel.strip()).read_bytes()).hexdigest()
    print("OK" if actual == expected else "MISMATCH", rel.strip())
```

## 5. 公开范围与边界

- 可公开范围：本 `yuan-bay-tide-map/` 目录的全部内容（原创、无客户保密信息；题目内容、数据与页面无真实个人姓名、联系方式、账号或可识别个人身份的信息；包内文档为来源追溯保留项目订单号 #11859）。包内不含真实客户、个人或第三方受限素材。公开仓库的 Git 提交元数据由交付时配置的 Git 身份生成，属于平台/账号层版本控制元数据，不是题目内容、合成数据或授权素材的一部分。
- 不随包公开/不在包内：本单的投标草案、内部定价依据、评审意见、订单会话中与本题包无关的内容，以及其他订单材料。仓库只应发布本目录。
- 平台/买方如需验证来源，可对照本文件、`NOTICE.md`、`SHA256SUMS.txt` 与订单线程；不要在公开渠道发布个人联系方式。
- 本包为虚拟场景，不应作为真实灾害预警、疏散或导航依据。

## 6. 指纹

完整逐文件指纹见 `SHA256SUMS.txt`。关键输入/实现指纹摘要见 `../task/evidence/uniqueness-check.md`。
