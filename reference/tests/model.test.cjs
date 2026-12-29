'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const model = require('../model.js');
const { fromInputs } = require('../build-data.cjs');

const DATA = fromInputs();
const PEAK = model.findPeak(DATA);

function at(hour) {
  return model.stateAt(DATA, hour);
}

test('警戒与淹没的边界按厘米比较', () => {
  // 00:00 潮位 0.90 m，潮桥里标高 1.20 m，正好差 0.30 m：安全，不是警戒。
  assert.equal(model.classify(1.2, 0.9, 0.3), 'safe');
  // 01:00 潮位 0.95 m，差 0.25 m：警戒。
  assert.equal(model.classify(1.2, 0.95, 0.3), 'watch');
  // 10:00 潮位 2.30 m，灯塔坡标高 2.60 m，正好差 0.30 m：安全。
  assert.equal(model.classify(2.6, 2.3, 0.3), 'safe');
  // 11:00 潮位 2.55 m，差 0.05 m：警戒。
  assert.equal(model.classify(2.6, 2.55, 0.3), 'watch');
  // 潮位等于或高于标高：淹没。
  assert.equal(model.classify(1.2, 1.2, 0.3), 'flooded');
  assert.equal(model.classify(2.0, 2.05, 0.3), 'flooded');
});

test('峰值时刻为 16:00、3.22 m', () => {
  assert.equal(PEAK, 16);
  assert.equal(DATA.forecast[PEAK].water_level_m, 3.22);
  assert.equal(model.formatHour(PEAK), '16:00');
  assert.equal(model.formatHour(0), '00:00');
  assert.equal(model.formatHour(24), '24:00');
});

test('首末时刻没有片区受淹', () => {
  const first = at(0);
  assert.equal(first.floodedCount, 0);
  assert.equal(first.watchCount, 0);
  assert.equal(first.atRiskPopulation, 0);
  assert.equal(first.openShelterCount, 0);
  assert.equal(first.openCapacity, 0);
  assert.equal(first.remainingCapacity, 0);
  assert.equal(first.activeRouteCount, 0);

  // 24:00 潮位 1.86 m：潮桥里/盐仓湾淹没，渔市街警戒。
  const last = at(24);
  assert.equal(last.floodedCount, 2);
  assert.equal(last.watchCount, 1);
  assert.deepEqual(last.flooded.map((row) => row.name), ['潮桥里', '盐仓湾']);
  assert.equal(last.atRiskPopulation, 7300);
});

test('08:00 与 09:00 的临界变化', () => {
  const eight = at(8);
  assert.equal(eight.water_level_m, 1.82);
  assert.equal(eight.floodedCount, 2);
  assert.equal(eight.watchCount, 1);
  assert.equal(eight.atRiskPopulation, 7300);
  assert.equal(eight.activeRouteCount, 2);
  assert.equal(eight.openShelterCount, 1);
  assert.equal(eight.openCapacity, 8000);
  assert.equal(eight.remainingCapacity, 700);
  assert.equal(eight.flooded.find((row) => row.id === 'yushi'), undefined);
  assert.equal(eight.watch[0].id, 'yushi');

  const nine = at(9);
  assert.equal(nine.water_level_m, 2.05);
  assert.equal(nine.floodedCount, 3);
  assert.equal(nine.watchCount, 0);
  assert.equal(nine.atRiskPopulation, 9900);
  assert.equal(nine.openShelterCount, 2);
  assert.equal(nine.openCapacity, 11000);
  assert.equal(nine.remainingCapacity, 1100);
  assert.equal(nine.activeRouteCount, 3);
});

test('14:00 与 15:00 的警戒边界', () => {
  const fourteen = at(14);
  assert.equal(fourteen.floodedCount, 5);
  assert.equal(fourteen.watchCount, 0);
  assert.equal(fourteen.rows.find((row) => row.id === 'banshan').state, 'safe');

  const fifteen = at(15);
  assert.equal(fifteen.watchCount, 1);
  assert.equal(fifteen.rows.find((row) => row.id === 'banshan').state, 'watch');
});

test('16:00 峰值的汇总口径', () => {
  const peak = at(16);
  assert.equal(peak.water_level_m, 3.22);
  assert.equal(peak.floodedCount, 5);
  assert.equal(peak.watchCount, 1);
  assert.equal(peak.safeCount, 1);
  assert.deepEqual(peak.flooded.map((row) => row.id), [
    'chaoqiao', 'yancang', 'dengta', 'yushi', 'jiaoshi'
  ]);
  assert.equal(peak.atRiskPopulation, 13100);
  assert.equal(peak.activeRouteCount, 5);
  assert.equal(peak.openShelterCount, 4);
  assert.equal(peak.openCapacity, 19500);
  assert.equal(peak.remainingCapacity, 6400);
});

test('12:00 与 20:00 的汇总口径', () => {
  const twelve = at(12);
  assert.equal(twelve.floodedCount, 4);
  assert.equal(twelve.watchCount, 1);
  assert.equal(twelve.atRiskPopulation, 11700);
  assert.equal(twelve.openShelterCount, 3);
  assert.equal(twelve.openCapacity, 17000);
  assert.equal(twelve.remainingCapacity, 5300);

  const twenty = at(20);
  assert.equal(twenty.floodedCount, 4);
  assert.equal(twenty.watchCount, 1);
  assert.equal(twenty.rows.find((row) => row.id === 'jiaoshi').state, 'watch');
  assert.equal(twenty.atRiskPopulation, 11700);
  assert.equal(twenty.openShelterCount, 3);
  assert.equal(twenty.openCapacity, 17000);
  assert.equal(twenty.remainingCapacity, 5300);
});

test('开放避难点按启用路线去重，不重复计容量', () => {
  const peak = at(16);
  // 潮桥里、盐仓湾都去 S1，S1 只计一次。
  assert.equal(peak.openShelters.filter((shelter) => shelter.id === 'S1').length, 1);
  assert.equal(peak.openShelters.reduce((sum, shelter) => sum + shelter.capacity, 0), 19500);
});

test('数据变化后汇总随之变化，不是写死的数字', () => {
  const changed = JSON.parse(JSON.stringify(DATA));
  changed.forecast[0].water_level_m = 1.7;
  const now = model.stateAt(changed, 0);
  assert.equal(now.floodedCount, 2);
  assert.equal(now.atRiskPopulation, 7300);
  assert.deepEqual(now.flooded.map((row) => row.id), ['chaoqiao', 'yancang']);
  assert.equal(now.openShelterCount, 1);
  assert.equal(now.openCapacity, 8000);
  assert.equal(now.remainingCapacity, 700);

  // 只改潮位，不改片区和避难点；同时确认原数据仍为 0 个受淹（无副作用）。
  assert.equal(at(0).floodedCount, 0);
});

test('数字与边界文案', () => {
  assert.equal(model.formatNumber(13100), '13,100');
  assert.equal(model.formatNumber(0), '0');
  assert.equal(model.marginText('flooded', 1.2, 3.22, 0.3), '潮位高出 2.02 m');
  assert.equal(model.marginText('watch', 3.4, 3.22, 0.3), '距淹没还差 0.18 m');
  assert.equal(model.marginText('safe', 3.4, 3.1, 0.3), '距警戒还差 0.00 m');
  assert.equal(model.totalPopulation(DATA), 18800);
});

test('每个片区、避难点、路线在数据中互相对应', () => {
  for (const district of DATA.districts) {
    assert.ok(DATA.shelters.some((shelter) => shelter.id === district.shelter_id), district.id);
    assert.equal(DATA.routes.filter((route) => route.from === district.id).length, 1, district.id);
  }
  for (const route of DATA.routes) {
    assert.ok(DATA.districts.some((district) => district.id === route.from), route.id);
    assert.ok(DATA.shelters.some((shelter) => shelter.id === route.to), route.id);
  }
});
