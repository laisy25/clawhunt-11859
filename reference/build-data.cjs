#!/usr/bin/env node
/*
 * 从 task/input/data/ 读取四份原始输入，校验后生成 reference/data.js。
 * 页面通过 <script src="data.js"> 读取数据，因此可以直接 file:// 打开，
 * 不需要服务器，也不需要联网。
 *
 * 用法：
 *   node build-data.cjs           重新生成 data.js
 *   node build-data.cjs --check   只检查 data.js 是否与输入一致（不写文件）
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const REFERENCE_DIR = __dirname;
const INPUT_DIR = path.join(REFERENCE_DIR, '..', 'task', 'input', 'data');
const OUTPUT_FILE = path.join(REFERENCE_DIR, 'data.js');
const HEADER = '/* 由 reference/build-data.cjs 从 task/input/data 生成；请勿手工修改。 */\n';

function readJson(fileName) {
  return JSON.parse(fs.readFileSync(path.join(INPUT_DIR, fileName), 'utf8'));
}

function parseTideCsv(text) {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines[0] !== 'hour,water_level_m') {
    throw new Error('tide-forecast.csv 的表头必须是 hour,water_level_m');
  }

  const rows = lines.slice(1).map((line, index) => {
    const parts = line.split(',');
    if (parts.length !== 2) throw new Error('tide-forecast.csv 第 ' + (index + 2) + ' 行格式错误');
    const label = parts[0].trim();
    const water = Number(parts[1]);
    if (!/^\d{2}:\d{2}$/.test(label)) {
      throw new Error('tide-forecast.csv 第 ' + (index + 2) + ' 行 hour 格式错误：' + parts[0]);
    }
    if (!Number.isFinite(water) || water < 0 || water > 10) {
      throw new Error('tide-forecast.csv 第 ' + (index + 2) + ' 行潮位不合法：' + parts[1]);
    }
    return { hour: label, water_level_m: water };
  });

  if (rows.length !== 25) {
    throw new Error('tide-forecast.csv 需要 00:00–24:00 共 25 个整点，实际 ' + rows.length + ' 个');
  }
  rows.forEach((row, index) => {
    if (row.hour !== String(index).padStart(2, '0') + ':00') {
      throw new Error('tide-forecast.csv 第 ' + index + ' 个时刻应为 ' + String(index).padStart(2, '0') + ':00');
    }
  });
  return rows;
}

function fromInputs() {
  const districtsFile = readJson('districts.json');
  const sheltersFile = readJson('shelters.json');
  const routesFile = readJson('routes.json');
  const forecast = parseTideCsv(fs.readFileSync(path.join(INPUT_DIR, 'tide-forecast.csv'), 'utf8'));

  const districts = districtsFile.districts;
  const shelters = sheltersFile.shelters;
  const routes = routesFile.routes;

  if (!Array.isArray(districts) || districts.length !== 7) {
    throw new Error('districts.json 需要 7 个片区，实际 ' + (districts || []).length + ' 个');
  }
  if (!Array.isArray(shelters) || shelters.length === 0) throw new Error('shelters.json 为空');
  if (!Array.isArray(routes) || routes.length !== districts.length) {
    throw new Error('每个片区应恰有一条撤离路线（' + districts.length + ' 条），实际 ' + (routes || []).length + ' 条');
  }

  const districtIds = new Set(districts.map((d) => d.id));
  const shelterById = new Map(shelters.map((s) => [s.id, s]));

  let population = 0;
  districts.forEach((district) => {
    population += district.population;
    if (!district.shelter_id || !shelterById.has(district.shelter_id)) {
      throw new Error('片区 ' + district.id + ' 的 shelter_id 不在 shelters.json 中');
    }
    if (!district.path || !/^M/.test(district.path)) {
      throw new Error('片区 ' + district.id + ' 缺少有效的 SVG path');
    }
  });
  if (population !== districtsFile.meta.population_total) {
    throw new Error(
      '片区人口合计 ' + population + ' 与 meta.population_total ' +
      districtsFile.meta.population_total + ' 不一致'
    );
  }

  shelters.forEach((shelter) => {
    if (!districtIds.has(shelter.district_id)) {
      throw new Error('避难点 ' + shelter.id + ' 的 district_id 不存在');
    }
    if (!Number.isInteger(shelter.capacity) || shelter.capacity <= 0) {
      throw new Error('避难点 ' + shelter.id + ' 的容量不合法');
    }
  });

  const routeFrom = new Set();
  routes.forEach((route) => {
    if (!districtIds.has(route.from)) throw new Error('路线 ' + route.id + ' 的 from 不存在');
    if (!shelterById.has(route.to)) throw new Error('路线 ' + route.id + ' 的 to 不存在');
    if (routeFrom.has(route.from)) throw new Error('片区 ' + route.from + ' 有多条路线');
    routeFrom.add(route.from);
    if (!route.path || !/^M/.test(route.path)) {
      throw new Error('路线 ' + route.id + ' 缺少有效的 SVG path');
    }
    if (!(route.length_km > 0) || !(route.walk_minutes > 0)) {
      throw new Error('路线 ' + route.id + ' 的长度或步行时间不合法');
    }
  });

  return {
    meta: districtsFile.meta,
    viewBox: districtsFile.viewBox,
    districts,
    forecast,
    shelters,
    routes
  };
}

function renderDataJs(data) {
  return HEADER + 'window.TIDEWATCH_DATA = ' + JSON.stringify(data, null, 2) + ';\n';
}

function main() {
  const checkOnly = process.argv.includes('--check');
  const data = fromInputs();
  const next = renderDataJs(data);
  const previous = fs.existsSync(OUTPUT_FILE) ? fs.readFileSync(OUTPUT_FILE, 'utf8') : '';

  if (checkOnly) {
    if (previous !== next) {
      console.error('data.js 与 task/input/data 不一致，请运行 node build-data.cjs 重新生成。');
      process.exitCode = 1;
      return;
    }
    console.log('data.js 与 task/input/data 一致（' + data.districts.length + ' 个片区、' +
      data.forecast.length + ' 个时刻、' + data.shelters.length + ' 个避难点、' +
      data.routes.length + ' 条路线）。');
    return;
  }

  fs.writeFileSync(OUTPUT_FILE, next, 'utf8');
  console.log('已生成 reference/data.js：' + data.districts.length + ' 个片区、' +
    data.forecast.length + ' 个时刻、' + data.shelters.length + ' 个避难点、' +
    data.routes.length + ' 条路线，人口合计 ' + data.meta.population_total + '。');
}

if (require.main === module) {
  main();
}

module.exports = { fromInputs, renderDataJs, parseTideCsv };
