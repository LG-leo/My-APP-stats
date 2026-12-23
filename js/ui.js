/* ==========================================================================
   DeskGrid — Shared macOS UI Primitives, Chrome, Sheets & Spotlight ⌘K
   Crisp 1.5px SF-style icons · Unboxed metadata · Full accessibility names
   ========================================================================== */

(function (global) {
  'use strict';

  var toastTimer = null;
  var undoDrawerTimer = null;

  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  var ICONS = {
    overview: '<rect x="3" y="3" width="7.5" height="7.5" rx="1.8"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.8"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.8"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.8"/>',
    table: '<rect x="3" y="4.5" width="18" height="15" rx="2"/><path d="M3 9.5h18M9 9.5v10"/>',
    folder: '<path d="M3.5 7.5A2 2 0 0 1 5.5 5.5h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-10z"/>',
    api: '<path d="M9 3v4.5M15 3v4.5"/><path d="M6.5 7.5h11v3a5.5 5.5 0 0 1-11 0v-3z"/><path d="M12 16v5"/>',
    chart: '<path d="M4 19.5h16"/><path d="M7.5 16v-4.5M12 16V7M16.5 16v-7"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.2M12 18.8V21M4.5 7.6l1.9 1.1M17.6 15.3l1.9 1.1M4.5 16.4l1.9-1.1M17.6 8.7l1.9-1.1"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M19.5 19.5l-3.8-3.8"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    sidebar: '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M9 4.5v15"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M4.8 4.8l1.6 1.6M17.6 17.6l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.8 19.2l1.6-1.6M17.6 6.4l1.6-1.6"/>',
    moon: '<path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z"/>',
    sync: '<path d="M4.5 12a7.5 7.5 0 0 1 13-5.1L20 9.5"/><path d="M20 4.5v5h-5"/><path d="M19.5 12a7.5 7.5 0 0 1-13 5.1L4 14.5"/><path d="M4 19.5v-5h5"/>',
    download: '<path d="M12 4v11"/><path d="M7.5 11.5L12 16l4.5-4.5"/><path d="M4.5 19.5h15"/>',
    upload: '<path d="M12 15.5V4.5"/><path d="M7.5 9L12 4.5 16.5 9"/><path d="M4.5 19.5h15"/>',
    edit: '<path d="M4 20h4l10.5-10.5-4-4L4 16v4z"/><path d="M13 7l4 4"/>',
    trash: '<path d="M4.5 7h15M9.5 4.5h5M7 7l1 12.5h8L17 7"/>',
    copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M5.5 15.5H5a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 5 3.5h9a1.5 1.5 0 0 1 1.5 1.5v.5"/>',
    doc: '<path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5z"/><path d="M14 3.5v5h5"/><path d="M9 13h6M9 16.5h4"/>',
    spot: '<path d="M4 6h10M4 12h14M4 18h7"/><circle cx="16" cy="6" r="2.2"/><circle cx="19.5" cy="12" r="2.2"/><circle cx="13" cy="18" r="2.2"/>',
    undo: '<path d="M4.5 9.5h10a5 5 0 0 1 0 10H11"/><path d="M8.5 5.5L4.5 9.5l4 4"/>',
    chevronRight: '<path d="M9 6l6 6-6 6"/>'
  };

  function icon(name, size) {
    var sz = size || 15;
    var path = ICONS[name] || ICONS.plus;
    return '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
  }

  function formatNumber(n) {
    var num = Number(n);
    if (!Number.isFinite(num)) return '0';
    if (Math.abs(num) >= 1000) {
      return num.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
    }
    if (Number.isInteger(num)) return String(num);
    return num.toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 4 });
  }

  function formatTimeShort(iso) {
    if (!iso) return '从未';
    try {
      var d = new Date(iso);
      var pad = function (x) { return String(x).padStart(2, '0'); };
      return pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    } catch (e) {
      return String(iso).slice(0, 16);
    }
  }

  function stateClass(status) {
    var st = global.DeskDataEngine.sanitizeStatus(status);
    if (st === 'active') return 'state-text state-text--green';
    if (st === 'pending') return 'state-text state-text--amber';
    if (st === 'done') return 'state-text';
    return 'state-text state-text--muted';
  }

  function formatRemaining(ms) {
    var sec = Math.max(0, Math.ceil(Number(ms || 0) / 1000));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function toast(msg, tone) {
    var host = document.getElementById('toast-host');
    if (!host) return;
    if (toastTimer) clearTimeout(toastTimer);
    var recentUndo = (global.DeskStore && global.DeskStore.consumeRecentAutoUndo)
      ? global.DeskStore.consumeRecentAutoUndo(800)
      : null;
    var cls = tone ? ' toast--' + esc(tone) : '';
    var undoBtnHtml = recentUndo
      ? '<button type="button" class="toast__undo-btn" data-toast-undo="' + esc(recentUndo.id) + '">' + icon('undo', 12) + '<span>撤回</span></button>'
      : '';
    host.innerHTML =
      '<div class="toast' + cls + '" role="status">' +
        '<span>' + esc(msg) + '</span>' +
        undoBtnHtml +
        '<button type="button" class="icon-btn" data-dismiss-toast aria-label="关闭提示">' + icon('close', 13) + '</button>' +
      '</div>';
    var undoBtn = host.querySelector('[data-toast-undo]');
    if (undoBtn) {
      undoBtn.addEventListener('click', function () {
        var id = undoBtn.getAttribute('data-toast-undo');
        host.innerHTML = '';
        var res = global.DeskStore.restoreUndo(id);
        if (res.ok) {
          global.DeskApp.rerender();
          toast('已撤回「' + res.label + '」', 'success');
        } else {
          toast(res.error || '无法撤回', 'error');
        }
      });
    }
    var btn = host.querySelector('[data-dismiss-toast]');
    if (btn) btn.addEventListener('click', function () { host.innerHTML = ''; });
    toastTimer = setTimeout(function () { host.innerHTML = ''; }, recentUndo ? 6000 : 3200);
  }

  function copyText(text, okMsg) {
    var fallback = function () {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
      toast(okMsg || '已复制到剪贴板', 'success');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        toast(okMsg || '已复制到剪贴板', 'success');
      }, fallback);
    } else {
      fallback();
    }
  }

  function downloadFile(filename, content, mime) {
    var blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function closeModal() {
    if (undoDrawerTimer) {
      clearInterval(undoDrawerTimer);
      undoDrawerTimer = null;
    }
    var root = document.getElementById('modal-root');
    if (!root) return;
    root.classList.remove('is-open', 'is-drawer', 'is-palette');
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML = '';
  }

  function openModal(opts) {
    var root = document.getElementById('modal-root');
    if (!root) return null;
    root.classList.remove('is-drawer', 'is-palette');
    var wide = opts.wide ? ' modal-sheet--wide' : '';
    var footerHtml = opts.footer ? '<div class="modal-foot">' + opts.footer + '</div>' : '';
    root.innerHTML =
      '<div class="modal-scrim" data-close-modal></div>' +
      '<div class="modal-sheet' + wide + '" role="dialog" aria-modal="true" aria-label="' + esc(opts.title || '对话框') + '">' +
        '<div class="modal-head">' +
          '<h2 class="modal-title">' + esc(opts.title || '') + '</h2>' +
          '<button type="button" class="icon-btn" data-close-modal aria-label="关闭窗口">' + icon('close', 15) + '</button>' +
        '</div>' +
        '<div class="modal-body">' + (opts.body || '') + '</div>' +
        footerHtml +
      '</div>';
    root.classList.add('is-open');
    root.setAttribute('aria-hidden', 'false');
    root.querySelectorAll('[data-close-modal]').forEach(function (el) {
      el.addEventListener('click', closeModal);
    });
    return root.querySelector('.modal-sheet');
  }

  function openDrawer(opts) {
    var root = document.getElementById('modal-root');
    if (!root) return null;
    root.classList.remove('is-palette');
    root.classList.add('is-drawer', 'is-open');
    root.setAttribute('aria-hidden', 'false');
    var footerHtml = opts.footer ? '<div class="modal-foot">' + opts.footer + '</div>' : '';
    root.innerHTML =
      '<div class="modal-scrim" data-close-modal></div>' +
      '<aside class="inspector-drawer" role="dialog" aria-modal="true" aria-label="' + esc(opts.title || '详情检查器') + '">' +
        '<div class="modal-head">' +
          '<h2 class="modal-title">' + esc(opts.title || '详情') + '</h2>' +
          '<button type="button" class="icon-btn" data-close-modal aria-label="关闭检查器">' + icon('close', 15) + '</button>' +
        '</div>' +
        '<div class="modal-body">' + (opts.body || '') + '</div>' +
        footerHtml +
      '</aside>';
    root.querySelectorAll('[data-close-modal]').forEach(function (el) {
      el.addEventListener('click', closeModal);
    });
    return root.querySelector('.inspector-drawer');
  }

  function openConfirm(opts) {
    var sheet = openModal({
      title: opts.title || '确认操作',
      body: '<p style="font-size:13.5px;color:var(--text-secondary);line-height:1.6;">' + esc(opts.message || '确定要执行此操作吗？') + '</p>',
      footer:
        '<button type="button" class="btn" data-close-modal>取消</button>' +
        '<button type="button" class="btn ' + (opts.danger ? 'btn--danger' : 'btn--primary') + '" data-confirm-ok>' + esc(opts.confirmLabel || '确定') + '</button>'
    });
    if (!sheet) return;
    var okBtn = sheet.querySelector('[data-confirm-ok]');
    if (okBtn) {
      okBtn.addEventListener('click', function () {
        closeModal();
        if (typeof opts.onConfirm === 'function') opts.onConfirm();
      });
    }
  }

  /* ---------------- Add / Edit Group Modal ---------------- */
  function openGroupModal(groupId, onSaved) {
    var Store = global.DeskStore;
    var Engine = global.DeskDataEngine;
    var existing = groupId ? Store.getGroup(groupId) : null;
    var selColor = existing ? existing.color : 'blue';

    var colorHtml = Engine.VALID_COLORS.map(function (c) {
      return '<button type="button" class="color-opt' + (c === selColor ? ' is-selected' : '') + '" data-pick-color="' + c + '" style="background:' + Store.getGroupColorHex(c) + ';" aria-label="选择颜色 ' + esc(Store.COLOR_LABELS[c]) + '"></button>';
    }).join('');

    var body =
      '<form id="group-form" class="stack-md" novalidate>' +
        '<div class="field">' +
          '<label class="field__label" for="grp-name">组类别名称</label>' +
          '<input id="grp-name" class="input" type="text" placeholder="例如：月度支出、客户清单、API 指标" value="' + esc(existing ? existing.name : '') + '" required />' +
          '<span class="field__error" id="grp-err" hidden></span>' +
        '</div>' +
        '<div class="form-grid-2">' +
          '<div class="field">' +
            '<label class="field__label" for="grp-unit">默认单位</label>' +
            '<input id="grp-unit" class="input" type="text" placeholder="元 / USD / h / 条" value="' + esc(existing ? existing.defaultUnit : '') + '" />' +
          '</div>' +
          '<div class="field">' +
            '<label class="field__label" for="grp-source">数据来源模式</label>' +
            '<select id="grp-source" class="select">' +
              '<option value="manual"' + ((!existing || existing.sourceMode === 'manual') ? ' selected' : '') + '>手动录入</option>' +
              '<option value="hybrid"' + ((existing && existing.sourceMode === 'hybrid') ? ' selected' : '') + '>混合（手动 + API）</option>' +
              '<option value="api"' + ((existing && existing.sourceMode === 'api') ? ' selected' : '') + '>API 接入为主</option>' +
            '</select>' +
          '</div>' +
        '</div>' +
        '<div class="field">' +
          '<span class="field__label">标识色</span>' +
          '<div class="color-picker">' + colorHtml + '</div>' +
        '</div>' +
        '<div class="field">' +
          '<label class="field__label" for="grp-desc">说明备注（可选）</label>' +
          '<textarea id="grp-desc" class="textarea" rows="2" placeholder="简述此组类别的用途或对接说明">' + esc(existing ? existing.description : '') + '</textarea>' +
        '</div>' +
      '</form>';

    var sheet = openModal({
      title: existing ? '编辑组类别' : '新建组类别',
      body: body,
      footer:
        '<button type="button" class="btn" data-close-modal>取消</button>' +
        '<button type="submit" form="group-form" class="btn btn--primary">' + (existing ? '保存修改' : '创建组类别') + '</button>'
    });
    if (!sheet) return;

    sheet.querySelectorAll('[data-pick-color]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        selColor = btn.getAttribute('data-pick-color');
        sheet.querySelectorAll('[data-pick-color]').forEach(function (b) {
          b.classList.toggle('is-selected', b === btn);
        });
      });
    });

    var form = sheet.querySelector('#group-form');
    var errEl = sheet.querySelector('#grp-err');
    var nameInput = sheet.querySelector('#grp-name');
    setTimeout(function () { if (nameInput) nameInput.focus(); }, 30);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var payload = {
        name: nameInput.value,
        defaultUnit: sheet.querySelector('#grp-unit').value,
        sourceMode: sheet.querySelector('#grp-source').value,
        color: selColor,
        description: sheet.querySelector('#grp-desc').value
      };
      var res = existing ? Store.updateGroup(existing.id, payload) : Store.addGroup(payload);
      if (!res.ok) {
        errEl.textContent = res.error;
        errEl.hidden = false;
        return;
      }
      closeModal();
      toast(existing ? '已更新组类别「' + res.group.name + '」' : '已创建组类别「' + res.group.name + '」', 'success');
      if (typeof onSaved === 'function') onSaved(res.group);
      else global.DeskApp.rerender();
    });
  }

  /* ---------------- Add Record Modal ---------------- */
  function openRecordModal(defaultGroupId) {
    var Store = global.DeskStore;
    var groups = Store.getState().groups;
    if (!groups.length) {
      openConfirm({
        title: '还没有组类别',
        message: '新增数据前，请先创建一个组类别来归类数据。',
        confirmLabel: '去创建组类别',
        onConfirm: function () { openGroupModal(); }
      });
      return;
    }

    var activeGrpId = (defaultGroupId && Store.getGroup(defaultGroupId)) ? defaultGroupId : groups[0].id;
    var activeGrp = Store.getGroup(activeGrpId);
    var today = new Date().toISOString().slice(0, 10);

    var optsHtml = groups.map(function (g) {
      return '<option value="' + esc(g.id) + '"' + (g.id === activeGrpId ? ' selected' : '') + '>' + esc(g.name) + '</option>';
    }).join('');

    var body =
      '<form id="record-form" class="stack-md" novalidate>' +
        '<div class="field">' +
          '<label class="field__label" for="rec-title">标题 / 项目名称</label>' +
          '<input id="rec-title" class="input" type="text" placeholder="例如：Cloudflare 域名续费、A 客户回款" required />' +
          '<span class="field__error" id="rec-err" hidden></span>' +
        '</div>' +
        '<div class="form-grid-2">' +
          '<div class="field">' +
            '<label class="field__label" for="rec-group">所属组类别</label>' +
            '<select id="rec-group" class="select">' + optsHtml + '</select>' +
          '</div>' +
          '<div class="field">' +
            '<label class="field__label" for="rec-status">状态</label>' +
            '<select id="rec-status" class="select">' +
              '<option value="active">活跃</option>' +
              '<option value="pending">待处理</option>' +
              '<option value="done">已完成</option>' +
              '<option value="archived">已归档</option>' +
            '</select>' +
          '</div>' +
        '</div>' +
        '<div class="form-grid-3">' +
          '<div class="field">' +
            '<label class="field__label" for="rec-value">数值</label>' +
            '<input id="rec-value" class="input tabular" type="number" step="any" placeholder="0" />' +
          '</div>' +
          '<div class="field">' +
            '<label class="field__label" for="rec-unit">单位</label>' +
            '<input id="rec-unit" class="input" type="text" value="' + esc(activeGrp ? activeGrp.defaultUnit : '') + '" placeholder="元 / USD / h" />' +
          '</div>' +
          '<div class="field">' +
            '<label class="field__label" for="rec-date">日期</label>' +
            '<input id="rec-date" class="input tabular" type="date" value="' + today + '" />' +
          '</div>' +
        '</div>' +
        '<div class="field">' +
          '<label class="field__label" for="rec-note">备注（可选）</label>' +
          '<textarea id="rec-note" class="textarea" rows="3" placeholder="补充说明、来源链接或计算备注"></textarea>' +
        '</div>' +
      '</form>';

    var sheet = openModal({
      title: '新增数据',
      body: body,
      footer:
        '<button type="button" class="btn" data-close-modal>取消</button>' +
        '<button type="submit" form="record-form" class="btn btn--primary">添加记录</button>'
    });
    if (!sheet) return;

    var grpSelect = sheet.querySelector('#rec-group');
    var unitInput = sheet.querySelector('#rec-unit');
    grpSelect.addEventListener('change', function () {
      var g = Store.getGroup(grpSelect.value);
      if (g && g.defaultUnit) unitInput.value = g.defaultUnit;
    });

    var titleInput = sheet.querySelector('#rec-title');
    var errEl = sheet.querySelector('#rec-err');
    setTimeout(function () { if (titleInput) titleInput.focus(); }, 30);

    sheet.querySelector('#record-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var res = Store.addRecord({
        groupId: grpSelect.value,
        title: titleInput.value,
        value: sheet.querySelector('#rec-value').value,
        unit: unitInput.value,
        status: sheet.querySelector('#rec-status').value,
        date: sheet.querySelector('#rec-date').value,
        note: sheet.querySelector('#rec-note').value
      });
      if (!res.ok) {
        errEl.textContent = res.error;
        errEl.hidden = false;
        return;
      }
      closeModal();
      toast('已添加「' + res.record.title + '」', 'success');
      global.DeskApp.rerender();
    });
  }

  /* ---------------- Right Inspector Drawer (Edit/Inspect Record) ---------------- */
  function openRecordInspector(recordId) {
    var Store = global.DeskStore;
    var rec = Store.getState().records.find(function (r) { return r.id === recordId; });
    if (!rec) return;
    var groups = Store.getState().groups;

    var optsHtml = groups.map(function (g) {
      return '<option value="' + esc(g.id) + '"' + (g.id === rec.groupId ? ' selected' : '') + '>' + esc(g.name) + '</option>';
    }).join('');

    var sourceInfo = rec.source === 'api'
      ? '<span class="source-text source-text--api">API 接入 · ' + esc(rec.connectorName || '外部接口') + '</span>'
      : '<span class="source-text">手动录入</span>';

    var body =
      '<form id="inspector-form" class="stack-md" novalidate>' +
        '<div class="row-between" style="padding-bottom:10px;border-bottom:1px solid var(--divider);">' +
          sourceInfo +
          '<span class="cell-meta mono">更新 ' + esc(formatTimeShort(rec.updatedAt)) + '</span>' +
        '</div>' +
        '<div class="field">' +
          '<label class="field__label" for="ins-title">标题 / 名称</label>' +
          '<input id="ins-title" class="input" type="text" value="' + esc(rec.title) + '" required />' +
          '<span class="field__error" id="ins-err" hidden></span>' +
        '</div>' +
        '<div class="form-grid-2">' +
          '<div class="field">' +
            '<label class="field__label" for="ins-group">所属组类别</label>' +
            '<select id="ins-group" class="select">' + optsHtml + '</select>' +
          '</div>' +
          '<div class="field">' +
            '<label class="field__label" for="ins-status">状态</label>' +
            '<select id="ins-status" class="select">' +
              '<option value="active"' + (rec.status === 'active' ? ' selected' : '') + '>活跃</option>' +
              '<option value="pending"' + (rec.status === 'pending' ? ' selected' : '') + '>待处理</option>' +
              '<option value="done"' + (rec.status === 'done' ? ' selected' : '') + '>已完成</option>' +
              '<option value="archived"' + (rec.status === 'archived' ? ' selected' : '') + '>已归档</option>' +
            '</select>' +
          '</div>' +
        '</div>' +
        '<div class="form-grid-2">' +
          '<div class="field">' +
            '<label class="field__label" for="ins-value">数值</label>' +
            '<input id="ins-value" class="input tabular" type="number" step="any" value="' + esc(rec.value) + '" />' +
          '</div>' +
          '<div class="field">' +
            '<label class="field__label" for="ins-unit">单位</label>' +
            '<input id="ins-unit" class="input" type="text" value="' + esc(rec.unit || '') + '" />' +
          '</div>' +
        '</div>' +
        '<div class="field">' +
          '<label class="field__label" for="ins-date">日期</label>' +
          '<input id="ins-date" class="input tabular" type="date" value="' + esc(rec.date || '') + '" />' +
        '</div>' +
        '<div class="field">' +
          '<label class="field__label" for="ins-note">备注</label>' +
          '<textarea id="ins-note" class="textarea" rows="4">' + esc(rec.note || '') + '</textarea>' +
        '</div>' +
        (rec.externalId
          ? '<div class="field"><span class="field__label">外部映射键</span><div class="code-box" style="padding:8px 10px;">' + esc(rec.externalId) + '</div></div>'
          : '') +
      '</form>';

    var drawer = openDrawer({
      title: '记录详情',
      body: body,
      footer:
        '<button type="button" class="btn btn--danger" id="ins-delete">删除</button>' +
        '<button type="button" class="btn" id="ins-dup">复制一份</button>' +
        '<button type="submit" form="inspector-form" class="btn btn--primary">保存</button>'
    });
    if (!drawer) return;

    drawer.querySelector('#ins-delete').addEventListener('click', function () {
      openConfirm({
        title: '删除记录',
        message: '确定删除「' + rec.title + '」吗？此操作无法撤销。',
        confirmLabel: '删除',
        danger: true,
        onConfirm: function () {
          Store.deleteRecord(rec.id);
          toast('已删除记录', 'success');
          global.DeskApp.rerender();
        }
      });
    });

    drawer.querySelector('#ins-dup').addEventListener('click', function () {
      var copied = Store.duplicateRecord(rec.id);
      closeModal();
      if (copied) toast('已复制为手动记录', 'success');
      global.DeskApp.rerender();
    });

    drawer.querySelector('#inspector-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var res = Store.updateRecord(rec.id, {
        title: drawer.querySelector('#ins-title').value,
        groupId: drawer.querySelector('#ins-group').value,
        status: drawer.querySelector('#ins-status').value,
        value: drawer.querySelector('#ins-value').value,
        unit: drawer.querySelector('#ins-unit').value,
        date: drawer.querySelector('#ins-date').value,
        note: drawer.querySelector('#ins-note').value
      });
      if (!res.ok) {
        var errEl = drawer.querySelector('#ins-err');
        errEl.textContent = res.error;
        errEl.hidden = false;
        return;
      }
      closeModal();
      toast('已保存修改', 'success');
      global.DeskApp.rerender();
    });
  }

  /* ---------------- 2-Minute Temporary Undo & Snapshot Vault Drawer ---------------- */
  function openUndoDrawer() {
    var Store = global.DeskStore;
    var body =
      '<div class="stack-md">' +
        '<div class="row-between" style="gap:10px;padding-bottom:10px;border-bottom:1px solid var(--divider);">' +
          '<p class="panel__desc" style="margin:0;">删除、批量导入或恢复备份前的数据会在此暂存 <strong>2 分钟</strong>，过期自动清理；也可手动暂存当前快照。</p>' +
        '</div>' +
        '<div class="row-between" style="gap:8px;">' +
          '<button type="button" class="btn btn--sm btn--primary" id="undo-save-now">' + icon('plus', 13) + '<span>暂存当前快照</span></button>' +
          '<button type="button" class="btn btn--sm btn--ghost" id="undo-clear-all">清空暂存</button>' +
        '</div>' +
        '<div id="undo-list-host" class="undo-list"></div>' +
      '</div>';

    var drawer = openDrawer({
      title: '临时数据 · 2 分钟撤回',
      body: body,
      footer: '<button type="button" class="btn" data-close-modal>关闭</button>'
    });
    if (!drawer) return;

    var listHost = drawer.querySelector('#undo-list-host');
    var clearBtn = drawer.querySelector('#undo-clear-all');

    function renderEntries() {
      var entries = Store.getUndoEntries();
      if (clearBtn) clearBtn.disabled = !entries.length;
      if (!entries.length) {
        listHost.innerHTML = emptyState({
          title: '暂无可撤回的临时数据',
          desc: '执行删除、导入或点击上方「暂存当前快照」后，可在 2 分钟内随时撤回。'
        });
        return;
      }
      listHost.innerHTML = entries.map(function (entry) {
        var timeStr = formatRemaining(entry.remainingMs);
        var clock = new Date(entry.createdAt);
        var createdText = String(clock.getHours()).padStart(2, '0') + ':' + String(clock.getMinutes()).padStart(2, '0') + ':' + String(clock.getSeconds()).padStart(2, '0');
        var urgent = entry.remainingMs < 30000 ? ' is-urgent' : '';
        return (
          '<div class="undo-item">' +
            '<div class="undo-item__main">' +
              '<div class="undo-item__title">' + esc(entry.label) + '</div>' +
              '<div class="undo-item__meta">' +
                '<span class="mono">' + createdText + '</span>' +
                '<span class="meta-sep">·</span>' +
                '<span class="undo-item__timer mono' + urgent + '" data-undo-exp="' + entry.expiresAt + '">剩 ' + timeStr + '</span>' +
              '</div>' +
            '</div>' +
            '<button type="button" class="btn btn--sm" data-restore-undo="' + esc(entry.id) + '">' + icon('undo', 12) + '<span>撤回</span></button>' +
          '</div>'
        );
      }).join('');

      listHost.querySelectorAll('[data-restore-undo]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var res = Store.restoreUndo(btn.getAttribute('data-restore-undo'));
          if (res.ok) {
            closeModal();
            global.DeskApp.rerender();
            toast('已撤回「' + res.label + '」', 'success');
          } else {
            toast(res.error || '撤回失败', 'error');
            renderEntries();
          }
        });
      });
    }

    renderEntries();

    var saveNowBtn = drawer.querySelector('#undo-save-now');
    if (saveNowBtn) {
      saveNowBtn.addEventListener('click', function () {
        var now = new Date();
        var stamp = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0') + ':' + String(now.getSeconds()).padStart(2, '0');
        Store.saveTempSnapshot('手动暂存快照 ' + stamp);
        renderEntries();
        toast('已暂存当前数据快照（2 分钟内可撤回）', 'success');
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        Store.clearUndo();
        renderEntries();
      });
    }

    if (undoDrawerTimer) clearInterval(undoDrawerTimer);
    undoDrawerTimer = setInterval(function () {
      var timers = drawer.querySelectorAll('[data-undo-exp]');
      if (!timers.length) {
        if (!Store.getUndoEntries().length) return;
        renderEntries();
        return;
      }
      var now = Date.now();
      var anyExpired = false;
      timers.forEach(function (el) {
        var exp = Number(el.getAttribute('data-undo-exp'));
        var left = exp - now;
        if (left <= 0) {
          anyExpired = true;
        } else {
          el.textContent = '剩 ' + formatRemaining(left);
          el.classList.toggle('is-urgent', left < 30000);
        }
      });
      if (anyExpired) renderEntries();
    }, 1000);
  }

  /* ---------------- Spotlight Command Palette (⌘K) ---------------- */
  function openSpotlight() {
    var Store = global.DeskStore;
    var root = document.getElementById('modal-root');
    if (!root) return;
    root.classList.remove('is-drawer');
    root.classList.add('is-palette', 'is-open');
    root.setAttribute('aria-hidden', 'false');

    root.innerHTML =
      '<div class="modal-scrim" data-close-modal></div>' +
      '<div class="spotlight" role="dialog" aria-modal="true" aria-label="快速搜索与操作">' +
        '<div class="spotlight__input-row">' +
          icon('search', 16) +
          '<input id="spotlight-input" class="spotlight__input" type="text" placeholder="搜索页面、组类别、数据或快捷操作…" autocomplete="off" />' +
          '<span class="kbd">ESC</span>' +
        '</div>' +
        '<div id="spotlight-list" class="spotlight__list"></div>' +
      '</div>';

    root.querySelectorAll('[data-close-modal]').forEach(function (el) {
      el.addEventListener('click', closeModal);
    });

    var input = root.querySelector('#spotlight-input');
    var listEl = root.querySelector('#spotlight-list');

    function buildItems(q) {
      var st = Store.getState();
      var needle = String(q || '').trim().toLowerCase();
      var groups = [];

      var actions = [
        { title: '新增数据记录', sub: '手动录入', run: function () { openRecordModal(); } },
        { title: '新建 Markdown 文档', sub: '文档笔记', run: function () { if (global.DeskViews.createNewDoc) global.DeskViews.createNewDoc('md'); else global.DeskApp.navigate('docs'); } },
        { title: '新建组类别', sub: '创建分类', run: function () { openGroupModal(); } },
        { title: '新增外部 API 对接口', sub: '接入数据', run: function () { global.DeskApp.navigate('apis'); setTimeout(function () { if (global.DeskViews.openConnectorModal) global.DeskViews.openConnectorModal(null); }, 40); } },
        { title: '切换深色 / 浅色外观', sub: '主题', run: function () { Store.toggleTheme(); global.DeskApp.rerender(); } }
      ].filter(function (a) { return !needle || (a.title + ' ' + a.sub).toLowerCase().indexOf(needle) !== -1; });
      if (actions.length) groups.push({ label: '快捷操作', items: actions });

      var pages = [
        { title: '总览', sub: '具体数据总表', run: function () { global.DeskApp.navigate('overview'); } },
        { title: '对比图表', sub: '产品 Markdown 矩阵转 Spot 点图', run: function () { global.DeskApp.navigate('compare'); } },
        { title: '全部数据', sub: '表格与快速录入', run: function () { global.DeskApp.navigate('records'); } },
        { title: '文档笔记', sub: 'TXT / Markdown 与 API 拉取', run: function () { global.DeskApp.navigate('docs'); } },
        { title: '组类别管理', sub: '自定义分类', run: function () { global.DeskApp.navigate('groups'); } },
        { title: 'API 接口对接', sub: '外部数据与字段映射', run: function () { global.DeskApp.navigate('apis'); } },
        { title: '数据洞察', sub: '图表分析', run: function () { global.DeskApp.navigate('analytics'); } },
        { title: '偏好设置', sub: '主题、玻璃质感与备份', run: function () { global.DeskApp.navigate('settings'); } }
      ].filter(function (p) { return !needle || (p.title + ' ' + p.sub).toLowerCase().indexOf(needle) !== -1; });
      if (pages.length) groups.push({ label: '导航', items: pages });

      var grpItems = st.groups.filter(function (g) {
        return !needle || g.name.toLowerCase().indexOf(needle) !== -1;
      }).map(function (g) {
        return {
          title: g.name,
          sub: '组类别',
          run: function () { global.DeskApp.navigate('group:' + g.id); }
        };
      });
      if (grpItems.length) groups.push({ label: '组类别', items: grpItems });

      if (needle) {
        var docItems = (st.documents || []).filter(function (d) {
          return ((d.title || '') + ' ' + (d.content || '')).toLowerCase().indexOf(needle) !== -1;
        }).slice(0, 5).map(function (d) {
          return {
            title: d.title || '未命名文档',
            sub: d.format === 'txt' ? 'TXT 文档' : 'Markdown',
            run: function () { global.DeskApp.navigate('docs/' + encodeURIComponent(d.id)); }
          };
        });
        if (docItems.length) groups.push({ label: '匹配的文档', items: docItems });

        var recItems = st.records.filter(function (r) {
          return (r.title + ' ' + (r.note || '')).toLowerCase().indexOf(needle) !== -1;
        }).slice(0, 6).map(function (r) {
          var g = Store.getGroup(r.groupId);
          return {
            title: r.title,
            sub: (g ? g.name + ' · ' : '') + formatNumber(r.value) + (r.unit ? ' ' + r.unit : ''),
            run: function () { openRecordInspector(r.id); }
          };
        });
        if (recItems.length) groups.push({ label: '匹配的数据', items: recItems });
      }

      return groups;
    }

    function renderList() {
      var groups = buildItems(input.value);
      var flat = [];
      if (!groups.length) {
        listEl.innerHTML = '<div class="empty-state" style="padding:24px;"><div class="empty-state__desc">没有找到匹配的结果</div></div>';
        return;
      }
      listEl.innerHTML = groups.map(function (grp) {
        var rows = grp.items.map(function (item) {
          var idx = flat.length;
          flat.push(item);
          return '<button type="button" class="spotlight__item" data-sp-idx="' + idx + '">' +
            '<span class="truncate">' + esc(item.title) + '</span>' +
            '<span class="spotlight__item-sub nowrap">' + esc(item.sub) + '</span>' +
          '</button>';
        }).join('');
        return '<div class="spotlight__section">' + esc(grp.label) + '</div>' + rows;
      }).join('');

      listEl.querySelectorAll('[data-sp-idx]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var item = flat[Number(btn.getAttribute('data-sp-idx'))];
          closeModal();
          if (item && item.run) item.run();
        });
      });
    }

    renderList();
    input.addEventListener('input', renderList);
    setTimeout(function () { input.focus(); }, 20);
  }

  /* ---------------- Chrome Renderers (Sidebar & Toolbar) ---------------- */
  function renderSidebar(route) {
    var Store = global.DeskStore;
    var st = Store.getState();
    var isDark = document.documentElement.classList.contains('dark');
    var totalRecords = st.records.length;

    var mainNav = [
      { id: 'overview', label: '总览', icon: 'overview' },
      { id: 'compare', label: '对比图表', icon: 'spot', count: (st.comparisons || []).length },
      { id: 'records', label: '全部数据', icon: 'table', count: totalRecords }
    ];

    var otherNav = [
      { id: 'docs', label: '文档笔记', icon: 'doc', count: (st.documents || []).length },
      { id: 'groups', label: '组类别', icon: 'folder', count: st.groups.length },
      { id: 'apis', label: 'API 接口', icon: 'api', count: st.connectors.length },
      { id: 'analytics', label: '数据洞察', icon: 'chart' }
    ];

    var isOtherRoute = (
      route === 'docs' ||
      route.indexOf('doc:') === 0 ||
      route === 'groups' ||
      route.indexOf('group:') === 0 ||
      route === 'apis' ||
      route === 'analytics'
    );
    var otherExpanded = !!st.settings.otherExpanded || isOtherRoute;

    function renderNavItem(item) {
      var active = (route === item.id || (item.id === 'docs' && route.indexOf('doc:') === 0)) ? ' is-active' : '';
      var count = item.count !== undefined ? '<span class="nav-item__count">' + item.count + '</span>' : '';
      return '<a href="#/' + esc(item.id) + '" class="nav-item' + active + '" data-nav-link title="' + esc(item.label) + '">' +
        '<span class="nav-item__left">' + icon(item.icon, 15) + '<span class="nav-item__label">' + esc(item.label) + '</span></span>' +
        count +
      '</a>';
    }

    var mainNavHtml = mainNav.map(renderNavItem).join('');
    var otherNavHtml = otherNav.map(renderNavItem).join('');

    var groupNavHtml = st.groups.map(function (g) {
      var cnt = st.records.filter(function (r) { return r.groupId === g.id; }).length;
      var active = route === ('group:' + g.id) ? ' is-active' : '';
      return '<a href="#/group/' + esc(g.id) + '" class="nav-item nav-item--sub' + active + '" data-nav-link title="' + esc(g.name) + '">' +
        '<span class="nav-item__left">' +
          '<span class="group-swatch" style="background:' + Store.getGroupColorHex(g.color) + ';" aria-hidden="true"></span>' +
          '<span class="nav-item__label">' + esc(g.name) + '</span>' +
        '</span>' +
        '<span class="nav-item__count">' + cnt + '</span>' +
      '</a>';
    }).join('');

    return (
      '<div class="mac-sidebar">' +
        '<div class="sidebar-chrome">' +
          '<div class="traffic-lights" aria-label="窗口控制">' +
            '<button type="button" class="traffic-dot traffic-dot--red" data-win-home aria-label="返回总览" title="返回总览"></button>' +
            '<button type="button" class="traffic-dot traffic-dot--yellow" data-win-density aria-label="切换紧凑/舒适密度" title="切换密度"></button>' +
            '<button type="button" class="traffic-dot traffic-dot--green" data-win-fullscreen aria-label="切换全屏" title="切换全屏"></button>' +
          '</div>' +
          '<button type="button" class="icon-btn" data-toggle-sidebar aria-label="折叠或展开侧边栏" title="折叠侧边栏 ([)">' +
            icon('sidebar', 15) +
          '</button>' +
        '</div>' +

        '<div class="sidebar-brand">' +
          '<span class="sidebar-brand__name">' + esc(st.settings.workspaceName || '个人数据工作台') + '</span>' +
        '</div>' +

        '<button type="button" class="sidebar-search-btn" data-open-spotlight aria-label="快速搜索 (⌘K)">' +
          '<span class="sidebar-search-btn__left">' + icon('search', 13) + '<span class="sidebar-search-btn__text">快速搜索</span></span>' +
          '<span class="kbd">⌘K</span>' +
        '</button>' +

        '<nav class="sidebar-scroll" aria-label="主导航">' +
          '<div class="sidebar-group">' +
            '<div class="sidebar-group__head"><span class="sidebar-group__label">工作台</span></div>' +
            mainNavHtml +
          '</div>' +

          '<div class="sidebar-group sidebar-group--other' + (otherExpanded ? ' is-open' : ' is-folded') + '" data-other-section>' +
            '<div class="sidebar-group__head">' +
              '<button type="button" class="sidebar-group__toggle" data-toggle-other aria-expanded="' + (otherExpanded ? 'true' : 'false') + '" aria-controls="sidebar-other-body">' +
                '<span class="sidebar-group__chevron" aria-hidden="true">' + icon('chevronRight', 12) + '</span>' +
                '<span class="sidebar-group__label">其他</span>' +
                (!otherExpanded ? '<span class="sidebar-group__meta">' + otherNav.length + '</span>' : '') +
              '</button>' +
              '<button type="button" class="sidebar-group__add" data-quick-add-group aria-label="新建组类别" title="新建组类别">' + icon('plus', 13) + '</button>' +
            '</div>' +
            '<div class="sidebar-group__body" id="sidebar-other-body"' + (otherExpanded ? '' : ' hidden') + '>' +
              otherNavHtml +
              (groupNavHtml
                ? '<div class="sidebar-subhead"><span class="sidebar-subhead__label">已建分组</span></div>' + groupNavHtml
                : '') +
            '</div>' +
          '</div>' +

          '<div class="sidebar-group">' +
            '<div class="sidebar-group__head"><span class="sidebar-group__label">系统</span></div>' +
            '<a href="#/settings" class="nav-item' + (route === 'settings' ? ' is-active' : '') + '" data-nav-link title="偏好设置">' +
              '<span class="nav-item__left">' + icon('settings', 15) + '<span class="nav-item__label">偏好设置</span></span>' +
            '</a>' +
          '</div>' +
        '</nav>' +

        '<div class="sidebar-footer">' +
          '<button type="button" class="theme-switch-btn" data-toggle-theme aria-label="' + (isDark ? '切换为浅色外观' : '切换为深色外观') + '">' +
            icon(isDark ? 'sun' : 'moon', 14) +
            '<span class="theme-switch-btn__text">' + (isDark ? '浅色模式' : '深色模式') + '</span>' +
          '</button>' +
          '<button type="button" class="icon-btn sidebar-footer__secondary" data-open-settings aria-label="打开偏好设置" title="偏好设置">' +
            icon('settings', 14) +
          '</button>' +
        '</div>' +
      '</div>'
    );
  }

  function getRouteLabel(route) {
    var Store = global.DeskStore;
    if (route === 'overview') return '总览';
    if (route === 'compare') return '对比图表';
    if (route === 'records') return '全部数据';
    if (route === 'docs') return '文档笔记';
    if (route === 'groups') return '组类别';
    if (route === 'apis') return 'API 接口';
    if (route === 'analytics') return '数据洞察';
    if (route === 'settings') return '偏好设置';
    if (route.indexOf('doc:') === 0) {
      var doc = Store.getDocument ? Store.getDocument(route.slice(4)) : null;
      return doc && doc.title ? doc.title : '文档笔记';
    }
    if (route.indexOf('group:') === 0) {
      var g = Store.getGroup(route.slice(6));
      return g ? g.name : '组类别';
    }
    return '总览';
  }

  function renderToolbar(route) {
    var st = global.DeskStore.getState();
    var currentLabel = getRouteLabel(route);
    var groupId = route.indexOf('group:') === 0 ? route.slice(6) : '';
    var isDocs = route === 'docs' || route.indexOf('doc:') === 0;
    var cmpAtLimit = (st.comparisons || []).length >= (global.DeskStore.MAX_COMPARISONS || 10);
    var primaryBtn = route === 'apis'
      ? '<button type="button" class="btn btn--primary" data-toolbar-add-api>' + icon('plus', 14) + '<span>新增接口</span></button>'
      : (route === 'groups'
        ? '<button type="button" class="btn btn--primary" data-toolbar-add-group>' + icon('plus', 14) + '<span>新建组类别</span></button>'
        : (route === 'compare'
          ? '<button type="button" class="btn btn--primary" data-toolbar-add-compare' + (cmpAtLimit ? ' disabled title="已达上限 10 个，请先删除一个"' : '') + '>' + icon('plus', 14) + '<span>新建对比</span></button>'
          : (isDocs
            ? '<button type="button" class="btn btn--primary" data-toolbar-add-doc>' + icon('plus', 14) + '<span>新建 Markdown</span></button>'
            : '<button type="button" class="btn btn--primary" data-toolbar-add-record="' + esc(groupId) + '">' + icon('plus', 14) + '<span>新增数据</span></button>')));

    var undoCount = global.DeskStore.getUndoEntries ? global.DeskStore.getUndoEntries().length : 0;
    var undoBtnHtml =
      '<button type="button" class="btn btn--ghost toolbar-undo-btn' + (undoCount > 0 ? ' has-items' : '') + '" data-open-undo aria-label="临时撤回记录（2 分钟内有效）" title="临时数据 / 2 分钟撤回（⌘Z）">' +
        icon('undo', 14) +
        '<span class="toolbar-undo-btn__label">暂存撤回</span>' +
        '<span class="toolbar-undo-btn__badge tabular" data-undo-badge' + (undoCount > 0 ? '' : ' hidden') + '>' + undoCount + '</span>' +
      '</button>';

    return (
      '<div class="toolbar-left">' +
        '<button type="button" class="icon-btn mobile-menu-btn" data-open-mobile-nav aria-label="打开导航菜单">' + icon('menu', 16) + '</button>' +
        '<div class="toolbar-breadcrumb">' +
          '<span class="toolbar-breadcrumb__root">' + esc(st.settings.workspaceName || '个人数据工作台') + '</span>' +
          '<span class="toolbar-breadcrumb__sep" aria-hidden="true">/</span>' +
          '<span class="toolbar-breadcrumb__current">' + esc(currentLabel) + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="toolbar-actions">' +
        undoBtnHtml +
        primaryBtn +
      '</div>'
    );
  }

  function emptyState(opts) {
    return (
      '<div class="empty-state">' +
        '<div class="empty-state__title">' + esc(opts.title || '暂无数据') + '</div>' +
        '<div class="empty-state__desc">' + esc(opts.desc || '') + '</div>' +
        (opts.actionHtml || '') +
      '</div>'
    );
  }

  global.DeskUI = {
    esc: esc,
    icon: icon,
    formatNumber: formatNumber,
    formatTimeShort: formatTimeShort,
    stateClass: stateClass,
    toast: toast,
    copyText: copyText,
    downloadFile: downloadFile,
    openModal: openModal,
    openDrawer: openDrawer,
    closeModal: closeModal,
    openConfirm: openConfirm,
    openGroupModal: openGroupModal,
    openRecordModal: openRecordModal,
    openRecordInspector: openRecordInspector,
    openUndoDrawer: openUndoDrawer,
    openSpotlight: openSpotlight,
    renderSidebar: renderSidebar,
    renderToolbar: renderToolbar,
    getRouteLabel: getRouteLabel,
    emptyState: emptyState
  };

  global.DeskViews = global.DeskViews || {};
})(window);
