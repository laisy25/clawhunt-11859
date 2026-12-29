/*
 * 屿安湾 · 潮汐风险图 — 页面交互
 * 依赖：data.js（window.TIDEWATCH_DATA）、model.js（window.TideModel）
 */
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var PLAY_INTERVAL_MS = 900;
  var data = window.TIDEWATCH_DATA;
  var model = window.TideModel;
  var liveRegion = document.getElementById('live');

  if (!data || !model) {
    if (liveRegion) {
      liveRegion.textContent = '页面数据或计算模块未能加载，请检查 data.js 与 model.js 是否与 index.html 位于同一目录。';
    }
    return;
  }

  var MAX_HOUR = data.forecast.length - 1;
  var TOTAL_POPULATION = model.totalPopulation(data);
  var state = {
    hour: 0,
    selectedId: null,
    playing: false,
    timer: null
  };

  var el = {
    play: document.getElementById('play-btn'),
    prev: document.getElementById('prev-btn'),
    next: document.getElementById('next-btn'),
    peak: document.getElementById('peak-btn'),
    export: document.getElementById('export-btn'),
    slider: document.getElementById('hour-slider'),
    hourLabel: document.getElementById('hour-label'),
    waterLabel: document.getElementById('water-label'),
    peakSummary: document.getElementById('peak-summary'),
    statFlooded: document.getElementById('stat-flooded'),
    statTotal: document.getElementById('stat-total'),
    statWatch: document.getElementById('stat-watch'),
    statPop: document.getElementById('stat-pop'),
    statPopSub: document.getElementById('stat-pop-sub'),
    statShelters: document.getElementById('stat-shelters'),
    statCap: document.getElementById('stat-cap'),
    statRemain: document.getElementById('stat-remain'),
    statRoutes: document.getElementById('stat-routes'),
    detail: document.getElementById('detail-content'),
    districts: document.getElementById('districts'),
    labels: document.getElementById('district-labels'),
    routes: document.getElementById('routes'),
    shelters: document.getElementById('shelters'),
    map: document.getElementById('map-svg'),
    outline: document.getElementById('selection-outline'),
    gauge: document.getElementById('tide-gauge'),
    mapStyle: document.getElementById('map-style')
  };

  var districtEls = {};
  var labelEls = {};
  var routeEls = {};
  var shelterEls = {};
  var gaugeParts = { markers: {} };

  var STATE_NAMES = { safe: '安全', watch: '警戒', flooded: '淹没' };

  function svg(tag, attrs) {
    var node = document.createElementNS(NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        node.setAttribute(key, attrs[key]);
      });
    }
    return node;
  }

  function div(className, text) {
    var node = document.createElement('div');
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function stateName(value) {
    return STATE_NAMES[value] || value;
  }

  function districtById(id) {
    return data.districts.filter(function (district) { return district.id === id; })[0];
  }

  function shelterById(id) {
    return data.shelters.filter(function (shelter) { return shelter.id === id; })[0];
  }

  function routeByFrom(id) {
    return data.routes.filter(function (route) { return route.from === id; })[0];
  }

  /* ---------- 构建静态地图 ---------- */

  function buildMap() {
    data.districts.forEach(function (district) {
      var group = svg('g', {
        'class': 'district state-safe',
        'data-district': district.id,
        'role': 'button',
        'tabindex': '0',
        'aria-pressed': 'false'
      });
      var title = svg('title');
      title.textContent = district.name;
      var shape = svg('path', { 'class': 'district-shape', d: district.path });
      var hatch = svg('path', {
        'class': 'district-hatch',
        d: district.path,
        'aria-hidden': 'true'
      });

      group.appendChild(title);
      group.appendChild(shape);
      group.appendChild(hatch);
      group.addEventListener('click', function () {
        toggleSelect(district.id);
      });
      group.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          toggleSelect(district.id);
        }
      });
      group.addEventListener('focus', function () {
        showOutline(district.id);
      });
      group.addEventListener('blur', function () {
        showOutline(state.selectedId);
      });

      districtEls[district.id] = group;
      el.districts.appendChild(group);

      var labelGroup = svg('g', {
        'class': 'district-label-group state-safe',
        'data-label': district.id
      });
      var text = svg('text', {
        'class': 'district-label',
        x: district.label.x,
        y: district.label.y,
        'text-anchor': 'middle'
      });
      var nameTspan = svg('tspan', {
        'class': 'district-name',
        x: district.label.x,
        dy: '0'
      });
      nameTspan.textContent = district.name;
      var stateTspan = svg('tspan', {
        'class': 'district-state',
        x: district.label.x,
        dy: '21'
      });
      stateTspan.textContent = '安全';
      text.appendChild(nameTspan);
      text.appendChild(stateTspan);
      labelGroup.appendChild(text);
      labelEls[district.id] = { group: labelGroup, state: stateTspan };
      el.labels.appendChild(labelGroup);
    });

    data.routes.forEach(function (route) {
      var path = svg('path', {
        'class': 'route',
        'data-route': route.id,
        d: route.path
      });
      routeEls[route.id] = path;
      el.routes.appendChild(path);
    });

    data.shelters.forEach(function (shelter) {
      var group = svg('g', { 'class': 'shelter', 'data-shelter': shelter.id });
      var title = svg('title');
      title.textContent = shelter.name + ' · 容量 ' + model.formatNumber(shelter.capacity) + ' 人';
      var disc = svg('circle', {
        'class': 'shelter-disc',
        cx: shelter.x,
        cy: shelter.y,
        r: 11
      });
      var plus = svg('path', {
        'class': 'shelter-plus',
        d: 'M ' + (shelter.x - 5) + ' ' + shelter.y + ' h 10 M ' + shelter.x + ' ' +
          (shelter.y - 5) + ' v 10'
      });
      var label = svg('text', {
        'class': 'shelter-label',
        x: shelter.label_x,
        y: shelter.label_y,
        'text-anchor': shelter.label_anchor || 'middle'
      });
      label.textContent = shelter.short_name || shelter.name;
      group.appendChild(title);
      group.appendChild(disc);
      group.appendChild(plus);
      group.appendChild(label);
      shelterEls[shelter.id] = group;
      el.shelters.appendChild(group);
    });
  }

  function buildGauge() {
    var x0 = 20;
    var x1 = 300;
    var maxValue = 4;
    var trackY = 42;
    var trackH = 12;

    function xAt(value) {
      return x0 + (Math.min(maxValue, Math.max(0, value)) / maxValue) * (x1 - x0);
    }

    var track = svg('rect', {
      'class': 'gauge-track',
      x: x0,
      y: trackY,
      width: x1 - x0,
      height: trackH,
      rx: 6
    });
    var fill = svg('rect', {
      'class': 'gauge-fill',
      x: x0,
      y: trackY,
      width: 0,
      height: trackH,
      rx: 4
    });
    el.gauge.appendChild(track);
    el.gauge.appendChild(fill);

    for (var tick = 0; tick <= maxValue; tick += 1) {
      var tx = xAt(tick);
      el.gauge.appendChild(svg('line', {
        'class': 'gauge-tick',
        x1: tx,
        y1: trackY + trackH + 4,
        x2: tx,
        y2: trackY + trackH + 9
      }));
      var tickLabel = svg('text', {
        'class': 'gauge-tick-label',
        x: tx,
        y: trackY + trackH + 22
      });
      tickLabel.textContent = String(tick);
      el.gauge.appendChild(tickLabel);
    }
    var unit = svg('text', {
      'class': 'gauge-tick-label',
      x: 312,
      y: trackY + trackH + 22
    });
    unit.textContent = 'm';
    el.gauge.appendChild(unit);

    data.districts.forEach(function (district) {
      var marker = svg('circle', {
        'class': 'gauge-marker',
        cx: xAt(district.elevation_m),
        cy: 28,
        r: 5
      });
      var title = svg('title');
      title.textContent = district.name + ' · 标高 ' + district.elevation_m.toFixed(2) + ' m';
      marker.appendChild(title);
      gaugeParts.markers[district.id] = marker;
      el.gauge.appendChild(marker);
    });

    var waterLine = svg('line', {
      'class': 'gauge-water-line',
      x1: xAt(0),
      y1: 18,
      x2: xAt(0),
      y2: trackY + trackH + 2
    });
    el.gauge.appendChild(waterLine);

    var waterText = svg('text', {
      'class': 'gauge-current',
      x: x0,
      y: 14
    });
    waterText.textContent = '0.90 m';
    el.gauge.appendChild(waterText);

    gaugeParts.fill = fill;
    gaugeParts.line = waterLine;
    gaugeParts.text = waterText;
  }

  /* ---------- 更新页面 ---------- */

  function updateGauge(snap) {
    var x0 = 20;
    var x1 = 300;
    var maxValue = 4;
    var width = Math.max(0, Math.min(maxValue, snap.water_level_m) / maxValue) * (x1 - x0);
    gaugeParts.fill.setAttribute('width', width.toFixed(2));
    [snap.rows].forEach(function (rows) {
      rows.forEach(function (row) {
        var marker = gaugeParts.markers[row.id];
        if (marker) marker.setAttribute('fill', stateColor(row.state));
      });
    });
    gaugeParts.line.setAttribute('x1', (x0 + width).toFixed(2));
    gaugeParts.line.setAttribute('x2', (x0 + width).toFixed(2));
    gaugeParts.text.textContent = snap.water_level_m.toFixed(2) + ' m';
    el.gauge.setAttribute(
      'aria-label',
      '潮位标尺，范围 0 到 4 米，当前 ' + snap.water_level_m.toFixed(2) + ' 米'
    );
  }

  function stateColor(value) {
    if (value === 'flooded') return '#e08a73';
    if (value === 'watch') return '#f2cf8c';
    return '#a9c7a2';
  }

  function updateDetail(snap) {
    if (!state.selectedId) {
      el.detail.replaceChildren(
        div('detail-empty', '点选地图上的片区（或按 Enter）查看标高、人口、避难点与路线。')
      );
      return;
    }
    var row = snap.rows.filter(function (item) { return item.id === state.selectedId; })[0];
    if (!row) return;
    var shelter = shelterById(row.shelter_id);
    var route = routeByFrom(row.id);
    var routeActive = snap.activeRoutes.some(function (item) { return item.id === route.id; });

    var head = div('detail-head');
    var name = document.createElement('p');
    name.className = 'detail-name';
    name.textContent = row.name;
    var tag = div('tag tag--' + row.state, stateName(row.state));
    head.appendChild(name);
    head.appendChild(tag);

    var dl = document.createElement('dl');
    dl.className = 'detail-grid';
    var facts = [
      ['片区标高', row.elevation_m.toFixed(2) + ' m'],
      ['常住人口', model.formatNumber(row.population)],
      ['潮位关系', row.margin_text],
      ['对应避难点', shelter.name + ' · ' + model.formatNumber(shelter.capacity) + ' 人'],
      ['撤离路线', route.length_km.toFixed(1) + ' km · 步行约 ' + route.walk_minutes + ' 分钟'],
      ['路线状态', routeActive ? '已启用' : '未启用']
    ];
    facts.forEach(function (fact) {
      var wrapper = document.createElement('div');
      var dt = document.createElement('dt');
      dt.textContent = fact[0];
      var dd = document.createElement('dd');
      dd.textContent = fact[1];
      wrapper.appendChild(dt);
      wrapper.appendChild(dd);
      dl.appendChild(wrapper);
    });

    var hint = document.createElement('p');
    hint.className = 'detail-hint';
    hint.textContent = row.hint;

    el.detail.replaceChildren(head, dl, hint);
  }

  function announce(snap) {
    if (!liveRegion) return;
    liveRegion.textContent = snap.label + '，潮位 ' + snap.water_level_m.toFixed(2) +
      ' 米，淹没 ' + snap.floodedCount + ' 个片区，受影响人口 ' +
      model.formatNumber(snap.atRiskPopulation) + ' 人，开放避难点 ' +
      snap.openShelterCount + ' 个，容量余量 ' +
      model.formatNumber(snap.remainingCapacity) + ' 人。';
  }

  function updatePlayButton() {
    if (state.playing) {
      el.play.textContent = '暂停';
      el.play.setAttribute('aria-label', '暂停播放');
    } else if (state.hour >= MAX_HOUR) {
      el.play.textContent = '重播';
      el.play.setAttribute('aria-label', '从 00:00 重新播放');
    } else {
      el.play.textContent = '播放';
      el.play.setAttribute('aria-label', '自动播放 24 小时预报');
    }
  }

  function update(options) {
    var opts = options || {};
    var snap = model.stateAt(data, state.hour);

    el.hourLabel.textContent = snap.label;
    el.waterLabel.textContent = snap.water_level_m.toFixed(2);
    el.slider.value = String(state.hour);
    el.slider.setAttribute('aria-valuetext', snap.label + '，潮位 ' + snap.water_level_m.toFixed(2) + ' 米');

    snap.rows.forEach(function (row) {
      var group = districtEls[row.id];
      var selected = state.selectedId === row.id;
      group.setAttribute('class', 'district state-' + row.state + (selected ? ' is-selected' : ''));
      group.setAttribute('aria-pressed', selected ? 'true' : 'false');
      group.setAttribute(
        'aria-label',
        row.name + '，标高 ' + row.elevation_m.toFixed(2) + ' 米，人口 ' +
        model.formatNumber(row.population) + '，状态' + stateName(row.state) + '，' +
        row.margin_text
      );
      var title = group.querySelector('title');
      if (title) {
        title.textContent = row.name + ' · ' + stateName(row.state) + ' · 标高 ' +
          row.elevation_m.toFixed(2) + ' m';
      }
      var label = labelEls[row.id];
      if (label) {
        label.group.setAttribute('class', 'district-label-group state-' + row.state);
        label.state.textContent = stateName(row.state);
      }
    });

    var activeRouteIds = snap.activeRoutes.map(function (route) { return route.id; });
    data.routes.forEach(function (route) {
      routeEls[route.id].classList.toggle('is-active', activeRouteIds.indexOf(route.id) !== -1);
    });

    var openShelterIds = snap.openShelters.map(function (shelter) { return shelter.id; });
    data.shelters.forEach(function (shelter) {
      shelterEls[shelter.id].classList.toggle('is-open', openShelterIds.indexOf(shelter.id) !== -1);
    });

    el.statFlooded.textContent = String(snap.floodedCount);
    el.statTotal.textContent = ' / ' + snap.rows.length;
    el.statWatch.textContent = '警戒 ' + snap.watchCount + ' 个';
    el.statPop.textContent = model.formatNumber(snap.atRiskPopulation);
    el.statPopSub.textContent = '占全域 ' +
      (snap.atRiskPopulation === 0 ? '0.0' : (snap.atRiskPopulation / TOTAL_POPULATION * 100).toFixed(1)) +
      '%';
    el.statShelters.textContent = String(snap.openShelterCount);
    el.statCap.textContent = '容量 ' + model.formatNumber(snap.openCapacity);
    el.statRemain.textContent = model.formatNumber(snap.remainingCapacity);
    el.statRoutes.textContent = '启用路线 ' + snap.activeRouteCount + ' 条' +
      (snap.remainingCapacity < 0 ? ' · 容量缺口' : '');

    updateGauge(snap);
    updateDetail(snap);
    updatePlayButton();
    showOutline(state.selectedId);
    if (opts.announce !== false) announce(snap);
  }

  /* ---------- 选择与焦点 ---------- */

  function showOutline(id) {
    if (!id) {
      el.outline.setAttribute('d', '');
      return;
    }
    var district = districtById(id);
    el.outline.setAttribute('d', district ? district.path : '');
  }

  function toggleSelect(id) {
    state.selectedId = state.selectedId === id ? null : id;
    update({ announce: false });
    if (state.selectedId) {
      var row = model.stateAt(data, state.hour).rows.filter(function (item) {
        return item.id === state.selectedId;
      })[0];
      if (row && liveRegion) {
        liveRegion.textContent = '已选择' + row.name + '，状态' + stateName(row.state) + '，' +
          row.margin_text + '，常住人口 ' + model.formatNumber(row.population) + ' 人。';
      }
    } else if (liveRegion) {
      liveRegion.textContent = '已取消选择。';
    }
  }

  /* ---------- 播放 ---------- */

  function stopTimer() {
    if (state.timer !== null) {
      clearInterval(state.timer);
      state.timer = null;
    }
  }

  function setPlaying(next) {
    if (state.playing === next) return;
    if (next) {
      if (state.hour >= MAX_HOUR) state.hour = 0;
      state.playing = true;
      state.timer = setInterval(tick, PLAY_INTERVAL_MS);
      update({ announce: false });
    } else {
      stopTimer();
      state.playing = false;
      update({ announce: true });
    }
  }

  function tick() {
    if (!state.playing) return;
    if (state.hour >= MAX_HOUR) {
      setPlaying(false);
      return;
    }
    state.hour += 1;
    update({ announce: false });
    if (state.hour >= MAX_HOUR) setPlaying(false);
  }

  function pauseIfPlaying() {
    if (state.playing) {
      stopTimer();
      state.playing = false;
    }
  }

  function setHour(value) {
    pauseIfPlaying();
    state.hour = Math.min(MAX_HOUR, Math.max(0, Math.round(Number(value))));
    update({ announce: true });
  }

  /* ---------- 导出 ---------- */

  function buildExportSvg(snap) {
    var clone = el.map.cloneNode(true);

    Array.prototype.forEach.call(clone.querySelectorAll('[tabindex]'), function (node) {
      node.removeAttribute('tabindex');
    });
    Array.prototype.forEach.call(clone.querySelectorAll('.is-selected'), function (node) {
      node.classList.remove('is-selected');
    });
    Array.prototype.forEach.call(clone.querySelectorAll('.district'), function (node) {
      node.removeAttribute('role');
      node.removeAttribute('aria-pressed');
      node.removeAttribute('tabindex');
    });
    var outline = clone.querySelector('#selection-outline');
    if (outline) outline.remove();
    clone.removeAttribute('aria-labelledby');
    clone.setAttribute('role', 'img');
    clone.setAttribute(
      'aria-label',
      '屿安湾潮汐风险图，' + snap.label + '，潮位 ' + snap.water_level_m.toFixed(2) + ' 米'
    );
    clone.setAttribute('viewBox', '0 0 1000 696');
    clone.setAttribute('width', '1000');
    clone.setAttribute('height', '696');

    var style = svg('style');
    style.textContent = (el.mapStyle ? el.mapStyle.textContent : '') +
      '\n.export-caption-title { font-family: "Noto Serif SC", "Source Han Serif SC", "Songti SC", "SimSun", Georgia, serif; font-size: 20px; font-weight: 700; fill: #17313a; }\n' +
      '.export-caption-text { font-family: "Noto Sans SC", "Source Han Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif; font-size: 12px; fill: #41545a; }\n' +
      '.export-caption-note { font-family: "Noto Sans SC", "Source Han Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif; font-size: 10px; fill: #7a6a4e; letter-spacing: 0.08em; }';
    var defs = clone.querySelector('defs');
    if (defs) {
      clone.insertBefore(style, defs);
    } else {
      clone.insertBefore(style, clone.firstChild);
    }

    var caption = svg('g', { 'class': 'export-caption' });
    caption.appendChild(svg('rect', {
      x: 0,
      y: 640,
      width: 1000,
      height: 56,
      fill: '#f2ede1'
    }));
    caption.appendChild(svg('line', {
      x1: 24,
      y1: 640,
      x2: 976,
      y2: 640,
      stroke: '#d8cfb8',
      'stroke-width': 1
    }));
    var title = svg('text', {
      'class': 'export-caption-title',
      x: 24,
      y: 664
    });
    title.textContent = '屿安湾 · 潮汐风险图';
    var sentence = svg('text', {
      'class': 'export-caption-text',
      x: 24,
      y: 684
    });
    sentence.textContent = snap.label + ' · 潮位 ' + snap.water_level_m.toFixed(2) +
      ' m · 淹没 ' + snap.floodedCount + ' 个片区 · 受影响人口 ' +
      model.formatNumber(snap.atRiskPopulation) + ' 人 · 开放避难点 ' +
      snap.openShelterCount + ' 个';
    var note = svg('text', {
      'class': 'export-caption-note',
      x: 976,
      y: 684,
      'text-anchor': 'end'
    });
    note.textContent = '合成示例数据 · 非真实预警';
    caption.appendChild(title);
    caption.appendChild(sentence);
    caption.appendChild(note);
    clone.appendChild(caption);

    var xml = new XMLSerializer().serializeToString(clone);
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + xml + '\n';
  }

  function exportCurrentSvg() {
    var snap = model.stateAt(data, state.hour);
    var xml = buildExportSvg(snap);
    var blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = 'yuan-bay-tide-' + String(snap.hour).padStart(2, '0') + 'h.svg';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    if (liveRegion) {
      liveRegion.textContent = '已导出 ' + snap.label + ' 的 SVG 快照。';
    }
  }

  /* ---------- 事件绑定 ---------- */

  function bindEvents() {
    el.play.addEventListener('click', function () {
      setPlaying(!state.playing);
    });
    el.prev.addEventListener('click', function () {
      setHour(state.hour - 1);
    });
    el.next.addEventListener('click', function () {
      setHour(state.hour + 1);
    });
    el.peak.addEventListener('click', function () {
      setHour(model.findPeak(data));
    });
    el.export.addEventListener('click', function () {
      exportCurrentSvg();
    });
    el.slider.addEventListener('input', function () {
      setHour(el.slider.value);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && state.selectedId) {
        state.selectedId = null;
        update({ announce: false });
        if (liveRegion) liveRegion.textContent = '已取消选择。';
      }
    });
  }

  function init() {
    buildMap();
    buildGauge();
    bindEvents();

    var peakIndex = model.findPeak(data);
    var peakSnap = model.stateAt(data, peakIndex);
    el.peakSummary.textContent = '预报峰值 ' + peakSnap.label + ' · 潮位 ' +
      peakSnap.water_level_m.toFixed(2) + ' m · 最多 ' +
      peakSnap.floodedCount + ' 个片区受淹';

    update({ announce: true });
  }

  init();
})();
