/* ==========================================================================
   Records & Group Workspace View
   Inline quick-add entry row · Live search · Source segmented filter · Sort
   CSV export · Click any row to open macOS right Inspector Drawer
   ========================================================================== */

(function (global) {
  'use strict';

  /* 全部数据与单组详情共享的筛选及分页状态 */
  var viewState = {
    search: '',
    source: 'all', // all | manual | api
    groupFilter: 'all',
    sort: 'date_desc',
    page: 1,
    pageSize: 50
  };
  var recSearchTimer = null;

  /** 渲染全部数据或指定组类别工作台（支持防抖搜索、分页与快速录入） */
  function renderRecordsView(container, lockedGroupId) {
    var Store = global.DeskStore;
    var UI = global.DeskUI;
    var Engine = global.DeskDataEngine;
    var st = Store.getState();

    var lockedGroup = lockedGroupId ? Store.getGroup(lockedGroupId) : null;
    if (lockedGroupId && !lockedGroup) {
      container.innerHTML = UI.emptyState({
        title: '组类别不存在或已删除',
        desc: '请从左侧导航选择其他组类别，或返回全部数据视图。',
        actionHtml: '<a href="#/groups" class="btn btn--primary">返回组类别</a>'
      });
      return;
    }

    var effectiveGroupFilter = lockedGroup ? lockedGroup.id : viewState.groupFilter;
    var needle = viewState.search.trim().toLowerCase();

    var filtered = st.records.filter(function (r) {
      if (effectiveGroupFilter !== 'all' && r.groupId !== effectiveGroupFilter) return false;
      if (viewState.source === 'manual' && r.source === 'api') return false;
      if (viewState.source === 'api' && r.source !== 'api') return false;
      if (needle) {
        var grp = Store.getGroup(r.groupId);
        var hay = [r.title, r.note || '', r.unit || '', r.connectorName || '', grp ? grp.name : ''].join(' ').toLowerCase();
        if (hay.indexOf(needle) === -1) return false;
      }
      return true;
    });

    filtered.sort(function (a, b) {
      if (viewState.sort === 'value_desc') return (Number(b.value) || 0) - (Number(a.value) || 0);
      if (viewState.sort === 'value_asc') return (Number(a.value) || 0) - (Number(b.value) || 0);
      if (viewState.sort === 'title_asc') return String(a.title || '').localeCompare(String(b.title || ''), 'zh-CN');
      var dateCmp = String(b.date || '').localeCompare(String(a.date || ''));
      if (dateCmp !== 0) return dateCmp;
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    });

    var sumVal = filtered.reduce(function (acc, r) { return acc + (Number(r.value) || 0); }, 0);
    var linkedConns = lockedGroup
      ? st.connectors.filter(function (c) { return c.defaultGroupId === lockedGroup.id; })
      : [];

    var quickDefaultGroup = lockedGroup ? lockedGroup.id : (st.groups[0] ? st.groups[0].id : '');
    var quickGrpObj = Store.getGroup(quickDefaultGroup);

    var groupOpts = st.groups.map(function (g) {
      return '<option value="' + UI.esc(g.id) + '"' + (g.id === quickDefaultGroup ? ' selected' : '') + '>' + UI.esc(g.name) + '</option>';
    }).join('');

    var filterGroupOpts = '<option value="all">全部组类别</option>' + st.groups.map(function (g) {
      return '<option value="' + UI.esc(g.id) + '"' + (g.id === viewState.groupFilter ? ' selected' : '') + '>' + UI.esc(g.name) + '</option>';
    }).join('');

    var effPageSize = viewState.pageSize > 0 ? viewState.pageSize : Math.max(1, filtered.length);
    var totalPages = Math.max(1, Math.ceil(filtered.length / effPageSize));
    if (viewState.page > totalPages) viewState.page = totalPages;
    if (viewState.page < 1) viewState.page = 1;
    var startIdx = (viewState.page - 1) * effPageSize;
    var pageItems = viewState.pageSize > 0 ? filtered.slice(startIdx, startIdx + effPageSize) : filtered;

    var rowsHtml = pageItems.map(function (r) {
      var grp = Store.getGroup(r.groupId);
      var sourceHtml = r.source === 'api'
        ? '<span class="source-text source-text--api">API · ' + UI.esc(r.connectorName || '接口') + '</span>'
        : '<span class="source-text">手动</span>';
      return (
        '<tr class="is-clickable" data-rec-row="' + UI.esc(r.id) + '">' +
          '<td>' +
            '<div class="cell-title">' + UI.esc(r.title) + '</div>' +
            (r.note ? '<div class="cell-meta truncate" style="max-width:280px;">' + UI.esc(r.note) + '</div>' : '') +
          '</td>' +
          (!lockedGroup
            ? '<td class="nowrap"><span class="meta-inline">' +
                (grp ? '<span class="group-swatch" style="background:' + Store.getGroupColorHex(grp.color) + ';"></span>' : '') +
                '<span>' + UI.esc(grp ? grp.name : '未分组') + '</span>' +
              '</span></td>'
            : '') +
          '<td>' + sourceHtml + '</td>' +
          '<td><span class="' + UI.stateClass(r.status) + '">' + UI.esc(Engine.statusLabel(r.status)) + '</span></td>' +
          '<td class="is-num mono nowrap">' + UI.esc(UI.formatNumber(r.value)) + (r.unit ? ' ' + UI.esc(r.unit) : '') + '</td>' +
          '<td class="is-num cell-meta mono">' + UI.esc(r.date || '') + '</td>' +
          '<td class="is-num nowrap">' +
            '<button type="button" class="icon-btn" data-rec-del="' + UI.esc(r.id) + '" aria-label="删除记录 ' + UI.esc(r.title) + '" title="删除">' + UI.icon('trash', 14) + '</button>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    var modeLabel = lockedGroup
      ? (lockedGroup.sourceMode === 'api' ? 'API 接入为主' : (lockedGroup.sourceMode === 'hybrid' ? '混合模式（手动 + API）' : '手动录入'))
      : '';

    var headHtml = lockedGroup
      ? '<div class="page-head">' +
          '<div class="page-head__titles">' +
            '<div class="row">' +
              '<span class="group-swatch group-swatch--lg" style="background:' + Store.getGroupColorHex(lockedGroup.color) + ';"></span>' +
              '<h1 class="page-title">' + UI.esc(lockedGroup.name) + '</h1>' +
            '</div>' +
            '<p class="page-subtitle">' +
              UI.esc(lockedGroup.description || '自定义组类别工作台') +
              ' · ' + UI.esc(modeLabel) +
              (lockedGroup.defaultUnit ? ' · 默认单位 ' + UI.esc(lockedGroup.defaultUnit) : '') +
            '</p>' +
          '</div>' +
          '<div class="row-wrap">' +
            (linkedConns.length
              ? '<button type="button" class="btn" data-sync-linked="' + UI.esc(linkedConns[0].id) + '">' + UI.icon('sync', 14) + '<span>同步「' + UI.esc(linkedConns[0].name) + '」</span></button>'
              : '') +
            '<button type="button" class="btn" data-edit-this-group="' + UI.esc(lockedGroup.id) + '">' + UI.icon('edit', 14) + '<span>编辑组类别</span></button>' +
          '</div>' +
        '</div>'
      : '<div class="page-head">' +
          '<div class="page-head__titles">' +
            '<h1 class="page-title">全部数据</h1>' +
            '<p class="page-subtitle">在下方快捷栏可直接手动填数据，或点击任意记录行编辑详情。</p>' +
          '</div>' +
          '<div class="row-wrap">' +
            '<button type="button" class="btn" data-export-csv>' + UI.icon('download', 14) + '<span>导出 CSV</span></button>' +
            '<button type="button" class="btn" data-export-json>' + UI.icon('copy', 14) + '<span>导出 JSON</span></button>' +
          '</div>' +
        '</div>';

    container.innerHTML =
      headHtml +
      '<section class="panel">' +
        /* Inline Quick Entry Bar (manual entry in 1 second) */
        (st.groups.length
          ? '<form id="inline-quick-form" class="quick-bar" aria-label="快速手动录入">' +
              '<input id="qf-title" class="input input--sm" type="text" placeholder="快速新增：输入标题后按回车…" required />' +
              '<input id="qf-value" class="input input--sm tabular" type="number" step="any" placeholder="数值" />' +
              '<input id="qf-unit" class="input input--sm" type="text" value="' + UI.esc(quickGrpObj ? quickGrpObj.defaultUnit : '') + '" placeholder="单位" />' +
              (lockedGroup
                ? '<input type="hidden" id="qf-group" value="' + UI.esc(lockedGroup.id) + '" />' +
                  '<div class="cell-meta truncate" style="padding:0 6px;">归属：' + UI.esc(lockedGroup.name) + '</div>'
                : '<select id="qf-group" class="select select--sm" aria-label="选择组类别">' + groupOpts + '</select>') +
              '<select id="qf-status" class="select select--sm" aria-label="选择状态">' +
                '<option value="active">活跃</option>' +
                '<option value="pending">待处理</option>' +
                '<option value="done">已完成</option>' +
                '<option value="archived">已归档</option>' +
              '</select>' +
              '<button type="submit" class="btn btn--primary btn--sm">' + UI.icon('plus', 13) + '<span>添加</span></button>' +
            '</form>'
          : '') +

        /* Filter & Search Bar */
        '<div class="filter-bar">' +
          '<div class="filter-bar__group">' +
            '<div class="search-wrap">' +
              '<span class="search-wrap__icon">' + UI.icon('search', 13) + '</span>' +
              '<input id="rec-search" class="input input--sm" type="search" placeholder="搜索标题、备注、接口…" value="' + UI.esc(viewState.search) + '" aria-label="搜索数据" />' +
            '</div>' +
            '<div class="segmented" role="tablist" aria-label="来源筛选">' +
              '<button type="button" class="segmented__btn' + (viewState.source === 'all' ? ' is-active' : '') + '" data-src-filter="all">全部</button>' +
              '<button type="button" class="segmented__btn' + (viewState.source === 'manual' ? ' is-active' : '') + '" data-src-filter="manual">手动</button>' +
              '<button type="button" class="segmented__btn' + (viewState.source === 'api' ? ' is-active' : '') + '" data-src-filter="api">API 接入</button>' +
            '</div>' +
          '</div>' +
          '<div class="filter-bar__group">' +
            (!lockedGroup
              ? '<select id="rec-filter-grp" class="select select--sm" style="width:auto;" aria-label="按组类别筛选">' + filterGroupOpts + '</select>'
              : '') +
            '<select id="rec-sort" class="select select--sm" style="width:auto;" aria-label="排序方式">' +
              '<option value="date_desc"' + (viewState.sort === 'date_desc' ? ' selected' : '') + '>日期最新</option>' +
              '<option value="value_desc"' + (viewState.sort === 'value_desc' ? ' selected' : '') + '>数值降序</option>' +
              '<option value="value_asc"' + (viewState.sort === 'value_asc' ? ' selected' : '') + '>数值升序</option>' +
              '<option value="title_asc"' + (viewState.sort === 'title_asc' ? ' selected' : '') + '>名称排序</option>' +
            '</select>' +
            '<span class="cell-meta tabular nowrap">共 ' + filtered.length + ' 条 · 合计 ' + UI.esc(UI.formatNumber(sumVal)) + '</span>' +
          '</div>' +
        '</div>' +

        /* Spreadsheet Table */
        (filtered.length
          ? '<div class="table-scroll"><table class="data-table">' +
              '<thead><tr>' +
                '<th>标题 / 备注</th>' +
                (!lockedGroup ? '<th>组类别</th>' : '') +
                '<th>来源</th>' +
                '<th>状态</th>' +
                '<th class="is-num">数值</th>' +
                '<th class="is-num">日期</th>' +
                '<th class="is-num" style="width:52px;">操作</th>' +
              '</tr></thead>' +
              '<tbody>' + rowsHtml + '</tbody>' +
            '</table></div>' +
            '<div class="table-foot table-foot--pager">' +
              '<span class="tabular">显示 ' + (startIdx + 1) + '–' + (startIdx + pageItems.length) + ' / ' + filtered.length + ' 条</span>' +
              '<div class="pager-controls">' +
                '<select id="rec-page-size" class="select select--sm" style="width:auto;height:26px;font-size:12px;" aria-label="每页条数">' +
                  '<option value="20"' + (viewState.pageSize === 20 ? ' selected' : '') + '>20 条/页</option>' +
                  '<option value="50"' + (viewState.pageSize === 50 ? ' selected' : '') + '>50 条/页</option>' +
                  '<option value="100"' + (viewState.pageSize === 100 ? ' selected' : '') + '>100 条/页</option>' +
                  '<option value="0"' + (viewState.pageSize === 0 ? ' selected' : '') + '>全部</option>' +
                '</select>' +
                (totalPages > 1
                  ? '<button type="button" class="btn btn--sm" id="rec-page-prev" style="height:26px;padding:0 8px;"' + (viewState.page <= 1 ? ' disabled' : '') + '>上一页</button>' +
                    '<span class="cell-meta tabular">' + viewState.page + ' / ' + totalPages + '</span>' +
                    '<button type="button" class="btn btn--sm" id="rec-page-next" style="height:26px;padding:0 8px;"' + (viewState.page >= totalPages ? ' disabled' : '') + '>下一页</button>'
                  : '') +
              '</div>' +
            '</div>'
          : UI.emptyState({
              title: needle || viewState.source !== 'all' ? '没有匹配的记录' : '当前还没有数据',
              desc: needle || viewState.source !== 'all'
                ? '尝试清空搜索词或切换来源筛选。'
                : '使用上方快捷栏手动填入第一条数据，或从外部 API 接口同步进来。',
              actionHtml: (needle || viewState.source !== 'all')
                ? '<button type="button" class="btn" id="clear-filters-btn">重置筛选</button>'
                : '<button type="button" class="btn btn--primary" id="empty-add-rec-btn">新增数据</button>'
            })) +
      '</section>';

    /* Bind quick-add inline form */
    var qForm = container.querySelector('#inline-quick-form');
    if (qForm) {
      var qGrpEl = qForm.querySelector('#qf-group');
      var qUnitEl = qForm.querySelector('#qf-unit');
      if (qGrpEl && qGrpEl.tagName === 'SELECT') {
        qGrpEl.addEventListener('change', function () {
          var g = Store.getGroup(qGrpEl.value);
          if (g && g.defaultUnit) qUnitEl.value = g.defaultUnit;
        });
      }
      qForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var titleEl = qForm.querySelector('#qf-title');
        var res = Store.addRecord({
          groupId: qGrpEl.value,
          title: titleEl.value,
          value: qForm.querySelector('#qf-value').value,
          unit: qUnitEl.value,
          status: qForm.querySelector('#qf-status').value,
          date: new Date().toISOString().slice(0, 10),
          note: ''
        });
        if (!res.ok) {
          UI.toast(res.error, 'error');
          titleEl.focus();
          return;
        }
        UI.toast('已添加「' + res.record.title + '」', 'success');
        global.DeskApp.rerender();
        setTimeout(function () {
          var next = document.getElementById('qf-title');
          if (next) next.focus();
        }, 20);
      });
    }

    /* Filters & debounced search */
    var searchInput = container.querySelector('#rec-search');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        var val = searchInput.value;
        var pos = searchInput.selectionStart;
        if (recSearchTimer) clearTimeout(recSearchTimer);
        recSearchTimer = setTimeout(function () {
          viewState.search = val;
          viewState.page = 1;
          renderRecordsView(container, lockedGroupId);
          var refocused = container.querySelector('#rec-search');
          if (refocused) {
            refocused.focus();
            try { refocused.setSelectionRange(pos, pos); } catch (e) {}
          }
        }, 150);
      });
    }

    container.querySelectorAll('[data-src-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        viewState.source = btn.getAttribute('data-src-filter');
        viewState.page = 1;
        renderRecordsView(container, lockedGroupId);
      });
    });

    var recSizeSel = container.querySelector('#rec-page-size');
    if (recSizeSel) {
      recSizeSel.addEventListener('change', function () {
        viewState.pageSize = Number(recSizeSel.value);
        viewState.page = 1;
        renderRecordsView(container, lockedGroupId);
      });
    }
    var recPrev = container.querySelector('#rec-page-prev');
    if (recPrev) {
      recPrev.addEventListener('click', function () {
        if (viewState.page > 1) { viewState.page--; renderRecordsView(container, lockedGroupId); }
      });
    }
    var recNext = container.querySelector('#rec-page-next');
    if (recNext) {
      recNext.addEventListener('click', function () {
        if (viewState.page < totalPages) { viewState.page++; renderRecordsView(container, lockedGroupId); }
      });
    }

    var filterGrp = container.querySelector('#rec-filter-grp');
    if (filterGrp) {
      filterGrp.addEventListener('change', function () {
        viewState.groupFilter = filterGrp.value;
        renderRecordsView(container, lockedGroupId);
      });
    }

    var sortSel = container.querySelector('#rec-sort');
    if (sortSel) {
      sortSel.addEventListener('change', function () {
        viewState.sort = sortSel.value;
        renderRecordsView(container, lockedGroupId);
      });
    }

    /* Clear filters / empty add */
    var clearBtn = container.querySelector('#clear-filters-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        viewState.search = '';
        viewState.source = 'all';
        viewState.groupFilter = 'all';
        renderRecordsView(container, lockedGroupId);
      });
    }
    var emptyAddBtn = container.querySelector('#empty-add-rec-btn');
    if (emptyAddBtn) {
      emptyAddBtn.addEventListener('click', function () {
        UI.openRecordModal(lockedGroup ? lockedGroup.id : '');
      });
    }

    /* Export CSV / JSON */
    var csvBtn = container.querySelector('[data-export-csv]');
    if (csvBtn) {
      csvBtn.addEventListener('click', function () {
        var csv = Engine.toCsv(filtered, st.groups);
        UI.downloadFile('deskgrid-records-' + new Date().toISOString().slice(0, 10) + '.csv', csv, 'text/csv;charset=utf-8');
        UI.toast('已导出 ' + filtered.length + ' 条 CSV 记录', 'success');
      });
    }
    var jsonBtn = container.querySelector('[data-export-json]');
    if (jsonBtn) {
      jsonBtn.addEventListener('click', function () {
        UI.downloadFile('deskgrid-records-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(filtered, null, 2), 'application/json;charset=utf-8');
        UI.toast('已导出 ' + filtered.length + ' 条 JSON 记录', 'success');
      });
    }

    /* Edit group & sync linked connector */
    var editGrpBtn = container.querySelector('[data-edit-this-group]');
    if (editGrpBtn) {
      editGrpBtn.addEventListener('click', function () {
        UI.openGroupModal(editGrpBtn.getAttribute('data-edit-this-group'));
      });
    }
    var syncLinkedBtn = container.querySelector('[data-sync-linked]');
    if (syncLinkedBtn) {
      syncLinkedBtn.addEventListener('click', async function () {
        var cid = syncLinkedBtn.getAttribute('data-sync-linked');
        syncLinkedBtn.disabled = true;
        var res = await Store.syncConnectorNow(cid);
        if (res.ok) {
          UI.toast(res.summary, 'success');
        } else {
          UI.toast('同步失败：' + res.error, 'error');
        }
        global.DeskApp.rerender();
      });
    }

    /* Row click -> Inspector, trash -> delete */
    container.querySelectorAll('[data-rec-row]').forEach(function (tr) {
      tr.addEventListener('click', function (e) {
        if (e.target.closest('[data-rec-del]')) return;
        UI.openRecordInspector(tr.getAttribute('data-rec-row'));
      });
    });

    container.querySelectorAll('[data-rec-del]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var id = btn.getAttribute('data-rec-del');
        var rec = st.records.find(function (r) { return r.id === id; });
        if (!rec) return;
        UI.openConfirm({
          title: '删除记录',
          message: '确定要删除「' + rec.title + '」吗？',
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
  }

  global.DeskViews.records = function (container) { renderRecordsView(container, null); };
  global.DeskViews.groupDetail = function (container, groupId) { renderRecordsView(container, groupId); };
})(window);
