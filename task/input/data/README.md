# 输入数据说明

本目录的全部文件都是原创合成的演示数据。**屿安湾为虚构地点**，潮位、标高、人口、避难点、路线与机构均为本项目创作，不代表真实预警，也不对应任何真实地点、机构或个人。数据可以自由用于本包的训练、评测与改写，授权见包根 `LICENSE`、`LICENSE-ASSETS.md`。

## districts.json

- `meta.advisory_margin_m`：警戒差值，当前为 `0.3`（米）。
- `meta.rules`：判定文字说明。
- `meta.population_total`：7 个片区人口合计（18,800），与数据一致。
- `viewBox`：SVG 地图的坐标系 `[0, 0, 1000, 640]`。
- `districts[]`：每个片区含
  - `id` / `name`：稳定 ID 与中文名；
  - `elevation_m`：片区标高（米，2 位小数）；
  - `population`：常住人口（整数）；
  - `shelter_id`：该片区对应的避难点 ID；
  - `path`：SVG 路径（`M … Z`）；
  - `label`：片区名称的标注坐标；
  - `hint`：详情面板中的一句提示。

## tide-forecast.csv

- 表头固定为 `hour,water_level_m`；
- 25 行，从 `00:00` 到 `24:00`，每行一个整点；
- 所有潮位单位为米，2 位小数。

## shelters.json

`shelters[]` 含 `id`、`name`、`short_name`、`district_id`、`capacity`、`x`、`y`、`label_x`、`label_y`、`label_anchor`。`short_name` 只用于地图上的短标注。

## routes.json

`routes[]` 含 `id`、`from`（片区 ID）、`to`（避难点 ID）、`path`（SVG 路径）、`length_km`、`walk_minutes`。每个片区恰有一条路线，路径是示意走向，不是实际道路测量。

## 判定与派生量

按 0.01 m 精度比较：

- 淹没：`water >= elevation`
- 警戒：`water < elevation` 且 `elevation - water < 0.30`
- 安全：其余（包括差额正好 0.30 m）

派生量：

- 受影响人口 = 受淹片区人口之和；
- 启用路线 = 起点片区处于淹没状态的路线；
- 开放避难点 = 被至少一条启用路线指向的避难点（去重）；
- 开放容量 = 开放避难点容量之和；
- 容量余量 = 开放容量 − 受影响人口；
- 峰值 = 潮位最高的第一个时刻。

## 修改数据

1. 编辑本目录的 `districts.json`、`tide-forecast.csv`、`shelters.json` 或 `routes.json`；
2. 在 `reference/` 运行 `node build-data.cjs`，把数据重新写入 `reference/data.js`；
3. 打开 `reference/index.html` 查看；`node build-data.cjs --check` 可确认 `data.js` 与输入一致；`npm test` 会检查数据一致性与规则。

如果修改了 `hour` 数量，需要同步修改页面需要的时间轴上限；本题约定始终为 25 个整点。

## 许可与来源

全部数据为原创合成，采用 CC BY 4.0；参考代码如下为 MIT。没有使用真实业务数据、个人信息、凭证或第三方素材。详见包根 `provenance/README.md`。
