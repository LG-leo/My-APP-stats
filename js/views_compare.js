/* ==========================================================================
   Product × Time Score Comparison -> 2D Spot Scatter Plot (Y: 分数, X: 时间)
   15 distinct product colors · Interactive legend highlight · Hover tooltip
   Supports Markdown matrix editing, inline grid editing, Trend lines & Bar mode
   ========================================================================== */

(function (global) {
  'use strict';

  var PRODUCT_COLORS_LIGHT = [
    '#2563EB', // 1. Royal Blue
    '#E11D48', // 2. Rose Red
    '#0D9488', // 3. Teal
    '#D97706', // 4. Amber
    '#7C3AED', // 5. Violet
    '#16A34A', // 6. Emerald
    '#EC4899', // 7. Pink
    '#0284C7', // 8. Sky Blue
    '#EA580C', // 9. Orange
    '#4F46E5', // 10. Indigo
    '#65A30D', // 11. Lime
    '#C026D3', // 12. Fuchsia
    '#0891B2', // 13. Cyan
    '#92400E', // 14. Bronze
    '#475569'  // 15. Slate
  ];

  var PRODUCT_COLORS_DARK = [
    '#60A5FA', // 1. Blue
    '#FB7185', // 2. Rose
    '#2DD4BF', // 3. Teal
    '#FBBF24', // 4. Amber
    '#A78BFA', // 5. Violet
    '#4ADE80', // 6. Emerald
    '#F472B6', // 7. Pink
    '#38BDF8', // 8. Sky
    '#FB923C', // 9. Orange
    '#818CF8', // 10. Indigo
    '#A3E635', // 11. Lime
    '#E879F9', // 12. Fuchsia
    '#22D3EE', // 13. Cyan
    '#F59E0B', // 14. Gold-Bronze
    '#CBD5E1'  // 15. Light Slate
  ];

  var cmpState = {
    activeId: null,
    inputMode: 'markdown', // 'markdown' | 'grid'
    showLines: false,
    focusedProdIdx: null, // click legend to isolate 1 product
    scoreUnit: ''
  };

  function getProductColor(idx, isDark) {
    var palette = isDark ? PRODUCT_COLORS_DARK : PRODUCT_COLORS_LIGHT;
    return palette[idx % palette.length];
  }

  function nextProductName(products) {
    var letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    for (var i = 0; i < letters.length; i++) {
      if (products.indexOf(letters[i]) === -1) return letters[i];
    }
    return 'P' + (products.length + 1);
  }

  function nextTimeName(metrics) {
    var idx = metrics.length + 1;
    var last = metrics.length ? String(metrics[metrics.length - 1].name || '') : '';
    var mMatch = last.match(/^(\d+)月$/);
    if (mMatch) return (Number(mMatch[1]) + 1) + '月';
    var qMatch = last.match(/^Q(\d+)$/i);
    if (qMatch) return 'Q' + (Number(qMatch[1]) + 1);
    return 'T' + idx;
  }

  function niceAxisMax(maxVal) {
    if (!Number.isFinite(maxVal) || maxVal <= 0) return 100;
    if (maxVal <= 1) return Number((Math.ceil(maxVal * 10) / 10).toFixed(2));
    var exp = Math.pow(10, Math.floor(Math.log10(maxVal)));
    var norm = maxVal / exp;
    var nice = norm <= 1.2 ? 1.2 : (norm <= 1.5 ? 1.5 : (norm <= 2 ? 2 : (norm <= 2.5 ? 2.5 : (norm <= 5 ? 5 : (norm <= 7.5 ? 7.5 : 10)))));
    return nice * exp;
  }

  function formatTick(val) {
    if (Math.abs(val) >= 1000) return Math.round(val).toLocaleString('zh-CN');
    if (Number.isInteger(val)) return String(val);
    return String(Number(val.toFixed(2)));
  }

  function computeGlobalBounds(matrix) {
    var min = Infinity;
    var max = -Infinity;
    var count = 0;
    var unitCounts = {};
    (matrix.metrics || []).forEach(function (m) {
      if (m.unit) unitCounts[m.unit] = (unitCounts[m.unit] || 0) + 1;
      (m.values || []).forEach(function (cell) {
        if (cell.value !== null && Number.isFinite(cell.value)) {
          if (cell.value < min) min = cell.value;
          if (cell.value > max) max = cell.value;
          count++;
        }
      });
    });
    if (!count) return { min: 0, max: 100, count: 0, detectedUnit: '' };
    var topUnit = '';
    var topCnt = 0;
    Object.keys(unitCounts).forEach(function (u) {
      if (unitCounts[u] > topCnt) { topUnit = u; topCnt = unitCounts[u]; }
    });
    return { min: min, max: max, count: count, detectedUnit: topUnit };
  }

  /**
   * Primary 2D Spot Scatter Plot: Y-axis = 分数 (Score), X-axis = 时间 (Time)
   * Up to 15+ distinct product colors with subtle jitter when values tie.
   */
  function renderScatterSpotSvg(matrix, unit, UI) {
    var isDark = document.documentElement.classList.contains('dark');
    var bounds = computeGlobalBounds(matrix);
    var yMax = niceAxisMax(bounds.max);
    var yMin = bounds.min < 0 ? Math.floor(bounds.min / (yMax / 4)) * (yMax / 4) : 0;
    var ySpan = (yMax - yMin) || 100;

    var W = 760;
    var H = 396;
    var padL = 56;
    var padR = 28;
    var padT = 36;
    var padB = 56;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;

    var xCount = matrix.metrics.length;
    var xPos = function (tIdx) {
      if (xCount === 1) return padL + plotW / 2;
      return padL + (plotW * tIdx) / (xCount - 1);
    };
    var yPos = function (val) {
      return padT + plotH - ((val - yMin) / ySpan) * plotH;
    };

    // Horizontal Y-axis gridlines & score labels (top = high score)
    var yTicksCount = 5;
    var gridSvg = '';
    for (var yi = 0; yi <= yTicksCount; yi++) {
      var val = yMin + (ySpan * yi) / yTicksCount;
      var py = yPos(val);
      gridSvg += '<line x1="' + padL + '" y1="' + py.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + py.toFixed(1) + '" class="scat-grid' + (yi === 0 ? ' is-base' : '') + '" />';
      gridSvg += '<text x="' + (padL - 10) + '" y="' + (py + 4).toFixed(1) + '" text-anchor="end" class="scat-tick">' + formatTick(val) + '</text>';
    }

    // Vertical X-axis time guide lines & time labels (bottom)
    var xSvg = '';
    for (var xi = 0; xi < xCount; xi++) {
      var px = xPos(xi);
      var lbl = String(matrix.metrics[xi].name || '');
      if (lbl.length > 10) lbl = lbl.slice(0, 9) + '…';
      xSvg += '<line x1="' + px.toFixed(1) + '" y1="' + padT + '" x2="' + px.toFixed(1) + '" y2="' + (H - padB) + '" class="scat-vguide" />';
      xSvg += '<text x="' + px.toFixed(1) + '" y="' + (H - padB + 22) + '" text-anchor="middle" class="scat-tick scat-tick--x">' + UI.esc(lbl) + '</text>';
    }

    // Axis titles
    var yTitle = '分数' + (unit ? ' (' + unit + ')' : '');
    var axisTitlesSvg =
      '<text x="' + padL + '" y="' + (padT - 14) + '" text-anchor="start" class="scat-axis-title">↑ ' + UI.esc(yTitle) + '</text>' +
      '<text x="' + (W - padR) + '" y="' + (H - 12) + '" text-anchor="end" class="scat-axis-title">时间 / 对比项 →</text>';

    // Optional trend lines per product
    var linesSvg = '';
    if (cmpState.showLines && xCount > 1) {
      matrix.products.forEach(function (prod, pIdx) {
        var pts = [];
        for (var ti = 0; ti < xCount; ti++) {
          var cell = matrix.metrics[ti].values[pIdx];
          if (cell && cell.value !== null) {
            pts.push(xPos(ti).toFixed(1) + ',' + yPos(cell.value).toFixed(1));
          }
        }
        if (pts.length > 1) {
          var faded = cmpState.focusedProdIdx !== null && cmpState.focusedProdIdx !== pIdx;
          linesSvg += '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + getProductColor(pIdx, isDark) + '" stroke-width="' + (faded ? 1.2 : 2.2) + '" stroke-linecap="round" stroke-linejoin="round" opacity="' + (faded ? 0.14 : 0.72) + '" />';
        }
      });
    }

    // Detect close/tied values at same X so overlapping spots fan slightly horizontally
    var dotCoords = [];
    for (var tIdx = 0; tIdx < xCount; tIdx++) {
      var bucket = [];
      for (var pIdx = 0; pIdx < matrix.products.length; pIdx++) {
        var c = matrix.metrics[tIdx].values[pIdx];
        if (c && c.value !== null) {
          bucket.push({ pIdx: pIdx, tIdx: tIdx, val: c.value, raw: c.raw, prod: matrix.products[pIdx], time: matrix.metrics[tIdx].name });
        }
      }
      bucket.sort(function (a, b) { return a.val - b.val; });
      // Assign slight horizontal offsets for items within 3% of Y span
      var groups = [];
      bucket.forEach(function (item) {
        var placed = false;
        for (var gi = 0; gi < groups.length; gi++) {
          var gLast = groups[gi][groups[gi].length - 1];
          if (Math.abs(yPos(item.val) - yPos(gLast.val)) < 9) {
            groups[gi].push(item);
            placed = true;
            break;
          }
        }
        if (!placed) groups.push([item]);
      });
      groups.forEach(function (grp) {
        var span = Math.min(32, (grp.length - 1) * 7);
        grp.forEach(function (item, idx) {
          var dx = grp.length > 1 ? (-span / 2 + (span * idx) / (grp.length - 1)) : 0;
          dotCoords.push({
            cx: xPos(item.tIdx) + dx,
            cy: yPos(item.val),
            pIdx: item.pIdx,
            tIdx: item.tIdx,
            val: item.val,
            prod: item.prod,
            time: item.time
          });
        });
      });
    }

    // Plot spots (draw non-focused first so focused product sits cleanly on top)
    var sortedDots = dotCoords.slice().sort(function (a, b) {
      var af = cmpState.focusedProdIdx === a.pIdx ? 1 : 0;
      var bf = cmpState.focusedProdIdx === b.pIdx ? 1 : 0;
      return af - bf;
    });

    var dotsSvg = sortedDots.map(function (d) {
      var color = getProductColor(d.pIdx, isDark);
      var isFocused = cmpState.focusedProdIdx === d.pIdx;
      var isFaded = cmpState.focusedProdIdx !== null && !isFocused;
      var r = isFocused ? 8.5 : (matrix.products.length > 10 ? 6 : 7);
      var valText = UI.formatNumber(d.val) + (unit ? ' ' + unit : '');
      return '<circle class="scat-dot' + (isFaded ? ' is-faded' : '') + (isFocused ? ' is-focused' : '') + '"' +
        ' cx="' + d.cx.toFixed(1) + '" cy="' + d.cy.toFixed(1) + '" r="' + r + '"' +
        ' fill="' + color + '"' +
        ' data-tip-prod="' + UI.esc(d.prod) + '"' +
        ' data-tip-time="' + UI.esc(d.time) + '"' +
        ' data-tip-val="' + UI.esc(valText) + '"' +
        ' data-tip-color="' + color + '"' +
        ' data-dot-pidx="' + d.pIdx + '">' +
        '<title>' + UI.esc(d.prod + ' · ' + d.time + '：' + valText) + '</title>' +
      '</circle>';
    }).join('');

    return (
      '<div class="scat-wrap">' +
        '<svg class="scat-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="分数随时间变化的产品 Spot 散点图">' +
          gridSvg +
          xSvg +
          axisTitlesSvg +
          linesSvg +
          dotsSvg +
        '</svg>' +
        '<div class="scat-tooltip" id="scat-tooltip" hidden></div>' +
      '</div>'
    );
  }

  /**
   * Grouped Vertical Bar Chart: Y-axis = 分数 (Score), X-axis = 时间 (Time)
   */
  function renderGroupedBarSvg(matrix, unit, UI) {
    var isDark = document.documentElement.classList.contains('dark');
    var bounds = computeGlobalBounds(matrix);
    var yMax = niceAxisMax(bounds.max);
    var ySpan = yMax || 100;

    var W = 760;
    var H = 396;
    var padL = 56;
    var padR = 24;
    var padT = 36;
    var padB = 56;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;
    var xCount = matrix.metrics.length;
    var pCount = matrix.products.length;

    var gridSvg = '';
    for (var yi = 0; yi <= 5; yi++) {
      var val = (ySpan * yi) / 5;
      var py = padT + plotH - (plotH * yi) / 5;
      gridSvg += '<line x1="' + padL + '" y1="' + py.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + py.toFixed(1) + '" class="scat-grid' + (yi === 0 ? ' is-base' : '') + '" />';
      gridSvg += '<text x="' + (padL - 10) + '" y="' + (py + 4).toFixed(1) + '" text-anchor="end" class="scat-tick">' + formatTick(val) + '</text>';
    }

    var groupW = plotW / xCount;
    var innerW = groupW * 0.78;
    var barW = Math.max(3, Math.min(26, (innerW / pCount) - 1.5));
    var usedW = barW * pCount + Math.max(0, pCount - 1) * 1.5;

    var barsSvg = '';
    var labelsSvg = '';
    for (var ti = 0; ti < xCount; ti++) {
      var gx = padL + ti * groupW + (groupW - usedW) / 2;
      var lbl = String(matrix.metrics[ti].name || '');
      if (lbl.length > 10) lbl = lbl.slice(0, 9) + '…';
      labelsSvg += '<text x="' + (padL + (ti + 0.5) * groupW).toFixed(1) + '" y="' + (H - padB + 22) + '" text-anchor="middle" class="scat-tick scat-tick--x">' + UI.esc(lbl) + '</text>';

      for (var pi = 0; pi < pCount; pi++) {
        var cell = matrix.metrics[ti].values[pi];
        if (!cell || cell.value === null) continue;
        var h = Math.max(1, (Math.max(0, cell.value) / ySpan) * plotH);
        var bx = gx + pi * (barW + 1.5);
        var by = padT + plotH - h;
        var color = getProductColor(pi, isDark);
        var faded = cmpState.focusedProdIdx !== null && cmpState.focusedProdIdx !== pi;
        var valText = UI.formatNumber(cell.value) + (unit ? ' ' + unit : '');
        barsSvg += '<rect class="scat-bar' + (faded ? ' is-faded' : '') + '"' +
          ' x="' + bx.toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + h.toFixed(1) + '"' +
          ' rx="' + Math.min(4, barW / 2).toFixed(1) + '" fill="' + color + '"' +
          ' data-tip-prod="' + UI.esc(matrix.products[pi]) + '"' +
          ' data-tip-time="' + UI.esc(matrix.metrics[ti].name) + '"' +
          ' data-tip-val="' + UI.esc(valText) + '"' +
          ' data-tip-color="' + color + '"' +
          ' data-dot-pidx="' + pi + '">' +
          '<title>' + UI.esc(matrix.products[pi] + ' · ' + matrix.metrics[ti].name + '：' + valText) + '</title>' +
        '</rect>';
      }
    }

    var yTitle = '分数' + (unit ? ' (' + unit + ')' : '');
    var axisTitlesSvg =
      '<text x="' + padL + '" y="' + (padT - 14) + '" text-anchor="start" class="scat-axis-title">↑ ' + UI.esc(yTitle) + '</text>' +
      '<text x="' + (W - padR) + '" y="' + (H - 12) + '" text-anchor="end" class="scat-axis-title">时间 / 对比项 →</text>';

    return (
      '<div class="scat-wrap">' +
        '<svg class="scat-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="分数随时间变化的产品分组柱状图">' +
          gridSvg +
          labelsSvg +
          axisTitlesSvg +
          barsSvg +
        '</svg>' +
        '<div class="scat-tooltip" id="scat-tooltip" hidden></div>' +
      '</div>'
    );
  }

  function renderChartPanelBody(matrix, activeCmp, chartType, UI) {
    if (!matrix || !matrix.products.length || !matrix.metrics.length) {
      return UI.emptyState({
        title: '等待有效的 Markdown 对比表格',
        desc: '第一行填写产品名（支持 15 种独立颜色），下方每行填写时间点与对应分数。'
      });
    }

    var isDark = document.documentElement.classList.contains('dark');
    var bounds = computeGlobalBounds(matrix);
    var unit = cmpState.scoreUnit !== '' ? cmpState.scoreUnit : (bounds.detectedUnit || (activeCmp.metricMeta && activeCmp.metricMeta._unit) || '');

    var legendHtml = matrix.products.map(function (p, i) {
      var color = getProductColor(i, isDark);
      var active = cmpState.focusedProdIdx === i;
      var faded = cmpState.focusedProdIdx !== null && !active;
      return '<button type="button" class="spot-legend__btn' + (active ? ' is-active' : '') + (faded ? ' is-faded' : '') + '" data-legend-idx="' + i + '" title="点击高亮或取消高亮产品 ' + UI.esc(p) + '">' +
        '<span class="spot-legend__dot" style="background:' + color + ';"></span>' +
        '<span>' + UI.esc(p) + '</span>' +
      '</button>';
    }).join('');

    var chartSvg = chartType === 'bar'
      ? renderGroupedBarSvg(matrix, unit, UI)
      : renderScatterSpotSvg(matrix, unit, UI);

    return (
      '<div class="spot-legend" aria-label="产品颜色图例（共 ' + matrix.products.length + ' 个产品）">' +
        legendHtml +
        (cmpState.focusedProdIdx !== null
          ? '<button type="button" class="btn btn--sm btn--ghost" id="legend-clear-btn" style="height:24px;padding:0 8px;font-size:11.5px;">显示全部</button>'
          : '') +
      '</div>' +
      chartSvg +
      '<div class="row-between" style="padding-top:10px;border-top:1px solid var(--divider);font-size:11.5px;color:var(--text-tertiary);">' +
        '<span class="tabular">' + matrix.products.length + ' 个产品 · ' + matrix.metrics.length + ' 个时间点 · 分数范围 ' + UI.formatNumber(bounds.min) + ' – ' + UI.formatNumber(bounds.max) + (unit ? ' ' + UI.esc(unit) : '') + '</span>' +
        '<span>点击图例可单独高亮某个产品</span>' +
      '</div>'
    );
  }

  function renderMatrixGridHtml(matrix, UI) {
    if (!matrix || !matrix.products.length) {
      return '<div class="panel__body"><p class="cell-meta">无法解析当前表格，请切换回 Markdown 源码修正格式。</p></div>';
    }
    var isDark = document.documentElement.classList.contains('dark');

    var headCells = matrix.products.map(function (p, colIdx) {
      return '<th class="matrix-th">' +
        '<div class="matrix-head-cell">' +
          '<span class="spot-legend__dot" style="background:' + getProductColor(colIdx, isDark) + ';"></span>' +
          '<input class="matrix-cell-input matrix-cell-input--head" type="text" data-mx-prod="' + colIdx + '" value="' + UI.esc(p) + '" aria-label="产品列 ' + (colIdx + 1) + '" />' +
          (matrix.products.length > 1
            ? '<button type="button" class="matrix-del-btn" data-mx-del-col="' + colIdx + '" aria-label="删除产品 ' + UI.esc(p) + '" title="删除产品">×</button>'
            : '') +
        '</div>' +
      '</th>';
    }).join('');

    var bodyRows = matrix.metrics.map(function (m, rowIdx) {
      var dataCells = matrix.products.map(function (_, colIdx) {
        var cell = m.values[colIdx] || { raw: '', value: null };
        return '<td>' +
          '<input class="matrix-cell-input tabular" type="text" data-mx-row="' + rowIdx + '" data-mx-col="' + colIdx + '" value="' + UI.esc(cell.raw) + '" placeholder="—" aria-label="' + UI.esc(m.name + ' - ' + matrix.products[colIdx]) + '" />' +
        '</td>';
      }).join('');

      return '<tr>' +
        '<td class="matrix-metric-cell">' +
          '<div class="matrix-head-cell">' +
            '<input class="matrix-cell-input matrix-cell-input--head" type="text" data-mx-metric="' + rowIdx + '" value="' + UI.esc(m.name) + '" aria-label="时间点 ' + (rowIdx + 1) + '" />' +
            (matrix.metrics.length > 1
              ? '<button type="button" class="matrix-del-btn" data-mx-del-row="' + rowIdx + '" aria-label="删除时间点 ' + UI.esc(m.name) + '" title="删除时间点">×</button>'
              : '') +
          '</div>' +
        '</td>' +
        dataCells +
      '</tr>';
    }).join('');

    return (
      '<div class="table-scroll">' +
        '<table class="data-table data-table--grid matrix-table">' +
          '<thead><tr>' +
            '<th class="matrix-th matrix-th--corner">' +
              '<input class="matrix-cell-input matrix-cell-input--head" type="text" id="mx-corner-input" value="' + UI.esc(matrix.cornerLabel || '时间') + '" aria-label="左上角标识" />' +
            '</th>' +
            headCells +
          '</tr></thead>' +
          '<tbody>' + bodyRows + '</tbody>' +
        '</table>' +
      '</div>' +
      '<div class="table-foot">' +
        '<div class="row-wrap" style="gap:8px;">' +
          '<button type="button" class="btn btn--sm" id="mx-add-row">' + UI.icon('plus', 13) + '<span>添加时间点</span></button>' +
          '<button type="button" class="btn btn--sm" id="mx-add-col">' + UI.icon('plus', 13) + '<span>添加产品列</span></button>' +
        '</div>' +
        '<span class="cell-meta">列 = 产品（15 色）· 行 = 时间</span>' +
      '</div>'
    );
  }

  function build15ProductSample() {
    var prods = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O'];
    var times = ['1月', '2月', '3月', '4月', '5月', '6月'];
    var bases = [90, 82, 74, 68, 86, 59, 77, 63, 94, 52, 71, 88, 45, 79, 66];
    var rows = times.map(function (t, ti) {
      var vals = prods.map(function (_, pi) {
        var drift = Math.round(Math.sin(ti * 0.95 + pi * 0.7) * 9 + (ti - 2) * (pi % 3 === 0 ? 1.8 : -0.8));
        var v = Math.max(18, Math.min(99, bases[pi] + drift));
        return String(v);
      });
      return [t].concat(vals);
    });
    var Engine = global.DeskDataEngine;
    return Engine.serializeComparisonMatrix({
      cornerLabel: '时间',
      products: prods,
      metrics: rows.map(function (r) {
        return {
          name: r[0],
          values: r.slice(1).map(function (v) { return { raw: v, value: Number(v) }; })
        };
      })
    });
  }

  function renderCompare(container) {
    var Store = global.DeskStore;
    var UI = global.DeskUI;
    var Engine = global.DeskDataEngine;
    var list = Store.getComparisons();

    if (!list.length) {
      container.innerHTML =
        '<div class="page-head">' +
          '<div class="page-head__titles">' +
            '<h1 class="page-title">对比图表</h1>' +
            '<p class="page-subtitle">纵轴显示分数，横轴显示时间，15 种独立颜色区分不同产品。</p>' +
          '</div>' +
        '</div>' +
        '<section class="panel">' + UI.emptyState({
          title: '还没有对比矩阵',
          desc: '创建一个新的产品对比表，直接粘贴 Markdown 即可生成分数 × 时间 Spot 散点图。',
          actionHtml: '<button type="button" class="btn btn--primary" id="cmp-create-first">新建对比表</button>'
        }) + '</section>';
      var firstBtn = container.querySelector('#cmp-create-first');
      if (firstBtn) {
        firstBtn.addEventListener('click', function () {
          var created = Store.addComparison({});
          cmpState.activeId = created.id;
          renderCompare(container);
        });
      }
      return;
    }

    var activeCmp = list.find(function (c) { return c.id === cmpState.activeId; }) || list[0];
    if (cmpState.activeId !== activeCmp.id) {
      cmpState.focusedProdIdx = null;
      cmpState.scoreUnit = (activeCmp.metricMeta && activeCmp.metricMeta._unit) || '';
    }
    cmpState.activeId = activeCmp.id;
    var chartType = activeCmp.chartType === 'bar' ? 'bar' : 'spot';
    var matrix = Engine.parseComparisonMatrix(activeCmp.markdown);
    if (cmpState.focusedProdIdx !== null && (!matrix || cmpState.focusedProdIdx >= matrix.products.length)) {
      cmpState.focusedProdIdx = null;
    }

    var maxCmps = Store.MAX_COMPARISONS || 10;
    var atLimit = list.length >= maxCmps;

    function nextCompareTitle() {
      var used = {};
      list.forEach(function (c) { used[c.title] = true; });
      for (var i = 1; i <= maxCmps; i++) {
        var candidate = '对比表 ' + i;
        if (!used[candidate]) return candidate;
      }
      return '对比表 ' + (list.length + 1);
    }

    var tabsHtml = list.map(function (c) {
      var isActive = c.id === activeCmp.id;
      return '<div class="cmp-tab-item' + (isActive ? ' is-active' : '') + '">' +
        '<button type="button" class="cmp-tab" data-cmp-pick="' + UI.esc(c.id) + '" title="' + UI.esc(c.title || '未命名对比') + '">' +
          '<span class="cmp-tab__label">' + UI.esc(c.title || '未命名对比') + '</span>' +
        '</button>' +
        '<button type="button" class="cmp-tab__del" data-cmp-del-tab="' + UI.esc(c.id) + '" aria-label="删除对比表 ' + UI.esc(c.title || '未命名对比') + '" title="删除此表格">' +
          UI.icon('close', 11) +
        '</button>' +
      '</div>';
    }).join('');

    container.innerHTML =
      '<div class="page-head">' +
        '<div class="page-head__titles">' +
          '<h1 class="page-title">对比图表</h1>' +
          '<p class="page-subtitle">纵轴为分数，横轴为时间，支持 15 种独立颜色代表不同产品；最多可创建 ' + maxCmps + ' 个对比表格。</p>' +
        '</div>' +
        '<div class="row-wrap">' +
          '<button type="button" class="btn" id="cmp-load-15">15 产品示例</button>' +
          '<button type="button" class="btn" id="cmp-copy-md">' + UI.icon('copy', 14) + '<span>复制 Markdown</span></button>' +
          '<button type="button" class="btn" id="cmp-export-md">' + UI.icon('download', 14) + '<span>导出 .md</span></button>' +
          '<button type="button" class="btn btn--primary" id="cmp-new-btn"' + (atLimit ? ' disabled title="已达上限 10 个，请先删除一个"' : '') + '>' + UI.icon('plus', 14) + '<span>新建对比</span></button>' +
        '</div>' +
      '</div>' +

      '<div class="cmp-tabs-bar">' +
        '<div class="cmp-tabs-scroll" role="tablist" aria-label="对比表格切换（' + list.length + ' / ' + maxCmps + '）">' +
          tabsHtml +
          (!atLimit
            ? '<button type="button" class="cmp-tab-add" id="cmp-quick-add-tab" aria-label="新建对比表格" title="新建对比表格（' + list.length + '/' + maxCmps + '）">' + UI.icon('plus', 13) + '</button>'
            : '') +
          '<span class="cmp-limit-count tabular" title="当前表格数量 / 上限">' + list.length + ' / ' + maxCmps + '</span>' +
        '</div>' +
        '<div class="row-wrap" style="gap:8px;flex-shrink:0;">' +
          (chartType === 'spot'
            ? '<label class="switch" style="font-size:12.5px;color:var(--text-secondary);"><input type="checkbox" id="cmp-toggle-lines"' + (cmpState.showLines ? ' checked' : '') + ' /><span>连线</span></label>'
            : '') +
          '<div class="segmented" role="group" aria-label="图表样式">' +
            '<button type="button" class="segmented__btn' + (chartType === 'spot' ? ' is-active' : '') + '" data-cmp-chart="spot">Spot 散点图</button>' +
            '<button type="button" class="segmented__btn' + (chartType === 'bar' ? ' is-active' : '') + '" data-cmp-chart="bar">Bar 柱状图</button>' +
          '</div>' +
          '<button type="button" class="icon-btn" id="cmp-del-btn" aria-label="删除当前对比表" title="删除当前对比表">' + UI.icon('trash', 14) + '</button>' +
        '</div>' +
      '</div>' +

      '<div class="cmp-workspace cmp-workspace--scatter">' +
        '<section class="panel cmp-chart-panel" aria-label="分数时间 Spot 图表">' +
          '<div class="panel__head" style="padding:12px 16px;">' +
            '<div>' +
              '<h2 class="panel__title">' + UI.esc(activeCmp.title || '产品分数 × 时间') + '</h2>' +
              '<p class="panel__desc">' + (chartType === 'bar' ? '分组柱状对比（上：分数 · 下：时间）' : 'Spot 散点分布（上：分数 · 下：时间 · 15 色区分产品）') + '</p>' +
            '</div>' +
            '<div class="row" style="gap:6px;">' +
              '<label class="cell-meta" for="cmp-unit-input">分数单位</label>' +
              '<input id="cmp-unit-input" class="input input--sm spot-unit-input" type="text" value="' + UI.esc(cmpState.scoreUnit) + '" placeholder="分" />' +
            '</div>' +
          '</div>' +
          '<div class="panel__body" id="cmp-chart-host">' +
            renderChartPanelBody(matrix, activeCmp, chartType, UI) +
          '</div>' +
        '</section>' +

        '<section class="panel cmp-input-panel" aria-label="对比表格编辑区">' +
          '<div class="panel__head" style="padding:10px 14px;gap:10px;">' +
            '<input id="cmp-title-input" class="cmp-title-input" type="text" value="' + UI.esc(activeCmp.title) + '" placeholder="输入对比表名称…" aria-label="对比表标题" />' +
            '<div class="segmented" role="tablist" aria-label="编辑方式">' +
              '<button type="button" class="segmented__btn' + (cmpState.inputMode === 'markdown' ? ' is-active' : '') + '" data-cmp-input="markdown">Markdown</button>' +
              '<button type="button" class="segmented__btn' + (cmpState.inputMode === 'grid' ? ' is-active' : '') + '" data-cmp-input="grid">表格编辑</button>' +
            '</div>' +
          '</div>' +
          (cmpState.inputMode === 'markdown'
            ? '<div class="panel__body stack-sm">' +
                '<textarea id="cmp-md-area" class="textarea mono cmp-md-area" rows="9" aria-label="Markdown 对比表格输入" placeholder="| 时间 | A | B | C | D | E |&#10;| ---- | - | - | - | - | - |&#10;| 1月  | 72 | 88 | 64 | 95 | 81 |&#10;| 2月  | 45 | 62 | 58 | 49 | 77 |">' + UI.esc(activeCmp.markdown) + '</textarea>' +
                '<div class="row-between">' +
                  '<span class="cell-meta" id="cmp-parse-hint">' + (matrix ? ('已识别 ' + matrix.products.length + ' 个产品 · ' + matrix.metrics.length + ' 个时间点') : '请检查表格分隔线 | -- |') + '</span>' +
                  '<button type="button" class="btn btn--sm btn--ghost" id="cmp-fill-15-inline">生成 15 产品数据</button>' +
                '</div>' +
              '</div>'
            : '<div id="cmp-grid-host">' + renderMatrixGridHtml(matrix, UI) + '</div>') +
        '</section>' +
      '</div>';

    var chartHost = container.querySelector('#cmp-chart-host');
    var parseHint = container.querySelector('#cmp-parse-hint');

    function bindChartInteractions() {
      // Legend click to isolate / un-isolate product
      container.querySelectorAll('[data-legend-idx]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var idx = Number(btn.getAttribute('data-legend-idx'));
          cmpState.focusedProdIdx = (cmpState.focusedProdIdx === idx) ? null : idx;
          refreshChartOnly(activeCmp);
        });
      });
      var clearBtn = container.querySelector('#legend-clear-btn');
      if (clearBtn) {
        clearBtn.addEventListener('click', function () {
          cmpState.focusedProdIdx = null;
          refreshChartOnly(activeCmp);
        });
      }

      // Hover tooltip for SVG spots and bars
      var wrap = chartHost ? chartHost.querySelector('.scat-wrap') : null;
      var tip = chartHost ? chartHost.querySelector('#scat-tooltip') : null;
      if (wrap && tip) {
        wrap.querySelectorAll('[data-tip-prod]').forEach(function (el) {
          el.addEventListener('mouseenter', function () {
            var prod = el.getAttribute('data-tip-prod');
            var time = el.getAttribute('data-tip-time');
            var val = el.getAttribute('data-tip-val');
            var color = el.getAttribute('data-tip-color');
            tip.innerHTML =
              '<span class="spot-legend__dot" style="background:' + color + ';"></span>' +
              '<strong>' + UI.esc(prod) + '</strong>' +
              '<span class="meta-sep">·</span>' +
              '<span>' + UI.esc(time) + '</span>' +
              '<span class="meta-sep">·</span>' +
              '<span class="tabular" style="font-weight:700;">' + UI.esc(val) + '</span>';
            tip.hidden = false;
          });
          el.addEventListener('mousemove', function (e) {
            var rect = wrap.getBoundingClientRect();
            var x = e.clientX - rect.left + 12;
            var y = e.clientY - rect.top - 36;
            if (x > rect.width - 190) x = e.clientX - rect.left - 190;
            if (y < 4) y = e.clientY - rect.top + 14;
            tip.style.left = Math.max(4, x) + 'px';
            tip.style.top = y + 'px';
          });
          el.addEventListener('mouseleave', function () {
            tip.hidden = true;
          });
        });
      }
    }

    function refreshChartOnly(latestCmp) {
      var mx = Engine.parseComparisonMatrix(latestCmp.markdown);
      if (parseHint) {
        parseHint.textContent = mx
          ? ('已识别 ' + mx.products.length + ' 个产品 · ' + mx.metrics.length + ' 个时间点')
          : '未识别到有效矩阵（请包含 | -- | 分隔行）';
      }
      if (chartHost) {
        chartHost.innerHTML = renderChartPanelBody(mx, latestCmp, latestCmp.chartType === 'bar' ? 'bar' : 'spot', UI);
        bindChartInteractions();
      }
    }

    bindChartInteractions();

    /* Saved comparison tabs */
    container.querySelectorAll('[data-cmp-pick]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        cmpState.activeId = btn.getAttribute('data-cmp-pick');
        cmpState.focusedProdIdx = null;
        renderCompare(container);
      });
    });

    /* Title live edit */
    var titleEl = container.querySelector('#cmp-title-input');
    if (titleEl) {
      titleEl.addEventListener('change', function () {
        activeCmp = Store.updateComparison(activeCmp.id, { title: titleEl.value.trim() || '未命名对比' });
        var tabLabel = container.querySelector('[data-cmp-pick="' + activeCmp.id + '"] .cmp-tab__label');
        if (tabLabel) tabLabel.textContent = activeCmp.title;
        var cardTitle = container.querySelector('.cmp-chart-panel .panel__title');
        if (cardTitle) cardTitle.textContent = activeCmp.title;
      });
    }

    /* Custom score unit */
    var unitEl = container.querySelector('#cmp-unit-input');
    if (unitEl) {
      unitEl.addEventListener('input', function () {
        cmpState.scoreUnit = unitEl.value.trim().slice(0, 10);
        var nextMeta = Object.assign({}, activeCmp.metricMeta || {}, { _unit: cmpState.scoreUnit });
        activeCmp = Store.updateComparison(activeCmp.id, { metricMeta: nextMeta });
        refreshChartOnly(activeCmp);
      });
    }

    /* Trend line toggle */
    var lineToggle = container.querySelector('#cmp-toggle-lines');
    if (lineToggle) {
      lineToggle.addEventListener('change', function () {
        cmpState.showLines = lineToggle.checked;
        refreshChartOnly(activeCmp);
      });
    }

    /* Chart type toggle */
    container.querySelectorAll('[data-cmp-chart]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var ct = btn.getAttribute('data-cmp-chart');
        activeCmp = Store.updateComparison(activeCmp.id, { chartType: ct });
        renderCompare(container);
      });
    });

    /* Input mode toggle */
    container.querySelectorAll('[data-cmp-input]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        cmpState.inputMode = btn.getAttribute('data-cmp-input');
        renderCompare(container);
      });
    });

    /* Load 15-product demo */
    function load15ProductsDemo() {
      var md15 = build15ProductSample();
      cmpState.focusedProdIdx = null;
      cmpState.scoreUnit = '分';
      activeCmp = Store.updateComparison(activeCmp.id, {
        title: '15 个产品 × 6 个月分数对比',
        markdown: md15,
        metricMeta: Object.assign({}, activeCmp.metricMeta || {}, { _unit: '分' })
      });
      UI.toast('已载入 15 种颜色产品示例（点击图例可单独高亮）', 'success');
      renderCompare(container);
    }
    var load15Btn = container.querySelector('#cmp-load-15');
    if (load15Btn) load15Btn.addEventListener('click', load15ProductsDemo);
    var load15Inline = container.querySelector('#cmp-fill-15-inline');
    if (load15Inline) load15Inline.addEventListener('click', load15ProductsDemo);

    /* Markdown live textarea */
    var mdArea = container.querySelector('#cmp-md-area');
    if (mdArea) {
      mdArea.addEventListener('input', function () {
        activeCmp = Store.updateComparison(activeCmp.id, { markdown: mdArea.value });
        refreshChartOnly(activeCmp);
      });
    }

    /* Inline editable grid bindings */
    function commitMatrix(mx) {
      var md = Engine.serializeComparisonMatrix(mx);
      activeCmp = Store.updateComparison(activeCmp.id, { markdown: md });
      refreshChartOnly(activeCmp);
    }

    var gridHost = container.querySelector('#cmp-grid-host');
    if (gridHost && matrix) {
      var cornerEl = gridHost.querySelector('#mx-corner-input');
      if (cornerEl) {
        cornerEl.addEventListener('input', function () {
          matrix.cornerLabel = cornerEl.value;
          commitMatrix(matrix);
        });
      }
      gridHost.querySelectorAll('[data-mx-prod]').forEach(function (inp) {
        inp.addEventListener('input', function () {
          matrix.products[Number(inp.getAttribute('data-mx-prod'))] = inp.value.trim() || '产品';
          commitMatrix(matrix);
        });
      });
      gridHost.querySelectorAll('[data-mx-metric]').forEach(function (inp) {
        inp.addEventListener('input', function () {
          matrix.metrics[Number(inp.getAttribute('data-mx-metric'))].name = inp.value.trim() || '时间';
          commitMatrix(matrix);
        });
      });
      gridHost.querySelectorAll('[data-mx-row][data-mx-col]').forEach(function (inp) {
        inp.addEventListener('input', function () {
          var r = Number(inp.getAttribute('data-mx-row'));
          var c = Number(inp.getAttribute('data-mx-col'));
          matrix.metrics[r].values[c] = { raw: inp.value, value: Engine.toNumber(inp.value) };
          commitMatrix(matrix);
        });
      });
      gridHost.querySelectorAll('[data-mx-del-col]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var c = Number(btn.getAttribute('data-mx-del-col'));
          if (matrix.products.length <= 1) return;
          matrix.products.splice(c, 1);
          matrix.metrics.forEach(function (m) { m.values.splice(c, 1); });
          commitMatrix(matrix);
          renderCompare(container);
        });
      });
      gridHost.querySelectorAll('[data-mx-del-row]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var r = Number(btn.getAttribute('data-mx-del-row'));
          if (matrix.metrics.length <= 1) return;
          matrix.metrics.splice(r, 1);
          commitMatrix(matrix);
          renderCompare(container);
        });
      });
      var addColBtn = gridHost.querySelector('#mx-add-col');
      if (addColBtn) {
        addColBtn.addEventListener('click', function () {
          matrix.products.push(nextProductName(matrix.products));
          matrix.metrics.forEach(function (m) {
            m.values.push({ raw: '60', value: 60, unit: '' });
          });
          commitMatrix(matrix);
          renderCompare(container);
        });
      }
      var addRowBtn = gridHost.querySelector('#mx-add-row');
      if (addRowBtn) {
        addRowBtn.addEventListener('click', function () {
          matrix.metrics.push({
            name: nextTimeName(matrix.metrics),
            unit: '',
            values: matrix.products.map(function () { return { raw: '60', value: 60, unit: '' }; })
          });
          commitMatrix(matrix);
          renderCompare(container);
        });
      }
    }

    /* New / Delete / Copy / Export */
    function handleCreateComparison() {
      if (Store.getComparisons().length >= maxCmps) {
        UI.toast('最多支持创建 ' + maxCmps + ' 个对比表格，请先删除一个', 'error');
        return;
      }
      var created = Store.addComparison({ title: nextCompareTitle() });
      if (!created) {
        UI.toast('最多支持创建 ' + maxCmps + ' 个对比表格，请先删除一个', 'error');
        return;
      }
      cmpState.activeId = created.id;
      cmpState.focusedProdIdx = null;
      cmpState.scoreUnit = '分';
      UI.toast('已创建「' + created.title + '」（' + Store.getComparisons().length + '/' + maxCmps + '）', 'success');
      if (global.DeskApp && global.DeskApp.rerender) global.DeskApp.rerender();
      else renderCompare(container);
    }

    function confirmDeleteComparison(targetId) {
      var target = Store.getComparison(targetId);
      if (!target) return;
      UI.openConfirm({
        title: '删除对比表',
        message: '确定删除「' + (target.title || '未命名对比') + '」吗？此操作无法撤销。',
        confirmLabel: '删除',
        danger: true,
        onConfirm: function () {
          Store.deleteComparison(target.id);
          if (cmpState.activeId === target.id) {
            cmpState.activeId = null;
            cmpState.focusedProdIdx = null;
          }
          UI.toast('已删除对比表（剩余 ' + Store.getComparisons().length + '/' + maxCmps + '）', 'success');
          if (global.DeskApp && global.DeskApp.rerender) global.DeskApp.rerender();
          else renderCompare(container);
        }
      });
    }

    var newBtn = container.querySelector('#cmp-new-btn');
    if (newBtn) newBtn.addEventListener('click', handleCreateComparison);
    var quickAddTab = container.querySelector('#cmp-quick-add-tab');
    if (quickAddTab) quickAddTab.addEventListener('click', handleCreateComparison);

    var delBtn = container.querySelector('#cmp-del-btn');
    if (delBtn) delBtn.addEventListener('click', function () { confirmDeleteComparison(activeCmp.id); });

    container.querySelectorAll('[data-cmp-del-tab]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        confirmDeleteComparison(btn.getAttribute('data-cmp-del-tab'));
      });
    });

    var copyBtn = container.querySelector('#cmp-copy-md');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        UI.copyText(activeCmp.markdown, '已复制 Markdown 表格');
      });
    }

    var expBtn = container.querySelector('#cmp-export-md');
    if (expBtn) {
      expBtn.addEventListener('click', function () {
        var safe = String(activeCmp.title || 'compare').replace(/[\\/:*?"<>|]/g, '_');
        UI.downloadFile(safe + '.md', '# ' + activeCmp.title + '\n\n' + activeCmp.markdown + '\n', 'text/markdown;charset=utf-8');
        UI.toast('已导出 .md 文件', 'success');
      });
    }
  }

  global.DeskViews.compare = renderCompare;
  global.DeskViews.selectComparison = function (id) {
    cmpState.activeId = id || null;
    cmpState.focusedProdIdx = null;
  };
})(window);
