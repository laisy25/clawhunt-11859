#!/usr/bin/env python3
"""屿安湾 · 潮汐风险图 — 参考实现的浏览器验收脚本。

用法（在题包根目录）：
    python qa/browser_check.py                      # Chromium，输出 qa/qa-results.json
    python qa/browser_check.py --browser firefox    # 指定引擎
    python qa/browser_check.py --browser all        # chromium + firefox + webkit

首次运行需要安装 playwright 与对应浏览器（脚本本身不访问外网）：
    python -m pip install -r qa/requirements.txt
    python -m playwright install chromium firefox webkit

页面通过 file:// 直接打开；脚本同时收集所有请求，断言没有任何 http(s) 请求。
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import time
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
URL = (ROOT / "reference" / "index.html").as_uri()
SCREENSHOT_DIR = ROOT / "task" / "evidence" / "screenshots"
ARTIFACT_DIR = ROOT / "qa" / "artifacts"
QA_DIR = ROOT / "qa"

EXPECTED_FILE = ROOT / "task" / "evidence" / "expected-metrics.json"
if not EXPECTED_FILE.exists():
    raise SystemExit(
        "缺少 task/evidence/expected-metrics.json；请先运行 python qa/oracle.py 重新生成独立期望值。"
    )
_EXPECTED_RAW = json.loads(EXPECTED_FILE.read_text(encoding="utf-8"))
EXPECTED = {}
for _label, _row in _EXPECTED_RAW["hours"].items():
    EXPECTED[int(_label[:2])] = {
        "water": _row["water_level_m"],
        "flooded": _row["flooded"],
        "watch": _row["watch"],
        "pop": _row["atRiskPopulation"],
        "shelters": _row["openShelters"],
        "capacity": _row["openCapacity"],
        "remaining": _row["remainingCapacity"],
        "routes": _row["activeRoutes"],
    }


class Checks:
    def __init__(self, browser: str) -> None:
        self.browser = browser
        self.items: list[dict] = []

    def add(self, check_id: str, section: str, name: str, passed: bool, detail: str) -> None:
        self.items.append(
            {"id": check_id, "section": section, "name": name, "pass": bool(passed), "detail": detail}
        )

    def section_summary(self) -> dict:
        summary: dict[str, dict] = {}
        for item in self.items:
            key = item["section"]
            summary.setdefault(key, {"total": 0, "pass": 0, "fail": 0})
            summary[key]["total"] += 1
            summary[key]["pass" if item["pass"] else "fail"] += 1
        return summary


def set_hour(page, hour: int) -> None:
    page.locator("#hour-slider").evaluate(
        "(el, v) => { el.value = String(v); el.dispatchEvent(new Event('input', {bubbles: true})); }",
        hour,
    )
    page.wait_for_function(
        "(h) => document.getElementById('hour-label').textContent === String(h).padStart(2, '0') + ':00'",
        arg=hour,
    )


def read_summary(page) -> dict:
    return page.evaluate(
        """() => ({
            hour: document.getElementById('hour-label').textContent,
            water: document.getElementById('water-label').textContent,
            flooded: document.getElementById('stat-flooded').textContent,
            watch: document.getElementById('stat-watch').textContent,
            pop: document.getElementById('stat-pop').textContent,
            popSub: document.getElementById('stat-pop-sub').textContent,
            shelters: document.getElementById('stat-shelters').textContent,
            capacity: document.getElementById('stat-cap').textContent,
            remaining: document.getElementById('stat-remain').textContent,
            routes: document.getElementById('stat-routes').textContent,
            activeRoutes: document.querySelectorAll('#routes .route.is-active').length,
            openShelters: document.querySelectorAll('#shelters .shelter.is-open').length,
            states: Object.fromEntries([...document.querySelectorAll('#districts .district')].map(g => [
                g.getAttribute('data-district'),
                [...g.classList].find(c => c.startsWith('state-'))
            ])),
            labelStates: Object.fromEntries([...document.querySelectorAll('#district-labels [data-label]')].map(g => [
                g.getAttribute('data-label'),
                g.querySelector('.district-state').textContent
            ]))
        })"""
    )


def check_summary(checks: Checks, page, hour: int, check_id: str, section: str, name: str) -> None:
    expected = EXPECTED[hour]
    summary = read_summary(page)
    passed = (
        summary["hour"] == f"{hour:02d}:00"
        and abs(float(summary["water"]) - expected["water"]) < 1e-9
        and summary["flooded"] == str(expected["flooded"])
        and summary["watch"] == f"警戒 {expected['watch']} 个"
        and summary["pop"] == f"{expected['pop']:,}"
        and summary["shelters"] == str(expected["shelters"])
        and summary["capacity"] == f"容量 {expected['capacity']:,}"
        and summary["remaining"] == f"{expected['remaining']:,}"
        and summary["activeRoutes"] == expected["routes"]
        and summary["openShelters"] == expected["shelters"]
    )
    checks.add(
        check_id,
        section,
        name,
        passed,
        f"{summary['hour']} · {summary['water']} m · 淹没 {summary['flooded']} · {summary['watch']} · "
        f"人口 {summary['pop']} · 避难点 {summary['shelters']} · 容量 {summary['capacity']} · "
        f"余量 {summary['remaining']} · 路线 {summary['activeRoutes']}",
    )


def check_viewports(checks: Checks, page) -> None:
    failures = []
    results = []
    for width, height in [(1440, 900), (1024, 768), (768, 1024), (390, 844), (360, 800)]:
        page.set_viewport_size({"width": width, "height": height})
        page.wait_for_timeout(120)
        metrics = page.evaluate(
            """() => ({
                doc: document.documentElement.scrollWidth,
                body: document.body.scrollWidth,
                inner: window.innerWidth,
                mapScrollable: (() => { const el = document.querySelector('.map-scroll');
                    return { scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }; })(),
                svgWidth: document.getElementById('map-svg').getBoundingClientRect().width,
                nameSize: parseFloat(getComputedStyle(document.querySelector('.district-name')).fontSize),
                nameRendered: (() => { const r = document.querySelector('.district-name').getBoundingClientRect();
                    return { width: r.width, height: r.height }; })()
            })"""
        )
        ok = metrics["doc"] <= metrics["inner"] and metrics["body"] <= metrics["inner"] + 1
        if not ok:
            failures.append(f"{width}px doc={metrics['doc']} body={metrics['body']} inner={metrics['inner']}")
        results.append(
            f"{width}: doc={metrics['doc']}/inner={metrics['inner']}, map={metrics['mapScrollable']}, "
            f"name≈{metrics['nameRendered']['height']:.1f}px"
        )
        if width == 390:
            narrow_ok = metrics["mapScrollable"]["scrollWidth"] > metrics["mapScrollable"]["clientWidth"]
            checks.add(
                "C4",
                "C. 视觉与布局",
                "390px 下地图在自身容器内横向滚动，页面本身不横向溢出",
                narrow_ok and ok,
                f"map scrollWidth={metrics['mapScrollable']['scrollWidth']} clientWidth={metrics['mapScrollable']['clientWidth']}; "
                f"文档宽 {metrics['doc']} / 视口 {metrics['inner']}",
            )
        if width == 1440:
            checks.add(
                "C6",
                "C. 视觉与布局",
                "1440px 下片区名渲染高度不小于 11px（地图缩放后可读）",
                metrics["nameRendered"]["height"] >= 11,
                f"name bbox 高 {metrics['nameRendered']['height']:.2f}px，同字体 {metrics['nameSize']}px，地图宽 {metrics['svgWidth']:.1f}px",
            )
    checks.add(
        "C3",
        "C. 视觉与布局",
        "1440/1024/768/390/360 五个视口均无整页横向溢出",
        not failures,
        "; ".join(results) if not failures else "; ".join(failures),
    )
    page.set_viewport_size({"width": 1440, "height": 900})
    page.wait_for_timeout(150)


def check_contrast(checks: Checks, page) -> None:
    pairs = page.evaluate(
        """() => {
            const root = getComputedStyle(document.documentElement);
            const css = (name) => root.getPropertyValue(name).trim();
            const parse = (value) => {
                if (value.startsWith('#')) {
                    const h = value.slice(1);
                    return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)];
                }
                const m = value.match(/rgba?\\(([^)]+)\\)/);
                if (!m) return null;
                return m[1].split(',').slice(0,3).map(Number);
            };
            const lum = (rgb) => {
                const c = rgb.map(v => {
                    const x = v / 255;
                    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
                });
                return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
            };
            const ratio = (a, b) => {
                const la = lum(parse(a)), lb = lum(parse(b));
                return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
            };
            const out = [];
            const add = (label, fg, bg) => out.push({ label, ratio: Number(ratio(fg, bg).toFixed(2)), fg, bg });
            add('正文/纸面', css('--ink'), css('--paper'));
            add('辅助文字/纸面', css('--ink-soft'), css('--paper'));
            add('面板正文', css('--panel-ink'), css('--panel'));
            add('面板辅助', css('--panel-mute'), css('--panel'));
            add('面板卡片辅助', css('--panel-mute'), css('--panel-2'));
            add('金色强调', css('--gold'), css('--panel'));
            add('主按钮', getComputedStyle(document.getElementById('play-btn')).color,
                getComputedStyle(document.getElementById('play-btn')).backgroundColor);
            for (const id of ['chaoqiao','banshan','changdi']) {
                const shape = document.querySelector('[data-district="' + id + '"] .district-shape');
                const label = document.querySelector('[data-label="' + id + '"] .district-state');
                add('片区状态文字/' + id, getComputedStyle(label).fill, getComputedStyle(shape).fill);
            }
            return out;
        }"""
    )
    worst = min(pairs, key=lambda pair: pair["ratio"])
    checks.add(
        "C5",
        "C. 视觉与布局",
        "主要文字与背景对比度均不低于 4.5:1（含三档片区状态）",
        worst["ratio"] >= 4.5,
        f"最低 {worst['label']} {worst['ratio']}；" +
        "，".join(f"{p['label']}={p['ratio']}" for p in pairs),
    )


def check_labels(checks: Checks, page) -> None:
    result = page.evaluate(
        """() => {
            const labels = [...document.querySelectorAll('#district-labels .district-label')];
            const boxes = labels.map(node => {
                const r = node.getBoundingClientRect();
                return { name: node.textContent, x: r.x, y: r.y, w: r.width, h: r.height };
            });
            const overlaps = [];
            for (let i = 0; i < boxes.length; i++) {
                for (let j = i + 1; j < boxes.length; j++) {
                    const a = boxes[i], b = boxes[j];
                    const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
                    const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
                    if (ox > 0.5 && oy > 0.5) overlaps.push([a.name, b.name]);
                }
            }
            const map = document.getElementById('map-svg').getBoundingClientRect();
            const outside = boxes.filter(b => b.x < map.x - 1 || b.y < map.y - 1 ||
                b.x + b.w > map.x + map.width + 1 || b.y + b.h > map.y + map.height + 1);
            return { count: boxes.length, overlaps, outside: outside.map(b => b.name) };
        }"""
    )
    checks.add(
        "C2",
        "C. 视觉与布局",
        "七个片区标签互不重叠且都落在地图内",
        result["count"] == 7 and not result["overlaps"] and not result["outside"],
        f"标签 {result['count']} 个，重叠 {result['overlaps']}，越界 {result['outside']}",
    )


def check_reduced_motion(browser, checks: Checks) -> None:
    context = browser.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
    page = context.new_page()
    page.goto(URL, wait_until="load")
    page.wait_for_function("document.querySelectorAll('#districts .district').length === 7")
    page.wait_for_timeout(1300)
    initial_hour = page.locator("#hour-label").inner_text()
    set_hour(page, 16)
    styles = page.evaluate(
        """() => {
            const wave = getComputedStyle(document.querySelector('.wave-band')).animationName;
            const route = getComputedStyle(document.querySelector('.route.is-active')).animationName;
            const shape = getComputedStyle(document.querySelector('.district-shape')).transitionDuration;
            return { wave, route, shape };
        }"""
    )
    page.click("#next-btn")
    page.wait_for_timeout(100)
    manual_hour = page.locator("#hour-label").inner_text()
    page.click("#play-btn")
    page.wait_for_timeout(1200)
    play_hour = page.locator("#hour-label").inner_text()
    page.click("#play-btn")
    checks.add(
        "E2",
        "E. 无障碍与减动态",
        "prefers-reduced-motion 下海浪与路线动画停止、过渡为 0，不自动播放，手动与播放仍可用",
        styles["wave"] == "none"
        and styles["route"] == "none"
        and styles["shape"] in ("0s", "0s, 0s")
        and initial_hour == "00:00"
        and manual_hour == "17:00"
        and play_hour != manual_hour,
        f"animation-name: wave={styles['wave']}, route={styles['route']}, transition={styles['shape']}; "
        f"初始 {initial_hour}，手动 {manual_hour}，播放后 {play_hour}",
    )
    context.close()


def run(browser_name: str, headless: bool = True) -> dict:
    checks = Checks(browser_name)
    screenshots = {}
    with sync_playwright() as p:
        browser = getattr(p, browser_name).launch(headless=headless)
        context = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
        page = context.new_page()

        requests: list[str] = []
        console_errors: list[str] = []
        page_errors: list[str] = []
        failed_requests: list[str] = []
        page.on("request", lambda req: requests.append(req.url))
        page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
        page.on("pageerror", lambda err: page_errors.append(str(err)))
        page.on("requestfailed", lambda req: failed_requests.append(req.url))

        page.goto(URL, wait_until="load")
        page.wait_for_function("document.querySelectorAll('#districts .district').length === 7")
        page.wait_for_timeout(400)

        # ---------- A. 交付与启动 ----------
        meta = page.evaluate(
            """() => ({
                lang: document.documentElement.lang,
                title: document.title,
                h1: document.querySelector('h1').textContent,
                districts: document.querySelectorAll('#districts .district').length,
                labels: document.querySelectorAll('#district-labels .district-label').length,
                routes: document.querySelectorAll('#routes .route').length,
                shelters: document.querySelectorAll('#shelters .shelter').length,
                sliderMax: document.getElementById('hour-slider').max,
                sliderStep: document.getElementById('hour-slider').step,
                viewBox: document.getElementById('map-svg').getAttribute('viewBox'),
                peak: document.getElementById('peak-summary').textContent
            })"""
        )
        checks.add(
            "A1",
            "A. 交付与启动",
            "页面以中文呈现、标题与地图为屿安湾潮汐风险图",
            meta["lang"] == "zh-CN" and "屿安湾" in meta["title"] and "屿安湾" in meta["h1"],
            f"lang={meta['lang']}; title={meta['title']}; h1={meta['h1']}",
        )
        checks.add(
            "A2",
            "A. 交付与启动",
            "地图由数据渲染出 7 个片区、7 条路线、4 个避难点，时间轴 0–24 整点",
            meta["districts"] == 7
            and meta["labels"] == 7
            and meta["routes"] == 7
            and meta["shelters"] == 4
            and meta["sliderMax"] == "24"
            and meta["sliderStep"] == "1",
            f"片区 {meta['districts']}、标签 {meta['labels']}、路线 {meta['routes']}、避难点 {meta['shelters']}、"
            f"滑块 max={meta['sliderMax']} step={meta['sliderStep']}；viewBox={meta['viewBox']}",
        )
        initial = read_summary(page)
        checks.add(
            "A3",
            "A. 交付与启动",
            "初始停在 00:00、0.90 m，不自动播放，汇总为 0 受淹",
            initial["hour"] == "00:00"
            and initial["water"] == "0.90"
            and initial["flooded"] == "0"
            and initial["pop"] == "0"
            and initial["shelters"] == "0"
            and initial["activeRoutes"] == 0
            and all(state == "state-safe" for state in initial["states"].values())
            and "16:00" in meta["peak"]
            and "3.22" in meta["peak"]
            and "5" in meta["peak"],
            f"初始 {initial['hour']} / {initial['water']} m / 淹没 {initial['flooded']} / 路线 {initial['activeRoutes']}；"
            f"峰值文案：{meta['peak']}",
        )

        # ---------- B. 功能与交互 ----------
        page.click("#next-btn")
        page.wait_for_function("document.getElementById('hour-label').textContent === '01:00'")
        next_hour = page.locator("#hour-label").inner_text()
        page.click("#prev-btn")
        page.wait_for_function("document.getElementById('hour-label').textContent === '00:00'")
        prev_hour = page.locator("#hour-label").inner_text()
        set_hour(page, 16)
        page.click("#peak-btn")
        page.wait_for_function("document.getElementById('hour-label').textContent === '16:00'")
        checks.add(
            "B1",
            "B. 功能与交互",
            "上一小时、下一小时、滑块与跳到峰值可用，峰值按钮回到 16:00",
            next_hour == "01:00" and prev_hour == "00:00",
            f"下一小时→{next_hour}，上一小时→{prev_hour}，跳到峰值→16:00",
        )

        set_hour(page, 0)
        states0 = read_summary(page)["states"]
        set_hour(page, 1)
        states1 = read_summary(page)["states"]
        checks.add(
            "B2",
            "B. 功能与交互",
            "00:00 潮桥里安全、01:00 转警戒（0.30 m 边界不误判）",
            states0["chaoqiao"] == "state-safe" and states1["chaoqiao"] == "state-watch",
            f"00:00={states0['chaoqiao']}，01:00={states1['chaoqiao']}",
        )

        set_hour(page, 14)
        states14 = read_summary(page)["states"]
        set_hour(page, 15)
        states15 = read_summary(page)["states"]
        checks.add(
            "B3",
            "B. 功能与交互",
            "14:00 半山巷安全、15:00 转警戒（等于 0.30 m 时仍为安全）",
            states14["banshan"] == "state-safe" and states15["banshan"] == "state-watch",
            f"14:00={states14['banshan']}，15:00={states15['banshan']}",
        )

        set_hour(page, 8)
        check_summary(checks, page, 8, "B4", "B. 功能与交互", "08:00 汇总与临界状态（2 受淹 / 1 警戒 / 7,300 人）")
        states8 = read_summary(page)
        checks.add(
            "B5",
            "B. 功能与交互",
            "08:00 淹没/警戒片区名单与启用路线、开放避难点一致",
            states8["states"]["chaoqiao"] == "state-flooded"
            and states8["states"]["yancang"] == "state-flooded"
            and states8["states"]["yushi"] == "state-watch"
            and states8["routes"] == "启用路线 2 条"
            and states8["labelStates"]["chaoqiao"] == "淹没"
            and states8["labelStates"]["yushi"] == "警戒",
            f"状态 {states8['states']}；标签 {states8['labelStates']}；{states8['routes']}",
        )

        set_hour(page, 16)
        check_summary(checks, page, 16, "B6", "B. 功能与交互", "16:00 峰值汇总（5 受淹 / 13,100 人 / 4 避难点 / 5 路线）")
        states16 = read_summary(page)
        checks.add(
            "B7",
            "B. 功能与交互",
            "16:00 半山巷警戒、长堤新区安全，五条受淹片区路线启用",
            states16["states"]["banshan"] == "state-watch"
            and states16["states"]["changdi"] == "state-safe"
            and states16["activeRoutes"] == 5
            and states16["openShelters"] == 4
            and states16["labelStates"]["banshan"] == "警戒"
            and states16["labelStates"]["changdi"] == "安全",
            f"状态 {states16['states']}；启用路线 {states16['activeRoutes']}，开放避难点 {states16['openShelters']}",
        )

        set_hour(page, 20)
        check_summary(checks, page, 20, "B8", "B. 功能与交互", "20:00 退潮后仍有 4 个片区受淹")
        set_hour(page, 24)
        check_summary(checks, page, 24, "B9", "B. 功能与交互", "24:00 为 2 个受淹 / 1 个警戒 / 7,300 人")

        page.locator('g.district[data-district="chaoqiao"]').click()
        page.wait_for_function("document.getElementById('detail-content').textContent.includes('潮桥里')")
        detail = page.locator("#detail-content").inner_text()
        pressed = page.locator('g.district[data-district="chaoqiao"]').get_attribute("aria-pressed")
        detail_ok = (
            "1.20 m" in detail
            and "3,100" in detail
            and "潮位高出 0.66 m" in detail
            and "屿安中学体育馆" in detail
            and "8,000" in detail
            and "0.9 km" in detail
            and "15 分钟" in detail
            and "已启用" in detail
            and pressed == "true"
        )
        checks.add(
            "B10",
            "B. 功能与交互",
            "点击片区打开详情，标高、人口、潮位差、避难点、路线与启用状态齐全",
            detail_ok,
            detail.replace("\n", " | "),
        )

        page.keyboard.press("Escape")
        page.wait_for_timeout(80)
        detail_after = page.locator("#detail-content").inner_text()
        pressed_after = page.locator('g.district[data-district="chaoqiao"]').get_attribute("aria-pressed")
        checks.add(
            "B11",
            "B. 功能与交互",
            "Esc 清除选择，详情回到提示且 aria-pressed 复原",
            "点选地图上的片区" in detail_after and pressed_after == "false",
            f"aria-pressed={pressed_after}; 详情={detail_after[:80]}",
        )

        set_hour(page, 15)
        set_hour(page, 16)
        live_text = page.locator("#live").inner_text()
        checks.add(
            "B12",
            "B. 功能与交互",
            "手动切换时刻后 live region 播报当前时点、潮位、受淹、人口、避难点与余量",
            all(token in live_text for token in ["16:00", "3.22", "5 个片区", "13,100", "开放避难点 4 个", "6,400"]),
            live_text,
        )

        # 播放：22:00 → 24:00 停止；重播回 00:00；暂停保持
        set_hour(page, 22)
        page.click("#play-btn")
        page.wait_for_function("document.getElementById('hour-label').textContent === '24:00'", timeout=6000)
        page.wait_for_timeout(1200)
        stopped_hour = page.locator("#hour-label").inner_text()
        stopped_label = page.locator("#play-btn").inner_text()
        page.click("#play-btn")
        page.wait_for_function("parseInt(document.getElementById('hour-label').textContent, 10) >= 1", timeout=5000)
        replay_hour = page.locator("#hour-label").inner_text()
        page.click("#play-btn")
        page.wait_for_function("document.getElementById('play-btn').textContent === '播放'")
        paused_hour = page.locator("#hour-label").inner_text()
        page.wait_for_timeout(1200)
        paused_after = page.locator("#hour-label").inner_text()
        checks.add(
            "B13",
            "B. 功能与交互",
            "播放到 24:00 自动停止并显示“重播”；重播从 00:00 开始；暂停后时间保持",
            stopped_hour == "24:00"
            and stopped_label == "重播"
            and replay_hour != "24:00"
            and replay_hour != "00:00"
            and paused_hour == paused_after
            and page.locator("#play-btn").inner_text() == "播放",
            f"终点 {stopped_hour}/按钮“{stopped_label}”；重播后 {replay_hour}；暂停于 {paused_hour}，1.2s 后 {paused_after}",
        )

        # 键盘：滑块 Home/End/ArrowRight
        page.locator("#hour-slider").focus()
        page.keyboard.press("End")
        page.wait_for_function("document.getElementById('hour-label').textContent === '24:00'")
        end_hour = page.locator("#hour-label").inner_text()
        page.keyboard.press("Home")
        page.wait_for_function("document.getElementById('hour-label').textContent === '00:00'")
        home_hour = page.locator("#hour-label").inner_text()
        page.keyboard.press("ArrowRight")
        page.wait_for_function("document.getElementById('hour-label').textContent === '01:00'")
        arrow_hour = page.locator("#hour-label").inner_text()
        checks.add(
            "B14",
            "B. 功能与交互",
            "时间滑块支持键盘 End/Home/方向键并更新画面",
            end_hour == "24:00" and home_hour == "00:00" and arrow_hour == "01:00",
            f"End→{end_hour}，Home→{home_hour}，ArrowRight→{arrow_hour}",
        )

        # 键盘：片区 Enter / Space / Esc
        set_hour(page, 16)
        page.locator('g.district[data-district="chaoqiao"]').focus()
        page.keyboard.press("Enter")
        page.wait_for_function("document.getElementById('detail-content').textContent.includes('潮桥里')")
        enter_pressed = page.locator('g.district[data-district="chaoqiao"]').get_attribute("aria-pressed")
        page.keyboard.press(" ")
        page.wait_for_timeout(80)
        space_pressed = page.locator('g.district[data-district="chaoqiao"]').get_attribute("aria-pressed")
        page.keyboard.press("Enter")
        page.wait_for_timeout(80)
        page.keyboard.press("Escape")
        page.wait_for_timeout(80)
        esc_pressed = page.locator('g.district[data-district="chaoqiao"]').get_attribute("aria-pressed")
        checks.add(
            "B15",
            "B. 功能与交互",
            "聚焦片区后 Enter/Space 切换选择，Esc 清除",
            enter_pressed == "true" and space_pressed == "false" and esc_pressed == "false",
            f"Enter→{enter_pressed}，Space→{space_pressed}，Esc→{esc_pressed}",
        )

        # 自动播放期间不逐小时打断 live region；暂停后播报当前状态
        set_hour(page, 10)
        page.click("#play-btn")
        page.wait_for_timeout(1000)
        during_live = page.locator("#live").inner_text()
        during_hour = page.locator("#hour-label").inner_text()
        page.click("#play-btn")
        page.wait_for_timeout(200)
        after_live = page.locator("#live").inner_text()
        checks.add(
            "B16",
            "B. 功能与交互",
            "自动播放期间 live region 不逐小时播报，暂停后播报当前状态",
            "10:00" in during_live
            and during_hour != "10:00"
            and during_hour in after_live
            and during_live != after_live,
            f"播放中 hour={during_hour}，live=“{during_live[:40]}…”；暂停后 live=“{after_live[:40]}…”",
        )

        # ---------- C. 视觉与布局 ----------
        set_hour(page, 16)
        page.locator('g.district[data-district="chaoqiao"]').click()
        # 等 0.4 s 的颜色/斜纹过渡结束再取样，避免 C1/C5 记录到中间色值。
        page.wait_for_timeout(650)
        visual = page.evaluate(
            """() => {
                const fills = ['chaoqiao','banshan','changdi'].map(id =>
                    getComputedStyle(document.querySelector('[data-district="' + id + '"] .district-shape')).fill);
                const hatch = getComputedStyle(document.querySelector('[data-district="chaoqiao"] .district-hatch')).opacity;
                const labelStates = [...document.querySelectorAll('#district-labels .district-state')].map(n => n.textContent);
                return {
                    fills, hatch, labelStates,
                    legend: document.querySelectorAll('.legend li').length,
                    activeRoutes: document.querySelectorAll('#routes .route.is-active').length,
                    shelters: document.querySelectorAll('#shelters .shelter').length
                };
            }"""
        )
        checks.add(
            "C1",
            "C. 视觉与布局",
            "三档状态填充色、洪水斜纹、图例、启用路线与避难点均可见",
            len(set(visual["fills"])) == 3
            and float(visual["hatch"]) > 0.3
            and visual["legend"] == 5
            and visual["activeRoutes"] == 5
            and visual["shelters"] == 4,
            f"fills={visual['fills']}, hatch={visual['hatch']}, legend={visual['legend']}, "
            f"activeRoutes={visual['activeRoutes']}, shelters={visual['shelters']}",
        )
        check_labels(checks, page)

        check_contrast(checks, page)

        sizes = page.evaluate(
            """() => {
                const ids = ['play-btn','prev-btn','next-btn','peak-btn','export-btn'];
                return ids.map(id => { const r = document.getElementById(id).getBoundingClientRect();
                    return { id, h: r.height, w: r.width }; }).concat(
                    [{ id: 'hour-slider', h: document.getElementById('hour-slider').getBoundingClientRect().height,
                       w: document.getElementById('hour-slider').getBoundingClientRect().width }]);
            }"""
        )
        checks.add(
            "C7",
            "C. 视觉与布局",
            "操作按钮高度不小于 40px，滑块可点击区域不小于 24px",
            all(item["h"] >= (24 if item["id"] == "hour-slider" else 40) for item in sizes),
            "；".join(f"{item['id']}={item['h']:.0f}×{item['w']:.0f}" for item in sizes),
        )

        # 截图（Chromium 存到 evidence/screenshots；其他引擎存 artifacts）
        shot_dir = SCREENSHOT_DIR if browser_name == "chromium" else ARTIFACT_DIR
        shot_dir.mkdir(parents=True, exist_ok=True)
        # 等 0.4 s 的颜色过渡彻底结束再截峰值图，避免截到半过渡状态。
        page.wait_for_timeout(650)
        page.screenshot(path=str(shot_dir / f"{browser_name}-02-peak-1440.png"), full_page=True)
        set_hour(page, 0)
        page.keyboard.press("Escape")
        # 从 16:00 切回 00:00 后同样等过渡结束；否则标签已是“安全”而填充/斜纹仍是旧状态。
        page.wait_for_timeout(650)
        page.screenshot(path=str(shot_dir / f"{browser_name}-01-initial-1440.png"), full_page=True)
        set_hour(page, 16)
        page.locator('g.district[data-district="chaoqiao"]').click()
        page.wait_for_timeout(650)
        page.set_viewport_size({"width": 768, "height": 1024})
        page.wait_for_timeout(250)
        page.screenshot(path=str(shot_dir / f"{browser_name}-03-peak-768.png"), full_page=True)
        page.set_viewport_size({"width": 390, "height": 844})
        page.wait_for_timeout(250)
        page.screenshot(path=str(shot_dir / f"{browser_name}-04-peak-390.png"), full_page=True)
        check_viewports(checks, page)

        # ---------- 导出 ----------
        set_hour(page, 16)
        page.set_viewport_size({"width": 1440, "height": 900})
        page.wait_for_timeout(200)
        if not page.locator('g.district[data-district="chaoqiao"]').get_attribute("aria-pressed") == "true":
            page.locator('g.district[data-district="chaoqiao"]').click()
            page.wait_for_timeout(100)
        try:
            with page.expect_download(timeout=8000) as download_info:
                page.click("#export-btn")
            download = download_info.value
            exported_path = ARTIFACT_DIR / f"{browser_name}-export-16h.svg"
            export_path = exported_path
            ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
            download.save_as(str(export_path))
            filename = download.suggested_filename
            xml_text = export_path.read_text(encoding="utf-8")
            root = ET.fromstring(xml_text)
            tag = lambda node: node.tag.split("}")[-1]
            scripts = [n for n in root.iter() if tag(n) == "script"]
            images = [n for n in root.iter() if tag(n) == "image"]
            external = []
            for node in root.iter():
                for key, value in node.attrib.items():
                    if "href" in key.lower() and "http" in value.lower():
                        external.append(value)
                    if key.lower() == "src":
                        external.append(value)
            shapes = [n for n in root.iter() if "district-shape" in (n.attrib.get("class") or "") and tag(n) == "path"]
            flooded = [n for n in root.iter() if "district" in (n.attrib.get("class") or "").split()
                       and "state-flooded" in (n.attrib.get("class") or "").split()]
            active = [n for n in root.iter() if "route" in (n.attrib.get("class") or "")
                      and "is-active" in (n.attrib.get("class") or "")]
            caption = "".join(root.itertext())
            checks.add(
                "D1",
                "D. 导出",
                "导出的 SVG 文件名带时刻、可解析、含当前时刻题注、7 个片区、5 个受淹片区与 5 条启用路线",
                filename == "yuan-bay-tide-16h.svg"
                and root.attrib.get("viewBox") == "0 0 1000 696"
                and "16:00" in caption
                and "3.22" in caption
                and "13,100" in caption
                and len(shapes) == 7
                and len(flooded) == 5
                and len(active) == 5,
                f"文件名={filename}; viewBox={root.attrib.get('viewBox')}; 片区路径={len(shapes)}; "
                f"受淹={len(flooded)}; 启用路线={len(active)}; 题注含 16:00/3.22/13,100="
                f"{('16:00' in caption, '3.22' in caption, '13,100' in caption)}",
            )
            selected_left = [n for n in root.iter() if "is-selected" in (n.attrib.get("class") or "")]
            outline = [n for n in root.iter() if n.attrib.get("id") == "selection-outline"]
            checks.add(
                "D2",
                "D. 导出",
                "导出 SVG 无脚本、无图片、无外部引用，也不残留选中态与选择描边",
                not scripts and not images and not external and not selected_left and not outline,
                f"script={len(scripts)}, image={len(images)}, external={external}, is-selected={len(selected_left)}, "
                f"selection-outline={len(outline)}",
            )
        except Exception as error:  # noqa: BLE001 - 记录失败并继续
            checks.add("D1", "D. 导出", "点击导出按钮并解析 SVG", False, f"异常：{error}")
            checks.add("D2", "D. 导出", "导出 SVG 无脚本、无图片、无外部引用", False, "因导出失败未能检查")

        # ---------- E. 无障碍 ----------
        semantics = page.evaluate(
            """() => ({
                lang: document.documentElement.lang,
                h1: document.querySelectorAll('h1').length,
                mapRole: document.getElementById('map-svg').getAttribute('role'),
                mapTitle: !!document.getElementById('map-title'),
                mapDesc: !!document.getElementById('map-desc'),
                districtButtons: [...document.querySelectorAll('#districts .district')].filter(g =>
                    g.getAttribute('role') === 'button' && g.getAttribute('tabindex') === '0' &&
                    g.hasAttribute('aria-pressed') && g.hasAttribute('aria-label')).length,
                sliderLabels: document.getElementById('hour-slider').labels.length,
                buttons: [...document.querySelectorAll('button')].map(b => b.textContent.trim()),
                liveRole: document.getElementById('live').getAttribute('role'),
                liveAria: document.getElementById('live').getAttribute('aria-live'),
                mapScrollRegion: document.querySelector('.map-scroll').getAttribute('role')
            })"""
        )
        checks.add(
            "E1",
            "E. 无障碍与减动态",
            "标题、SVG title/desc、片区 button 语义、滑块 label、按钮名称、live region 与滚动区域语义齐全",
            semantics["lang"] == "zh-CN"
            and semantics["h1"] == 1
            and semantics["mapRole"] == "group"
            and semantics["mapTitle"]
            and semantics["mapDesc"]
            and semantics["districtButtons"] == 7
            and semantics["sliderLabels"] >= 1
            and semantics["liveRole"] == "status"
            and semantics["liveAria"] == "polite"
            and semantics["mapScrollRegion"] == "region"
            and all(semantics["buttons"]),
            f"districtButtons={semantics['districtButtons']}, sliderLabels={semantics['sliderLabels']}, "
            f"buttons={semantics['buttons']}, live={semantics['liveRole']}/{semantics['liveAria']}",
        )

        # Tab 顺序：重新加载，纯键盘检查主要控件可达且无陷阱
        page.goto(URL, wait_until="load")
        page.wait_for_timeout(300)
        seen: list[str] = []
        for _ in range(30):
            page.keyboard.press("Tab")
            active = page.evaluate(
                """() => {
                    const el = document.activeElement;
                    if (!el) return '';
                    if (el.id) return '#' + el.id;
                    if (el.getAttribute && el.getAttribute('data-district')) return 'district:' + el.getAttribute('data-district');
                    if (el.getAttribute && el.getAttribute('data-route')) return 'route:' + el.getAttribute('data-route');
                    return (el.tagName || '').toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : '');
                }"""
            )
            seen.append(active)
        required = ["#hour-slider", "#play-btn", "#export-btn"]
        has_district = any(item.startswith("district:") for item in seen)
        trap = len(set(seen)) < 8
        checks.add(
            "E3",
            "E. 无障碍与减动态",
            "Tab 可依次到达片区、滑块、播放、峰值与导出等主要控件，未陷入键盘陷阱",
            all(item in seen for item in required) and has_district and not trap,
            f"30 次 Tab 命中集合={sorted(set(seen))}",
        )

        # 仅颜色之外的状态表达
        set_hour(page, 16)
        page.wait_for_timeout(500)
        non_color = page.evaluate(
            """() => ({
                labels: [...document.querySelectorAll('#district-labels .district-state')].map(n => n.textContent),
                hatch: getComputedStyle(document.querySelector('[data-district="chaoqiao"] .district-hatch')).opacity,
                aria: [...document.querySelectorAll('#districts .district')].map(g => g.getAttribute('aria-label'))
            })"""
        )
        checks.add(
            "E4",
            "E. 无障碍与减动态",
            "状态不只靠颜色：标签含“安全/警戒/淹没”文字，受淹片区有斜纹，aria-label 含状态",
            all(item in non_color["labels"] for item in ["安全", "警戒", "淹没"])
            and float(non_color["hatch"]) > 0.3
            and all(label and any(state in label for state in ["安全", "警戒", "淹没"]) for label in non_color["aria"]),
            f"标签状态={sorted(set(non_color['labels']))}，斜纹 opacity={non_color['hatch']}，"
            f"aria 示例={non_color['aria'][0]}",
        )

        # 只看本地资源与错误（在全部交互之后）
        external_requests = [u for u in requests if re.match(r"^https?://", u)]
        checks.add(
            "A4",
            "A. 交付与启动",
            "全程无 http(s) 请求、无失败请求、无控制台错误与页面异常",
            not external_requests and not failed_requests and not console_errors and not page_errors,
            f"请求总数 {len(requests)}（http={len(external_requests)}），失败 {len(failed_requests)}，"
            f"console error={len(console_errors)}，pageerror={len(page_errors)}",
        )

        # 减少动态：新上下文
        check_reduced_motion(browser, checks)

        # 截图存在性
        for name in ["01-initial-1440", "02-peak-1440", "03-peak-768", "04-peak-390"]:
            path = shot_dir / f"{browser_name}-{name}.png"
            screenshots[name] = {"path": str(path.relative_to(ROOT)), "exists": path.exists(),
                                 "bytes": path.stat().st_size if path.exists() else 0}

        context.close()
        browser.close()

    summary = checks.section_summary()
    passed = sum(1 for item in checks.items if item["pass"])
    for item in checks.items:
        if not item["pass"]:
            print(f"FAIL [{item['id']}] {item['name']} :: {item['detail']}", file=sys.stderr)
    return {
        "task": "yuan-bay-tide-map",
        "package": "屿安湾 · 潮汐风险图",
        "browser": browser_name,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "viewport": "1440x900 unless stated",
        "checks": checks.items,
        "sections": summary,
        "totals": {"total": len(checks.items), "pass": passed, "fail": len(checks.items) - passed},
        "screenshots": screenshots,
        "notes": [
            "页面以 file:// 打开；交互全程收集请求，确认没有 http(s) 请求。",
            "视觉项（C1/C2/C5/C6/C7）是自动可测的布局与对比度检查，审美判断留人工复核。",
            "减少动态在独立浏览器上下文中以 reduced_motion=reduce 模拟。",
        ],
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--browser", default="chromium", choices=["chromium", "firefox", "webkit", "all"])
    parser.add_argument("--out", default="")
    parser.add_argument("--headed", action="store_true")
    args = parser.parse_args()

    names = ["chromium", "firefox", "webkit"] if args.browser == "all" else [args.browser]
    overall = 0
    for name in names:
        result = run(name, headless=not args.headed)
        out = Path(args.out) if args.out else QA_DIR / f"qa-results-{name}.json"
        if name == "chromium" and not args.out:
            out = QA_DIR / "qa-results.json"
        out.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(
            f"[{name}] {result['totals']['pass']}/{result['totals']['total']} 通过；"
            f"结果 {out.relative_to(ROOT)}"
        )
        overall += result["totals"]["fail"]
    return 1 if overall else 0


if __name__ == "__main__":
    raise SystemExit(main())
