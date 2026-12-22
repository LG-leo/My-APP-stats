/* ==========================================================================
   Overview View — Concrete Data Spreadsheet Table (No Group Clutter)
   Table-first macOS Liquid Glass overview with inline quick-add row,
   live search, source/status filter, sorting, CSV export & Inspector drawer
   ========================================================================== */

(function (global) {
  'use strict';

  var ovState = {
    search: '',
    source: 'all', // all | manual | api
    status: 'all', // all | active | pending | done | archived
    sort: 'date_desc',
    mdDraft: [
      '| 标题 | 数值 | 单位 | 状态 | 备注 |',
      '| --- | --- | --- | --- | --- |',
      '| 域名续费 | 79 | 元 | 活跃 | 年度账单 |',
      '| 云服务器 | 240 | 元 | 待处理 | 12 月账单 |',
      '| 设计工具 | 112 | 元 | 已完成 | 月度订阅 |'
    ].join('\n')
  };

  function openMdTableModal(onImported) {
    var Store = global.DeskStore;
    var UI = global.DeskUI;
    var Engine = global.DeskDataEngine;
    var st = Store.getState();

    var body =
      '<div class="stack-md">' +
        '<p class="panel__desc">直接粘贴或输入简单 Markdown 表格，下方会实时预览渲染结果，也可一键写入总览数据表。</p>' +
        '<div class="field">' +
          '<label class="field__label" for="ov-md-input">Markdown 表格输入</label>' +
          '<textarea id="ov-md-input" class="textarea mono" rows="6" placeholder="| 标题 | 数值 | 单位 | 状态 | 备注 |&#10;| --- | --- | --- | --- | --- |&#10;| 示例项 | 100 | 元 | 活跃 | 备注 |">' + UI.esc(ovState.mdDraft) + '</textarea>' +
        '</div>' +
        '<div class="stack-xs">' +
          '<div class="row-between">' +
            '<span class="field__label">实时表格预览</span>' +
            '<span id="ov-md-count" class="cell-meta tabular"></span>' +
          '</div>' +
          '<div id="ov-md-preview" class="md-preview" style="border:1px solid var(--divider);border-radius:var(--r-md);background:var(--bg-panel-subtle);padding:12px 14px;min-height:110px;"></div>' +
        '</div>' +
      '</div>';

    var sheet = UI.openModal({
      title: 'Markdown 表格输入与演示',
      wide: true,
      body: body,
      footer:
        '<button type="button" class="btn" data-close-modal>仅关闭</button>' +
        '<button type="button" class="btn btn--primary" id="ov-md-import-btn">导入到总览数据表</button>'
    });
    if (!sheet) return;

    var ta = sheet.querySelector('#ov-md-input');
    var prev = sheet.querySelector('#ov-md-preview');
    var cnt = sheet.querySelector('#ov-md-count');
    var impBtn = sheet.querySelector('#ov-md-import-btn');

    function syncPreview() {
      ovState.mdDraft = ta.value;
      prev.innerHTML = Engine.renderMarkdownSafe(ta.value);
      var parsed = Engine.markdownTableToRecords(ta.value, st.groups[0] ? st.groups[0].id : '', st.settings.defaultUnit || '');
      cnt.textContent = parsed.length ? ('已识别 ' + parsed.length + ' 行数据') : '未识别到有效表格行';
      impBtn.disabled = !parsed.length;
    }

    syncPreview();
    ta.addEventListener('input', syncPreview);
    setTimeout(function () { ta.focus(); }, 25);

    impBtn.addEventListener('click', function () {
      var grpId = st.groups[0] ? st.groups[0].id : '';
      if (!grpId) {
        UI.toast('请先创建一个默认组类别', 'error');
        return;
      }
      var parsed = Engine.markdownTableToRecords(ta.value, grpId, st.settings.defaultUnit || '');
      if (!parsed.length) return;
      var n = Store.addRecordsBulk(parsed);
      UI.closeModal();
      UI.toast('已导入 ' + n + ' 条 Markdown 表格记录', 'success');
      if (typeof onImported === 'function') onImported();
    });
  }

  function renderOverview(container) {
    var Store = global.DeskStore;
    var UI = global.DeskUI;
    var Engine = global.DeskDataEngine;
    var st = Store.getState();
    var summary = Engine.computeSummary(st.groups, st.records, st.connectors);

    var needle = ovState.search.trim().toLowerCase();
    var filtered = st.records.filter(function (r) {
      if (ovState.source === 'manual' && r.source === 'api') return false;
      if (ovState.source === 'api' && r.source !== 'api') return false;
      if (ovState.status !== 'all' && Engine.sanitizeStatus(r.status) !== ovState.status) return false;
      if (needle) {
        var hay = [r.title, r.note || '', r.unit || '', r.connectorName || '', r.date || ''].join(' ').toLowerCase();
        if (hay.indexOf(needle) === -1) return false;
      }
      return true;
    });

    filtered.sort(function (a, b) {
      if (ovState.sort === 'value_desc') return (Number(b.value) || 0) - (Number(a.value) || 0);
      if (ovState.sort === 'value_asc') return (Number(a.value) || 0) - (Number(b.value) || 0);
      if (ovState.sort === 'title_asc') return String(a.title || '').localeCompare(String(b.title || ''), 'zh-CN');
      var dateCmp = String(b.date || '').localeCompare(String(a.date || ''));
      if (dateCmp !== 0) return dateCmp;
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    });

    var filteredSum = filtered.reduce(function (acc, r) { return acc + (Number(r.value) || 0); }, 0);
    var activeCount = summary.statusCounts.active || 0;
    var pendingCount = summary.statusCounts.pending || 0;
    var latestLog = st.syncLogs && st.syncLogs[0];
    var today = new Date().toISOString().slice(0, 10);
    var defaultUnit = st.settings.defaultUnit || '';

    var rowsHtml = filtered.map(function (r, idx) {
      var sourceHtml = r.source === 'api'
        ? '<span class="source-text source-text--api">API · ' + UI.esc(r.connectorName || '接口') + '</span>'
        : '<span class="source-text">手动</span>';
      return (
        '<tr class="is-clickable" data-open-rec="' + UI.esc(r.id) + '">' +
          '<td class="is-num cell-meta mono cell-idx">' + (idx + 1) + '</td>' +
          '<td><div class="cell-title">' + UI.esc(r.title) + '</div></td>' +
          '<td class="is-num mono nowrap" style="font-weight:600;">' + UI.esc(UI.formatNumber(r.value)) + '</td>' +
          '<td class="nowrap cell-meta">' + UI.esc(r.unit || '—') + '</td>' +
          '<td class="nowrap"><span class="' + UI.stateClass(r.status) + '">' + UI.esc(Engine.statusLabel(r.status)) + '</span></td>' +
          '<td class="nowrap">' + sourceHtml + '</td>' +
          '<td class="is-num cell-meta mono nowrap">' + UI.esc(r.date || '') + '</td>' +
          '<td><div class="cell-note truncate">' + UI.esc(r.note || '—') + '</div></td>' +
          '<td class="is-num nowrap">' +
            '<button type="button" class="icon-btn" data-ov-del="' + UI.esc(r.id) + '" aria-label="删除 ' + UI.esc(r.title) + '" title="删除">' + UI.icon('trash', 14) + '</button>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    container.innerHTML =
      '<div class="page-head">' +
        '<div class="page-head__titles">' +
          '<h1 class="page-title">总览</h1>' +
          '<p class="page-subtitle">直接查看、筛选与快速录入每一条具体数据，也可通过外部 API 一键同步更新。</p>' +
        '</div>' +
        '<div class="row-wrap">' +
          '<a href="#/compare" class="btn">' + UI.icon('spot', 14) + '<span>表格 → Spot 图</span></a>' +
          '<button type="button" class="btn" id="ov-open-md-table">' + UI.icon('doc', 14) + '<span>输入 MD 表格</span></button>' +
          '<button type="button" class="btn" data-ov-export>' + UI.icon('download', 14) + '<span>导出 CSV</span></button>' +
          '<button type="button" class="btn" data-ov-goto-api>' + UI.icon('api', 14) + '<span>API 接口</span></button>' +
        '</div>' +
      '</div>' +

      '<section class="kpi-strip" aria-label="关键数据汇总">' +
        '<div class="kpi-cell">' +
          '<span class="kpi-cell__label">数据记录</span>' +
          '<span class="kpi-cell__value">' + summary.recordCount + '</span>' +
          '<span class="kpi-cell__meta">手动 ' + summary.manualCount + ' · API ' + summary.apiCount + '</span>' +
        '</div>' +
        '<div class="kpi-cell">' +
          '<span class="kpi-cell__label">数值合计</span>' +
          '<span class="kpi-cell__value">' + UI.esc(UI.formatNumber(summary.totalValue)) + '</span>' +
          '<span class="kpi-cell__meta">手动 ' + summary.manualShare + '% · API ' + summary.apiShare + '%</span>' +
        '</div>' +
        '<div class="kpi-cell">' +
          '<span class="kpi-cell__label">活跃 / 待处理</span>' +
          '<span class="kpi-cell__value">' + activeCount + ' / ' + pendingCount + '</span>' +
          '<span class="kpi-cell__meta">已完成 ' + (summary.statusCounts.done || 0) + ' 条</span>' +
        '</div>' +
        '<div class="kpi-cell">' +
          '<span class="kpi-cell__label">API 对接口</span>' +
          '<span class="kpi-cell__value">' + summary.connectorCount + '</span>' +
          '<span class="kpi-cell__meta">' + (latestLog ? '最近 ' + UI.formatTimeShort(latestLog.timestamp) : '等待首次同步') + '</span>' +
        '</div>' +
      '</section>' +

      '<section class="panel" aria-label="具体数据总表">' +
        '<div class="filter-bar">' +
          '<div class="filter-bar__group">' +
            '<div class="search-wrap">' +
              '<span class="search-wrap__icon">' + UI.icon('search', 14) + '</span>' +
              '<input id="ov-search" class="input input--sm" type="search" placeholder="搜索标题、备注、日期…" value="' + UI.esc(ovState.search) + '" aria-label="搜索数据" />' +
            '</div>' +
            '<div class="segmented" role="tablist" aria-label="数据来源筛选">' +
              '<button type="button" class="segmented__btn' + (ovState.source === 'all' ? ' is-active' : '') + '" data-ov-source="all">全部</button>' +
              '<button type="button" class="segmented__btn' + (ovState.source === 'manual' ? ' is-active' : '') + '" data-ov-source="manual">手动</button>' +
              '<button type="button" class="segmented__btn' + (ovState.source === 'api' ? ' is-active' : '') + '" data-ov-source="api">API</button>' +
            '</div>' +
            '<select id="ov-status" class="select select--sm" style="width:auto;" aria-label="状态筛选">' +
              '<option value="all"' + (ovState.status === 'all' ? ' selected' : '') + '>全部状态</option>' +
              '<option value="active"' + (ovState.status === 'active' ? ' selected' : '') + '>活跃</option>' +
              '<option value="pending"' + (ovState.status === 'pending' ? ' selected' : '') + '>待处理</option>' +
              '<option value="done"' + (ovState.status === 'done' ? ' selected' : '') + '>已完成</option>' +
              '<option value="archived"' + (ovState.status === 'archived' ? ' selected' : '') + '>已归档</option>' +
            '</select>' +
          '</div>' +
          '<div class="filter-bar__group">' +
            '<select id="ov-sort" class="select select--sm" style="width:auto;" aria-label="排序方式">' +
              '<option value="date_desc"' + (ovState.sort === 'date_desc' ? ' selected' : '') + '>最新日期</option>' +
              '<option value="value_desc"' + (ovState.sort === 'value_desc' ? ' selected' : '') + '>数值从高到低</option>' +
              '<option value="value_asc"' + (ovState.sort === 'value_asc' ? ' selected' : '') + '>数值从低到高</option>' +
              '<option value="title_asc"' + (ovState.sort === 'title_asc' ? ' selected' : '') + '>标题 A–Z</option>' +
            '</select>' +
          '</div>' +
        '</div>' +

        '<form id="ov-quick-form" class="quick-bar quick-bar--ov" novalidate>' +
          '<input id="ov-q-title" class="input input--sm" type="text" placeholder="快速填一条数据名称…" aria-label="新记录标题" required />' +
          '<input id="ov-q-val" class="input input--sm tabular" type="number" step="any" placeholder="数值" aria-label="数值" />' +
          '<input id="ov-q-unit" class="input input--sm" type="text" value="' + UI.esc(defaultUnit) + '" placeholder="单位" aria-label="单位" />' +
          '<select id="ov-q-status" class="select select--sm" aria-label="状态">' +
            '<option value="active">活跃</option>' +
            '<option value="pending">待处理</option>' +
            '<option value="done">已完成</option>' +
            '<option value="archived">已归档</option>' +
          '</select>' +
          '<input id="ov-q-date" class="input input--sm tabular" type="date" value="' + today + '" aria-label="日期" />' +
          '<input id="ov-q-note" class="input input--sm" type="text" placeholder="备注（可选）" aria-label="备注" />' +
          '<button type="submit" class="btn btn--sm btn--primary nowrap">' + UI.icon('plus', 13) + '<span>添加行</span></button>' +
        '</form>' +

        (rowsHtml
          ? '<div class="table-scroll"><table class="data-table data-table--grid">' +
              '<thead><tr>' +
                '<th class="is-num cell-idx">#</th>' +
                '<th>标题 / 项目</th>' +
                '<th class="is-num">数值</th>' +
                '<th>单位</th>' +
                '<th>状态</th>' +
                '<th>来源</th>' +
                '<th class="is-num">日期</th>' +
                '<th>备注</th>' +
                '<th class="is-num">操作</th>' +
              '</tr></thead>' +
              '<tbody>' + rowsHtml + '</tbody>' +
            '</table></div>' +
            '<div class="table-foot">' +
              '<span class="tabular">显示 ' + filtered.length + ' / ' + st.records.length + ' 条记录 · 当前合计 ' + UI.esc(UI.formatNumber(filteredSum)) + '</span>' +
              '<span class="cell-meta">点击任意行可在右侧抽屉中编辑详情</span>' +
            '</div>'
          : UI.emptyState({
              title: st.records.length ? '没有匹配筛选条件的数据' : '当前还没有数据记录',
              desc: st.records.length ? '尝试清空搜索词或切换来源 / 状态筛选。' : '在上方快捷栏直接输入一条数据，或前往 API 接口同步外部数据。',
              actionHtml: st.records.length
                ? '<button type="button" class="btn btn--sm" id="ov-reset-filters">重置筛选</button>'
                : '<button type="button" class="btn btn--primary" data-ov-goto-api>去对接 API</button>'
            })) +
      '</section>';

    /* Wire quick inline add */
    var quickForm = container.querySelector('#ov-quick-form');
    if (quickForm) {
      quickForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var titleEl = container.querySelector('#ov-q-title');
        var grpId = st.groups[0] ? st.groups[0].id : '';
        if (!grpId) {
          UI.toast('请先创建一个默认组类别', 'error');
          UI.openGroupModal();
          return;
        }
        var res = Store.addRecord({
          groupId: grpId,
          title: titleEl.value,
          value: container.querySelector('#ov-q-val').value,
          unit: container.querySelector('#ov-q-unit').value,
          status: container.querySelector('#ov-q-status').value,
          date: container.querySelector('#ov-q-date').value,
          note: container.querySelector('#ov-q-note').value
        });
        if (!res.ok) {
          UI.toast(res.error, 'error');
          titleEl.focus();
          return;
        }
        UI.toast('已添加「' + res.record.title + '」', 'success');
        renderOverview(container);
        var nextTitle = container.querySelector('#ov-q-title');
        if (nextTitle) nextTitle.focus();
      });
    }

    /* Wire filters */
    var searchEl = container.querySelector('#ov-search');
    if (searchEl) {
      searchEl.addEventListener('input', function () {
        var pos = searchEl.selectionStart;
        ovState.search = searchEl.value;
        renderOverview(container);
        var ref = container.querySelector('#ov-search');
        if (ref) { ref.focus(); try { ref.setSelectionRange(pos, pos); } catch (err) {} }
      });
    }

    container.querySelectorAll('[data-ov-source]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ovState.source = btn.getAttribute('data-ov-source');
        renderOverview(container);
      });
    });

    var statusSel = container.querySelector('#ov-status');
    if (statusSel) {
      statusSel.addEventListener('change', function () {
        ovState.status = statusSel.value;
        renderOverview(container);
      });
    }

    var sortSel = container.querySelector('#ov-sort');
    if (sortSel) {
      sortSel.addEventListener('change', function () {
        ovState.sort = sortSel.value;
        renderOverview(container);
      });
    }

    var resetBtn = container.querySelector('#ov-reset-filters');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        ovState.search = '';
        ovState.source = 'all';
        ovState.status = 'all';
        renderOverview(container);
      });
    }

    container.querySelectorAll('[data-ov-goto-api]').forEach(function (btn) {
      btn.addEventListener('click', function () { global.DeskApp.navigate('apis'); });
    });

    var mdTblBtn = container.querySelector('#ov-open-md-table');
    if (mdTblBtn) {
      mdTblBtn.addEventListener('click', function () {
        openMdTableModal(function () {
          renderOverview(container);
        });
      });
    }

    var exportBtn = container.querySelector('[data-ov-export]');
    if (exportBtn) {
      exportBtn.addEventListener('click', function () {
        var csv = Engine.toCsv(filtered, st.groups);
        UI.downloadFile('deskgrid-data-' + today + '.csv', csv, 'text/csv;charset=utf-8');
        UI.toast('已导出 ' + filtered.length + ' 条记录为 CSV', 'success');
      });
    }

    /* Wire row delete (stopPropagation so inspector doesn't open) */
    container.querySelectorAll('[data-ov-del]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var id = btn.getAttribute('data-ov-del');
        var rec = st.records.find(function (r) { return r.id === id; });
        if (!rec) return;
        UI.openConfirm({
          title: '删除数据',
          message: '确定删除「' + rec.title + '」吗？此操作无法撤销。',
          confirmLabel: '删除',
          danger: true,
          onConfirm: function () {
            Store.deleteRecord(id);
            UI.toast('已删除记录', 'success');
            global.DeskApp.rerender();
          }
        });
      });
    });

    /* Wire row inspect */
    container.querySelectorAll('[data-open-rec]').forEach(function (row) {
      row.addEventListener('click', function () {
        UI.openRecordInspector(row.getAttribute('data-open-rec'));
      });
    });
  }

  global.DeskViews.overview = renderOverview;
})(window);
