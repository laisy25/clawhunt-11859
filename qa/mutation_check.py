#!/usr/bin/env python3
"""改输入验证：把 00:00 潮位从 0.90 改为 1.70，重建 data.js，再在浏览器里核对。

在临时副本中操作，不改动交付文件。结果写入 qa/mutation-check.json。

用法：python qa/mutation_check.py
"""
from __future__ import annotations

import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
REFERENCE_FILES = [
    "index.html",
    "styles.css",
    "data.js",
    "model.js",
    "app.js",
    "build-data.cjs",
    "package.json",
]


def run() -> int:
    expected_file = ROOT / "task" / "evidence" / "expected-metrics.json"
    expected = json.loads(expected_file.read_text(encoding="utf-8"))["mutationCheck"]["expected"]
    with tempfile.TemporaryDirectory(prefix="yuan-bay-mutation-") as temporary:
        temp = Path(temporary)
        (temp / "reference").mkdir(parents=True)
        (temp / "task" / "input" / "data").mkdir(parents=True)
        for name in REFERENCE_FILES:
            shutil.copy2(ROOT / "reference" / name, temp / "reference" / name)
        for name in ["districts.json", "tide-forecast.csv", "shelters.json", "routes.json"]:
            shutil.copy2(ROOT / "task" / "input" / "data" / name, temp / "task" / "input" / "data" / name)

        csv_path = temp / "task" / "input" / "data" / "tide-forecast.csv"
        text = csv_path.read_text(encoding="utf-8")
        assert "00:00,0.90" in text
        csv_path.write_text(text.replace("00:00,0.90", "00:00,1.70", 1), encoding="utf-8")

        rebuild = subprocess.run(
            ["node", "build-data.cjs"],
            cwd=temp / "reference",
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
        if rebuild.returncode != 0:
            print(rebuild.stdout, rebuild.stderr, file=sys.stderr)
            return 1

        source_hits = []
        for name in ["app.js", "model.js", "index.html"]:
            block = (temp / "reference" / name).read_text(encoding="utf-8")
            for needle in ["13,100", "13100", "6,400", "6400", "16:00", "3.22"]:
                if needle in block:
                    source_hits.append({"file": name, "needle": needle})

        url = (temp / "reference" / "index.html").as_uri()
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page(viewport={"width": 1440, "height": 900})
            page.goto(url, wait_until="load")
            page.wait_for_function("document.querySelectorAll('#districts .district').length === 7")
            page.wait_for_timeout(400)
            observed = page.evaluate(
                """() => ({
                    hour: document.getElementById('hour-label').textContent,
                    water: document.getElementById('water-label').textContent,
                    flooded: document.getElementById('stat-flooded').textContent,
                    watch: document.getElementById('stat-watch').textContent,
                    pop: document.getElementById('stat-pop').textContent,
                    shelters: document.getElementById('stat-shelters').textContent,
                    capacity: document.getElementById('stat-cap').textContent,
                    remaining: document.getElementById('stat-remain').textContent,
                    routes: document.getElementById('stat-routes').textContent,
                    activeRoutes: document.querySelectorAll('#routes .route.is-active').length,
                    openShelters: document.querySelectorAll('#shelters .shelter.is-open').length,
                    openIds: [...document.querySelectorAll('#shelters .shelter.is-open')].map(n => n.getAttribute('data-shelter')),
                    floodedIds: [...document.querySelectorAll('#districts .district.state-flooded')].map(n => n.getAttribute('data-district'))
                })"""
            )
            browser.close()

    passed = (
        observed["hour"] == "00:00"
        and observed["water"] == "1.70"
        and observed["flooded"] == str(expected["flooded"])
        and observed["watch"] == f"警戒 {expected['watch']} 个"
        and observed["pop"] == f"{expected['atRiskPopulation']:,}"
        and observed["shelters"] == str(expected["openShelters"])
        and observed["capacity"] == f"容量 {expected['openCapacity']:,}"
        and observed["remaining"] == f"{expected['remainingCapacity']:,}"
        and observed["activeRoutes"] == expected["activeRoutes"]
        and observed["openShelters"] == expected["openShelters"]
        and sorted(observed["floodedIds"]) == ["chaoqiao", "yancang"]
        and observed["openIds"] == expected["openShelterIds"]
    )
    result = {
        "what": "将 tide-forecast.csv 的 00:00 潮位由 0.90 改为 1.70，重建 data.js 后在浏览器核对",
        "expected": expected,
        "observed": observed,
        "pass": bool(passed),
        "source_hardcoded_hits": source_hits,
        "note": "在临时副本中操作，不改动交付文件；source_hardcoded_hits 为空表示 app.js/model.js/index.html 未写死这些汇总数。",
    }
    out = ROOT / "qa" / "mutation-check.json"
    out.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if passed else 1


if __name__ == "__main__":
    raise SystemExit(run())
