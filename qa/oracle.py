#!/usr/bin/env python3
"""独立复算：只用 Python 标准库，从 task/input/data 重新推导全部参考数值。

与 reference/model.js 相互独立（不调用 Node，也不读取 data.js）。输出写入
task/evidence/expected-metrics.json，浏览器验收脚本用这份期望值核对页面。

用法：
    python qa/oracle.py            # 重新生成并打印摘要
    python qa/oracle.py --check    # 只看当前文件是否与重算结果一致
"""
from __future__ import annotations

import argparse
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INPUT = ROOT / "task" / "input" / "data"
OUTPUT = ROOT / "task" / "evidence" / "expected-metrics.json"


def load() -> tuple[dict, list[dict], list[dict], list[dict]]:
    districts = json.loads((INPUT / "districts.json").read_text(encoding="utf-8"))
    shelters = json.loads((INPUT / "shelters.json").read_text(encoding="utf-8"))["shelters"]
    routes = json.loads((INPUT / "routes.json").read_text(encoding="utf-8"))["routes"]
    forecast = []
    with (INPUT / "tide-forecast.csv").open(encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            forecast.append({"hour": row["hour"].strip(), "water_level_m": float(row["water_level_m"])})
    return districts, shelters, routes, forecast


def centimetres(value: float) -> int:
    return int(round(value * 100))


def state_of(elevation: float, water: float, margin: float) -> str:
    e, w, m = centimetres(elevation), centimetres(water), centimetres(margin)
    if w >= e:
        return "flooded"
    if e - w < m:
        return "watch"
    return "safe"


def summarize(districts: dict, shelters: list[dict], routes: list[dict], forecast: list[dict], index: int) -> dict:
    meta = districts["meta"]
    water = forecast[index]["water_level_m"]
    margin = meta["advisory_margin_m"]
    rows = []
    for district in districts["districts"]:
        rows.append(
            {
                "id": district["id"],
                "name": district["name"],
                "state": state_of(district["elevation_m"], water, margin),
                "population": district["population"],
            }
        )
    flooded = [row for row in rows if row["state"] == "flooded"]
    watch = [row for row in rows if row["state"] == "watch"]
    flooded_ids = {row["id"] for row in flooded}
    active = [route for route in routes if route["from"] in flooded_ids]
    open_ids = {route["to"] for route in active}
    open_shelters = [shelter for shelter in shelters if shelter["id"] in open_ids]
    population = sum(row["population"] for row in flooded)
    capacity = sum(shelter["capacity"] for shelter in open_shelters)
    return {
        "hour": forecast[index]["hour"],
        "water_level_m": water,
        "flooded": len(flooded),
        "watch": len(watch),
        "atRiskPopulation": population,
        "activeRoutes": len(active),
        "openShelters": len(open_shelters),
        "openShelterIds": sorted(open_ids),
        "openCapacity": capacity,
        "remainingCapacity": capacity - population,
        "floodedIds": [row["id"] for row in flooded],
        "watchIds": [row["id"] for row in watch],
    }


def build() -> dict:
    districts, shelters, routes, forecast = load()
    hours = {}
    for index, row in enumerate(forecast):
        hours[row["hour"]] = summarize(districts, shelters, routes, forecast, index)

    peak_index = max(range(len(forecast)), key=lambda i: forecast[i]["water_level_m"])
    peak = hours[forecast[peak_index]["hour"]]

    # 改输入验证：把 00:00 潮位从 0.90 改成 1.70，重算一次。
    changed = json.loads(json.dumps(forecast))
    changed[0]["water_level_m"] = 1.7
    mutation = summarize(districts, shelters, routes, changed, 0)

    return {
        "generatedBy": "qa/oracle.py（Python 标准库独立复算，不读取 reference/data.js 或 model.js）",
        "rules": districts["meta"]["rules"],
        "inputs": {
            "districts": len(districts["districts"]),
            "shelters": len(shelters),
            "routes": len(routes),
            "forecastPoints": len(forecast),
            "populationTotal": sum(d["population"] for d in districts["districts"]) == districts["meta"]["population_total"],
        },
        "peak": {
            "hour": peak["hour"],
            "water_level_m": peak["water_level_m"],
            "flooded": peak["flooded"],
        },
        "hours": hours,
        "mutationCheck": {
            "change": "tide-forecast.csv 的 00:00 潮位由 0.90 m 改为 1.70 m，其余不变",
            "expected": {
                "flooded": mutation["flooded"],
                "watch": mutation["watch"],
                "atRiskPopulation": mutation["atRiskPopulation"],
                "activeRoutes": mutation["activeRoutes"],
                "openShelters": mutation["openShelters"],
                "openShelterIds": mutation["openShelterIds"],
                "openCapacity": mutation["openCapacity"],
                "remainingCapacity": mutation["remainingCapacity"],
            },
        },
        "notes": [
            "所有比较按 0.01 m 取整，与题面规则一致。",
            "开放避难点按启用路线的终点去重，容量只计一次。",
            "本文件只用于验收与参考，不应出现在交付页面的硬编码里。",
        ],
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    data = build()
    text = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    if args.check:
        current = OUTPUT.read_text(encoding="utf-8") if OUTPUT.exists() else ""
        if current != text:
            print("expected-metrics.json 与独立复算结果不一致；请重跑 python qa/oracle.py")
            return 1
        print("expected-metrics.json 与独立复算一致。")
        return 0
    OUTPUT.write_text(text, encoding="utf-8")
    print("已写入", OUTPUT.relative_to(ROOT))
    print("峰值", data["peak"])
    for hour in ["00:00", "01:00", "08:00", "09:00", "12:00", "14:00", "16:00", "20:00", "24:00"]:
        row = data["hours"][hour]
        print(
            hour,
            "water", row["water_level_m"],
            "flooded", row["flooded"],
            "watch", row["watch"],
            "pop", row["atRiskPopulation"],
            "routes", row["activeRoutes"],
            "shelters", row["openShelters"],
            "cap", row["openCapacity"],
            "remain", row["remainingCapacity"],
        )
    print("改输入验证", data["mutationCheck"]["expected"])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
