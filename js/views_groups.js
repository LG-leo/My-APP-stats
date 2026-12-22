/* ==========================================================================
   Groups & Categories Manager View (组类别管理)
   Create, edit, inspect record counts & totals, jump to data, delete safely
   ========================================================================== */

(function (global) {
  'use strict';

  function sourceModeText(mode) {
    if (mode === 'api') return 'API 接入';
    if (mode === 'hybrid') return '混合（手动 + API）';
    return '手动录入';
  }

  function renderGroups(container) {
    var Store = global.DeskStore;
    var UI = global.DeskUI;
    var Engine = global.DeskDataEngine;
    var st = Store.getState();
    var summary = Engine.computeSummary(st.groups, st.records, st.connectors);

    var cardsHtml = summary.groupStats.map(function (gs) {
      var g = Store.getGroup(gs.id);
      var sourceText = g ? sourceModeText(g.sourceMode) : '手动录入';
      return (
        '<article class="group-card">' +
          '<div class="group-card__top">' +
            '<div class="group-card__title-row">' +
              '<span class="group-swatch group-swatch--lg" style="background:' + Store.getGroupColorHex(gs.color) + ';"></span>' +
              '<h2 class="group-card__name">' + UI.esc(gs.name) + '</h2>' +
            '</div>' +
            '<div class="group-card__actions">' +
              '<button type="button" class="icon-btn" data-grp-edit="' + UI.esc(gs.id) + '" aria-label="编辑组类别 ' + UI.esc(gs.name) + '" title="编辑">' + UI.icon('edit', 14) + '</button>' +
              '<button type="button" class="icon-btn" data-grp-del="' + UI.esc(gs.id) + '" aria-label="删除组类别 ' + UI.esc(gs.name) + '" title="删除">' + UI.icon('trash', 14) + '</button>' +
            '</div>' +
          '</div>' +
          '<p class="group-card__desc">' + UI.esc((g && g.description) || '暂无说明，可点击右上角编辑添加备注。') + '</p>' +
          '<div class="meta-inline">' +
            '<span>' + UI.esc(sourceText) + '</span>' +
            '<span class="meta-sep" aria-hidden="true">·</span>' +
            '<span>手动 ' + gs.manualCount + ' / API ' + gs.apiCount + '</span>' +
          '</div>' +
          '<div class="group-card__stats">' +
            '<div>' +
              '<span class="group-card__metric">' + UI.esc(UI.formatNumber(gs.totalValue)) + '</span>' +
              (gs.defaultUnit ? '<span class="cell-meta" style="margin-left:5px;">' + UI.esc(gs.defaultUnit) + '</span>' : '') +
            '</div>' +
            '<span class="cell-meta tabular">' + gs.count + ' 条记录</span>' +
          '</div>' +
          '<div class="row-between" style="gap:8px;">' +
            '<a href="#/group/' + UI.esc(gs.id) + '" class="btn btn--sm" style="flex:1 1 auto;">查看数据</a>' +
            '<button type="button" class="btn btn--sm btn--primary" data-grp-add-rec="' + UI.esc(gs.id) + '">新增数据</button>' +
          '</div>' +
        '</article>'
      );
    }).join('');

    container.innerHTML =
      '<div class="page-head">' +
        '<div class="page-head__titles">' +
          '<h1 class="page-title">组类别</h1>' +
          '<p class="page-subtitle">自由创建与整理分类组；每个组均可手动填写数据，也可作为外部 API 接口的对接目标。</p>' +
        '</div>' +
        '<div class="row-wrap">' +
          '<a href="#/apis" class="btn">' + UI.icon('api', 14) + '<span>从 API 自动建组</span></a>' +
        '</div>' +
      '</div>' +
      (cardsHtml
        ? '<div class="grid-3">' + cardsHtml + '</div>'
        : '<section class="panel">' + UI.emptyState({
            title: '还没有任何组类别',
            desc: '创建一个组类别来开始组织你的手动数据或 API 同步数据。',
            actionHtml: '<button type="button" class="btn btn--primary" data-grp-create-first>新建组类别</button>'
          }) + '</section>');

    var createFirst = container.querySelector('[data-grp-create-first]');
    if (createFirst) createFirst.addEventListener('click', function () { UI.openGroupModal(); });

    container.querySelectorAll('[data-grp-edit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        UI.openGroupModal(btn.getAttribute('data-grp-edit'));
      });
    });

    container.querySelectorAll('[data-grp-add-rec]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        UI.openRecordModal(btn.getAttribute('data-grp-add-rec'));
      });
    });

    container.querySelectorAll('[data-grp-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var gid = btn.getAttribute('data-grp-del');
        var g = Store.getGroup(gid);
        if (!g) return;
        var count = st.records.filter(function (r) { return r.groupId === gid; }).length;
        var hasOther = st.groups.length > 1;
        var sheet = UI.openModal({
          title: '删除组类别「' + g.name + '」',
          body: '<div class="stack-md">' +
            '<p style="font-size:13.5px;color:var(--text-secondary);line-height:1.6;">此组类别当前包含 <strong>' + count + '</strong> 条数据记录。请选择处理方式：</p>' +
            (hasOther && count > 0
              ? '<div class="notice">你可以将这些记录安全迁移到其他组类别，或随组一并删除。</div>'
              : '') +
          '</div>',
          footer:
            '<button type="button" class="btn" data-close-modal>取消</button>' +
            (hasOther && count > 0 ? '<button type="button" class="btn" id="del-grp-move">迁移记录并删除组</button>' : '') +
            '<button type="button" class="btn btn--danger" id="del-grp-all">' + (count > 0 ? '连同记录删除' : '删除组类别') + '</button>'
        });
        if (!sheet) return;
        var moveBtn = sheet.querySelector('#del-grp-move');
        if (moveBtn) {
          moveBtn.addEventListener('click', function () {
            Store.deleteGroup(gid, 'move_records');
            UI.closeModal();
            UI.toast('已删除组类别并迁移记录', 'success');
            global.DeskApp.rerender();
          });
        }
        sheet.querySelector('#del-grp-all').addEventListener('click', function () {
          Store.deleteGroup(gid, 'delete_records');
          UI.closeModal();
          UI.toast('已删除组类别「' + g.name + '」', 'success');
          global.DeskApp.rerender();
        });
      });
    });
  }

  global.DeskViews.groups = renderGroups;
})(window);
