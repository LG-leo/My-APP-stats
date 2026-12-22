/* ==========================================================================
   Analytics View (数据洞察) — Pure SVG Charts Driven by Live Workspace Data
   ========================================================================== */

(function (global) {
  'use strict';

  function renderDonutSvg(manualCount, apiCount) {
    var total = manualCount + apiCount;
    var r = 54;
    var circ = 2 * Math.PI * r;
    if (!total) {
      return '<svg viewBox="0 0 140 140" width="140" height="140" aria-label="来源占比空图表">' +
        '<circle cx="70" cy="70" r="' + r + '" fill="none" stroke="var(--bg-segment)" stroke-width="18" />' +
        '<text x="70" y="74" text-anchor="middle" fill="var(--text-tertiary)" font-size="13">0 条</text>' +
      '</svg>';
    }
    var manualLen = (manualCount / total) * circ;
    var apiLen = (apiCount / total) * circ;
    return '<svg viewBox="0 0 140 140" width="140" height="140" aria-label="手动与 API 数据占比">' +
      '<circle cx="70" cy="70" r="' + r + '" fill="none" stroke="var(--bg-segment)" stroke-width="18" />' +
      '<circle cx="70" cy="70" r="' + r + '" fill="none" stroke="var(--accent)" stroke-width="18" stroke-dasharray="' + manualLen.toFixed(2) + ' ' + circ.toFixed(2) + '" transform="rotate(-90 70 70)" />' +
      '<circle cx="70" cy="70" r="' + r + '" fill="none" stroke="var(--state-green)" stroke-width="18" stroke-dasharray="' + apiLen.toFixed(2) + ' ' + circ.toFixed(2) + '" stroke-dashoffset="' + (-manualLen).toFixed(2) + '" transform="rotate(-90 70 70)" />' +
      '<text x="70" y="68" text-anchor="middle" fill="var(--text-primary)" font-size="18" font-weight="700">' + total + '</text>' +
      '<text x="70" y="85" text-anchor="middle" fill="var(--text-tertiary)" font-size="11">总记录</text>' +
    '</svg>';
  }

  function renderAnalytics(container) {
    var Store = global.DeskStore;
    var UI = global.DeskUI;
    var Engine = global.DeskDataEngine;
    var st = Store.getState();
    var summary = Engine.computeSummary(st.groups, st.records, st.connectors);

    var maxVal = Math.max.apply(null, summary.groupStats.map(function (g) { return Math.abs(g.totalValue); }).concat([1]));
    var groupValueBars = summary.groupStats.map(function (g) {
      var pct = Math.abs(g.totalValue) > 0 ? Math.max(3, Math.round((Math.abs(g.totalValue) / maxVal) * 100)) : 0;
      return (
        '<div class="chart-bar-row">' +
          '<span class="truncate" style="font-weight:500;">' + UI.esc(g.name) + '</span>' +
          '<div class="chart-bar-row__track">' +
            '<div class="chart-bar-row__fill" style="width:' + pct + '%;background:' + Store.getGroupColorHex(g.color) + ';"></div>' +
          '</div>' +
          '<span class="chart-bar-row__val">' + UI.esc(UI.formatNumber(g.totalValue)) + '</span>' +
        '</div>'
      );
    }).join('');

    var statusList = [
      { key: 'active', label: '活跃', color: 'var(--state-green)' },
      { key: 'pending', label: '待处理', color: 'var(--state-amber)' },
      { key: 'done', label: '已完成', color: 'var(--accent)' },
      { key: 'archived', label: '已归档', color: 'var(--state-slate)' }
    ];
    var maxStatus = Math.max.apply(null, statusList.map(function (s) { return summary.statusCounts[s.key] || 0; }).concat([1]));
    var statusBars = statusList.map(function (s) {
      var cnt = summary.statusCounts[s.key] || 0;
      var pct = cnt ? Math.max(4, Math.round((cnt / maxStatus) * 100)) : 0;
      return (
        '<div class="chart-bar-row" style="grid-template-columns:72px minmax(0,1fr) 56px;">' +
          '<span>' + s.label + '</span>' +
          '<div class="chart-bar-row__track">' +
            '<div class="chart-bar-row__fill" style="width:' + pct + '%;background:' + s.color + ';"></div>' +
          '</div>' +
          '<span class="chart-bar-row__val">' + cnt + '</span>' +
        '</div>'
      );
    }).join('');

    var topRecords = st.records.slice().sort(function (a, b) {
      return (Number(b.value) || 0) - (Number(a.value) || 0);
    }).slice(0, 8);

    var topRows = topRecords.map(function (r) {
      var grp = Store.getGroup(r.groupId);
      return (
        '<tr class="is-clickable" data-an-rec="' + UI.esc(r.id) + '">' +
          '<td class="truncate" style="max-width:260px;font-weight:500;">' + UI.esc(r.title) + '</td>' +
          '<td>' + UI.esc(grp ? grp.name : '未分组') + '</td>' +
          '<td>' + (r.source === 'api' ? '<span class="source-text source-text--api">API</span>' : '<span class="source-text">手动</span>') + '</td>' +
          '<td class="is-num mono">' + UI.esc(UI.formatNumber(r.value)) + (r.unit ? ' ' + UI.esc(r.unit) : '') + '</td>' +
        '</tr>'
      );
    }).join('');

    container.innerHTML =
      '<div class="page-head">' +
        '<div class="page-head__titles">' +
          '<h1 class="page-title">数据洞察</h1>' +
          '<p class="page-subtitle">实时汇总各组类别数值分布、来源构成与状态结构。</p>' +
        '</div>' +
      '</div>' +

      '<div class="grid-2">' +
        '<section class="panel">' +
          '<div class="panel__head"><h2 class="panel__title">组类别数值汇总</h2></div>' +
          '<div class="panel__body"><div class="chart-bars">' + (groupValueBars || '<p class="cell-meta">暂无数据</p>') + '</div></div>' +
        '</section>' +

        '<section class="panel">' +
          '<div class="panel__head"><h2 class="panel__title">来源与状态结构</h2></div>' +
          '<div class="panel__body">' +
            '<div class="row-wrap" style="gap:24px;align-items:center;">' +
              renderDonutSvg(summary.manualCount, summary.apiCount) +
              '<div class="stack-sm" style="flex:1 1 180px;">' +
                '<div class="row-between" style="font-size:13px;">' +
                  '<span class="meta-inline"><span class="group-swatch" style="background:var(--accent);"></span>手动录入</span>' +
                  '<strong class="tabular">' + summary.manualCount + ' 条 (' + summary.manualShare + '%)</strong>' +
                '</div>' +
                '<div class="row-between" style="font-size:13px;">' +
                  '<span class="meta-inline"><span class="group-swatch" style="background:var(--state-green);"></span>API 接入</span>' +
                  '<strong class="tabular">' + summary.apiCount + ' 条 (' + summary.apiShare + '%)</strong>' +
                '</div>' +
                '<div style="height:1px;background:var(--divider);margin:4px 0;"></div>' +
                '<div class="chart-bars" style="gap:8px;">' + statusBars + '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</section>' +
      '</div>' +

      '<section class="panel">' +
        '<div class="panel__head"><h2 class="panel__title">数值最高的条目（Top 8）</h2></div>' +
        (topRows
          ? '<div class="table-scroll"><table class="data-table">' +
              '<thead><tr><th>标题</th><th>组类别</th><th>来源</th><th class="is-num">数值</th></tr></thead>' +
              '<tbody>' + topRows + '</tbody>' +
            '</table></div>'
          : UI.emptyState({ title: '暂无数据', desc: '添加记录或同步 API 后将自动生成排行。' })) +
      '</section>';

    container.querySelectorAll('[data-an-rec]').forEach(function (tr) {
      tr.addEventListener('click', function () {
        UI.openRecordInspector(tr.getAttribute('data-an-rec'));
      });
    });
  }

  global.DeskViews.analytics = renderAnalytics;
})(window);
