/*
 * 屿安湾 · 潮汐风险图 — 纯函数计算内核
 *
 * 同一份代码供页面（经典脚本，挂到 window.TideModel）和 Node 单元测试
 * （CommonJS require）使用。这里不读写 DOM，也不依赖任何库。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TideModel = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // 所有比较都先换算成厘米的整数，避免 1.2 - 0.9 = 0.29999999999999993
  // 这类浮点误差在 0.30 m 警戒边界上产生错误判定。
  function cm(value) {
    return Math.round(Number(value) * 100);
  }

  function classify(elevationM, waterM, marginM) {
    var elevation = cm(elevationM);
    var water = cm(waterM);
    var margin = cm(marginM === undefined || marginM === null ? 0.3 : marginM);
    if (water >= elevation) return 'flooded';
    if (elevation - water < margin) return 'watch';
    return 'safe';
  }

  function formatHour(index) {
    return String(index).padStart(2, '0') + ':00';
  }

  function formatNumber(value) {
    var n = Math.round(Number(value));
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function findPeak(data) {
    var best = 0;
    for (var i = 1; i < data.forecast.length; i += 1) {
      if (data.forecast[i].water_level_m > data.forecast[best].water_level_m) {
        best = i;
      }
    }
    return best;
  }

  function totalPopulation(data) {
    return data.districts.reduce(function (sum, d) {
      return sum + d.population;
    }, 0);
  }

  function marginText(state, elevationM, waterM, marginM) {
    var margin = marginM === undefined || marginM === null ? 0.3 : marginM;
    var delta = cm(waterM) - cm(elevationM);
    var metres = function (value) {
      return (value / 100).toFixed(2);
    };
    if (state === 'flooded') {
      return '潮位高出 ' + metres(delta) + ' m';
    }
    if (state === 'watch') {
      return '距淹没还差 ' + metres(-delta) + ' m';
    }
    return '距警戒还差 ' + metres(cm(elevationM) - cm(waterM) - cm(margin)) + ' m';
  }

  /**
   * 计算某一小时的完整状态。所有汇总值都由 districts / routes / shelters
   * 三份输入推导，页面不预先写入任何计数。
   */
  function stateAt(data, hourIndex) {
    var max = data.forecast.length - 1;
    var index = clamp(Math.round(Number(hourIndex)), 0, max);
    var forecast = data.forecast[index];
    var water = forecast.water_level_m;
    var margin = data.meta && typeof data.meta.advisory_margin_m === 'number'
      ? data.meta.advisory_margin_m
      : 0.3;

    var rows = data.districts.map(function (district) {
      var state = classify(district.elevation_m, water, margin);
      return Object.assign({}, district, {
        state: state,
        margin_text: marginText(state, district.elevation_m, water, margin)
      });
    });

    var flooded = rows.filter(function (row) { return row.state === 'flooded'; });
    var watch = rows.filter(function (row) { return row.state === 'watch'; });
    var floodedIds = flooded.map(function (row) { return row.id; });

    var activeRoutes = (data.routes || []).filter(function (route) {
      return floodedIds.indexOf(route.from) !== -1;
    });
    var openShelterIds = [];
    activeRoutes.forEach(function (route) {
      if (openShelterIds.indexOf(route.to) === -1) openShelterIds.push(route.to);
    });
    var openShelters = (data.shelters || []).filter(function (shelter) {
      return openShelterIds.indexOf(shelter.id) !== -1;
    });

    var atRiskPopulation = flooded.reduce(function (sum, row) {
      return sum + row.population;
    }, 0);
    var openCapacity = openShelters.reduce(function (sum, shelter) {
      return sum + shelter.capacity;
    }, 0);

    return {
      hour: index,
      label: formatHour(index),
      water_level_m: water,
      advisory_margin_m: margin,
      rows: rows,
      flooded: flooded,
      watch: watch,
      floodedCount: flooded.length,
      watchCount: watch.length,
      safeCount: rows.length - flooded.length - watch.length,
      atRiskPopulation: atRiskPopulation,
      activeRoutes: activeRoutes,
      activeRouteCount: activeRoutes.length,
      openShelters: openShelters,
      openShelterCount: openShelters.length,
      openCapacity: openCapacity,
      remainingCapacity: openCapacity - atRiskPopulation
    };
  }

  return {
    cm: cm,
    classify: classify,
    stateAt: stateAt,
    findPeak: findPeak,
    totalPopulation: totalPopulation,
    marginText: marginText,
    formatHour: formatHour,
    formatNumber: formatNumber
  };
});
