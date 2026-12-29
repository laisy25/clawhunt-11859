'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { fromInputs, renderDataJs } = require('../build-data.cjs');
const model = require('../model.js');

const REFERENCE_DIR = path.join(__dirname, '..');
const INPUT_DIR = path.join(REFERENCE_DIR, '..', 'task', 'input', 'data');

test('data.js 与 task/input/data 完全一致（改输入后需重跑 build-data.cjs）', () => {
  const data = fromInputs();
  const expected = renderDataJs(data);
  const actual = fs.readFileSync(path.join(REFERENCE_DIR, 'data.js'), 'utf8');
  assert.equal(actual, expected);
});

test('输入结构符合题面契约', () => {
  const data = fromInputs();
  assert.equal(data.districts.length, 7);
  assert.equal(data.forecast.length, 25);
  assert.equal(data.shelters.length, 4);
  assert.equal(data.routes.length, 7);
  assert.equal(data.meta.synthetic, true);
  assert.equal(data.meta.advisory_margin_m, 0.3);
  assert.equal(data.districts.every((district) => district.population > 0), true);
  assert.equal(data.forecast[0].hour, '00:00');
  assert.equal(data.forecast[24].hour, '24:00');
  for (let index = 0; index < data.forecast.length; index += 1) {
    assert.equal(data.forecast[index].hour, String(index).padStart(2, '0') + ':00');
    assert.equal(typeof data.forecast[index].water_level_m, 'number');
  }
  const total = data.districts.reduce((sum, district) => sum + district.population, 0);
  assert.equal(total, data.meta.population_total);
});

test('data.js 可以在没有 DOM 的环境中解析为同一份数据', () => {
  const source = fs.readFileSync(path.join(REFERENCE_DIR, 'data.js'), 'utf8');
  const match = source.match(/window\.TIDEWATCH_DATA = ([\s\S]*);\s*$/);
  assert.ok(match, 'data.js 应以 window.TIDEWATCH_DATA = { ... }; 结尾');
  const parsed = JSON.parse(match[1]);
  assert.deepEqual(parsed, fromInputs());
  assert.equal(model.findPeak(parsed), 16);
});

test('输入文件里没有网络地址或脚本引用', () => {
  const names = fs.readdirSync(INPUT_DIR);
  for (const name of names) {
    const text = fs.readFileSync(path.join(INPUT_DIR, name), 'utf8');
    assert.equal(/https?:\/\//.test(text), false, name + ' 不应包含外部地址');
    assert.equal(/<script/i.test(text), false, name + ' 不应包含脚本');
  }
});
