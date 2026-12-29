# QA 脚本

本目录的脚本只用于验收参考实现，不是页面运行时依赖。页面本身只需浏览器。

## 准备

```sh
python -m pip install -r qa/requirements.txt
python -m playwright install chromium firefox webkit
```

当前记录环境：Python 3.14.0、Playwright 1.62.0；Chromium 151.0.7922.34、Firefox 153.0、WebKit 26.5。只在 Chromium 上跑时安装 Chromium 即可。

## 脚本

| 脚本 | 作用 | 输出 |
| --- | --- | --- |
| `oracle.py` | 只用 Python 标准库，从 `task/input/data` 独立重算全部 25 个时刻、峰值与改输入验证；不读取 `reference/data.js` 或 `model.js` | `task/evidence/expected-metrics.json`；`--check` 重新计算并比对当前文件 |
| `browser_check.py` | Playwright 浏览器验收：以 `file://` 打开 `reference/index.html`，核对 A/B/C/D/E 五组共 33 项；读取 `expected-metrics.json` 作为期望值；收集请求与控制台错误；保存截图与导出 SVG | `qa-results.json`（Chromium）、`qa-results-firefox.json`、`qa-results-webkit.json`；截图与导出在 `qa/artifacts/`（Chromium 截图另写入 `task/evidence/screenshots/`） |
| `mutation_check.py` | 在临时副本中把 00:00 潮位 0.90 改为 1.70，重建 `data.js`，在 Chromium 中核对页面；同时检查 `app.js`/`model.js`/`index.html` 没有写死这些汇总数 | `qa/mutation-check.json`；不改动交付文件 |

## 运行

在题包根目录：

```sh
python qa/oracle.py                 # 重新生成 expected-metrics.json
python qa/oracle.py --check
python qa/browser_check.py --browser chromium
python qa/browser_check.py --browser firefox
python qa/browser_check.py --browser webkit
python qa/browser_check.py --browser all
python qa/mutation_check.py
```

`browser_check.py` 每次会重新生成对应结果文件；`--out` 可改输出路径。失败项会打印到 stderr，并以非零退出码结束。

## 结果文件结构

每个 `qa-results-*.json` 含：

- `task` / `package` / `browser` / `generated_at` / `viewport`；
- `checks[]`：每项 `{id, section, name, pass, detail}`；
- `sections`：按 A–E 汇总；
- `totals`：`{total, pass, fail}`；
- `screenshots`：截图路径与字节数；
- `notes`：运行方式说明。

当前交付版本的结果：Node 测试 15/15；三个引擎各 33/33；oracle 通过；改输入验证通过。详情见 `../task/evidence/verification.md`。

## 说明

- 浏览器上下文以 `file://` 打开页面，并记录所有请求；断言没有 `http(s)` 请求、失败请求、console error 或 pageerror。
- 视觉项只自动检查可量化的内容（对比度、标签重叠、视口溢出、字号/按钮尺寸、状态色相异）；审美判断与 V6 的硬缺陷复核由人工看截图完成。
- `browser_check.py` 的期望值来自独立 oracle 的 `expected-metrics.json`，不是从参考实现抄输出。
- 本目录不包含 `node_modules`、浏览器缓存或任何第三方字体/图片。
- 截图与导出 SVG 是项目页面/原创 SVG 的产物，可按包根 `LICENSE-ASSETS.md` 使用。
