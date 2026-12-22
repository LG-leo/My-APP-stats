/* ==========================================================================
   TXT / Markdown Document Studio (#/docs)
   Local .txt / .md upload · Live split preview · Auto-save · Safe Markdown
   1-click "Extract lines to Records" & "Pull from API Connector into Doc"
   ========================================================================== */

(function (global) {
  'use strict';

  var docViewState = {
    activeDocId: null,
    filter: 'all', // all | md | txt | api
    search: '',
    mode: 'split'  // edit | split | preview
  };

  var saveTimer = null;

  function renderDocs(container, routeDocId) {
    var Store = global.DeskStore;
    var UI = global.DeskUI;
    var Engine = global.DeskDataEngine;
    var st = Store.getState();

    if (routeDocId && Store.getDocument(routeDocId)) {
      docViewState.activeDocId = routeDocId;
    }

    var needle = docViewState.search.trim().toLowerCase();
    var filtered = (st.documents || []).filter(function (d) {
      if (docViewState.filter === 'md' && d.format !== 'md') return false;
      if (docViewState.filter === 'txt' && d.format !== 'txt') return false;
      if (docViewState.filter === 'api' && d.source !== 'api') return false;
      if (needle) {
        var hay = (d.title + ' ' + d.content).toLowerCase();
        if (hay.indexOf(needle) === -1) return false;
      }
      return true;
    });

    var activeDoc = filtered.find(function (d) { return d.id === docViewState.activeDocId; })
      || (docViewState.activeDocId ? Store.getDocument(docViewState.activeDocId) : null)
      || filtered[0]
      || st.documents[0]
      || null;
    if (activeDoc) docViewState.activeDocId = activeDoc.id;

    var listHtml = filtered.length
      ? filtered.map(function (d) {
          var snippet = String(d.content || '').replace(/[#*>`\[\]_]/g, '').replace(/\s+/g, ' ').trim().slice(0, 42) || '空白文档';
          var isAct = activeDoc && activeDoc.id === d.id;
          var kind = d.source === 'api' ? 'API' : (d.format === 'txt' ? 'TXT' : 'MD');
          return (
            '<button type="button" class="doc-item' + (isAct ? ' is-active' : '') + '" data-pick-doc="' + UI.esc(d.id) + '">' +
              '<span class="doc-item__title">' + UI.esc(d.title || '未命名文档') + '</span>' +
              '<span class="doc-item__snippet">' + UI.esc(snippet) + '</span>' +
              '<span class="doc-item__meta">' +
                '<span>' + kind + '</span>' +
                '<span aria-hidden="true">·</span>' +
                '<span>' + UI.esc(UI.formatTimeShort(d.updatedAt)) + '</span>' +
              '</span>' +
            '</button>'
          );
        }).join('')
      : '<div class="empty-state" style="padding:26px 12px;"><div class="empty-state__desc">暂无匹配文档</div></div>';

    var groupOpts = st.groups.map(function (g) {
      return '<option value="' + UI.esc(g.id) + '"' + (activeDoc && activeDoc.groupId === g.id ? ' selected' : '') + '>' + UI.esc(g.name) + '</option>';
    }).join('');

    var isMd = activeDoc && activeDoc.format === 'md';
    var effectiveMode = isMd ? docViewState.mode : 'edit';

    var editorHtml = activeDoc
      ? '<section class="panel doc-editor-panel">' +
          '<div class="doc-editor-head">' +
            '<input id="doc-title-input" class="doc-title-input" type="text" value="' + UI.esc(activeDoc.title) + '" placeholder="输入文档标题…" aria-label="文档标题" />' +
            '<div class="row-between" style="gap:8px;flex-wrap:wrap;">' +
              '<div class="row-wrap" style="gap:8px;">' +
                '<div class="segmented" role="group" aria-label="文档格式">' +
                  '<button type="button" class="segmented__btn' + (activeDoc.format === 'md' ? ' is-active' : '') + '" data-doc-fmt="md">Markdown</button>' +
                  '<button type="button" class="segmented__btn' + (activeDoc.format === 'txt' ? ' is-active' : '') + '" data-doc-fmt="txt">TXT 纯文本</button>' +
                '</div>' +
                '<select id="doc-grp-select" class="select select--sm" style="width:auto;" aria-label="关联组类别">' +
                  (groupOpts || '<option value="">无组类别</option>') +
                '</select>' +
              '</div>' +
              '<div class="row-wrap" style="gap:6px;">' +
                (isMd
                  ? '<div class="segmented" role="group" aria-label="编辑器视图">' +
                      '<button type="button" class="segmented__btn' + (docViewState.mode === 'edit' ? ' is-active' : '') + '" data-doc-mode="edit">编辑</button>' +
                      '<button type="button" class="segmented__btn' + (docViewState.mode === 'split' ? ' is-active' : '') + '" data-doc-mode="split">分栏</button>' +
                      '<button type="button" class="segmented__btn' + (docViewState.mode === 'preview' ? ' is-active' : '') + '" data-doc-mode="preview">预览</button>' +
                    '</div>'
                  : '') +
                '<button type="button" class="btn btn--sm" id="doc-pull-api">' + UI.icon('api', 13) + '<span>从 API 拉取</span></button>' +
                '<button type="button" class="btn btn--sm btn--primary" id="doc-extract-recs">提取为数据</button>' +
              '</div>' +
            '</div>' +
          '</div>' +

          (isMd && effectiveMode !== 'preview'
            ? '<div class="md-toolbar" role="toolbar" aria-label="Markdown 格式工具栏">' +
                '<button type="button" class="md-tool-btn" data-md-ins="h2" title="二级标题">H2</button>' +
                '<button type="button" class="md-tool-btn" data-md-ins="bold" title="加粗">B</button>' +
                '<button type="button" class="md-tool-btn" data-md-ins="italic" title="斜体">I</button>' +
                '<button type="button" class="md-tool-btn" data-md-ins="code" title="行内代码">代码</button>' +
                '<span class="md-tool-sep"></span>' +
                '<button type="button" class="md-tool-btn" data-md-ins="list" title="无序列表">列表</button>' +
                '<button type="button" class="md-tool-btn" data-md-ins="check" title="待办清单">待办</button>' +
                '<button type="button" class="md-tool-btn" data-md-ins="quote" title="引用块">引用</button>' +
                '<button type="button" class="md-tool-btn" data-md-ins="table" title="插入表格">表格</button>' +
                '<button type="button" class="md-tool-btn" data-md-ins="codeblock" title="代码块">```</button>' +
                '<button type="button" class="md-tool-btn" data-md-ins="link" title="插入链接">链接</button>' +
              '</div>'
            : '') +

          '<div class="doc-workspace doc-workspace--' + effectiveMode + '">' +
            (effectiveMode !== 'preview'
              ? '<textarea id="doc-content-area" class="doc-textarea' + (isMd ? '' : ' doc-textarea--txt') + '" placeholder="' + (isMd ? '开始输入 Markdown 内容…支持 # 标题、- [ ] 待办、| 表格 |、``` 代码块' : '开始输入纯文本 (TXT) 内容…例如：咖啡: 32 元') + '" aria-label="文档正文">' + UI.esc(activeDoc.content) + '</textarea>'
              : '') +
            (isMd && effectiveMode !== 'edit'
              ? '<article id="doc-md-preview" class="md-preview">' + Engine.renderMarkdownSafe(activeDoc.content) + '</article>'
              : '') +
          '</div>' +

          '<div class="doc-footer">' +
            '<div class="row-wrap" style="gap:10px;">' +
              '<span id="doc-save-state">已自动保存在本地</span>' +
              '<span aria-hidden="true">·</span>' +
              '<span id="doc-char-count" class="tabular">' + activeDoc.content.length + ' 字</span>' +
              (activeDoc.source === 'api' && activeDoc.connectorName
                ? '<span aria-hidden="true">·</span><span class="source-text--api">来源 API：' + UI.esc(activeDoc.connectorName) + '</span>'
                : '') +
            '</div>' +
            '<div class="row-wrap" style="gap:6px;">' +
              '<button type="button" class="btn btn--sm btn--ghost" id="doc-copy-btn">' + UI.icon('copy', 13) + '<span>复制</span></button>' +
              '<button type="button" class="btn btn--sm btn--ghost" id="doc-export-btn">' + UI.icon('download', 13) + '<span>导出 .' + activeDoc.format + '</span></button>' +
              '<button type="button" class="btn btn--sm btn--ghost" id="doc-delete-btn" style="color:var(--state-red);">删除</button>' +
            '</div>' +
          '</div>' +
        '</section>'
      : '<section class="panel">' + UI.emptyState({
          title: '还没有文档笔记',
          desc: '新建一篇 Markdown 或 TXT 文档，也可以导入本地文件或从 API 一键拉取快照。',
          actionHtml: '<button type="button" class="btn btn--primary" data-create-md>新建 Markdown</button>'
        }) + '</section>';

    container.innerHTML =
      '<div class="page-head">' +
        '<div class="page-head__titles">' +
          '<h1 class="page-title">文档笔记</h1>' +
          '<p class="page-subtitle">支持 Markdown / TXT 实时编辑与预览，可导入本地文件、拉取 API 响应，或一键提取为结构化数据。</p>' +
        '</div>' +
        '<div class="row-wrap">' +
          '<label class="btn" style="cursor:pointer;">' + UI.icon('upload', 14) + '<span>导入 .md / .txt</span><input id="doc-upload-input" type="file" accept=".md,.markdown,.txt,text/plain,text/markdown" hidden /></label>' +
          '<button type="button" class="btn" data-create-txt>' + UI.icon('plus', 14) + '<span>新建 TXT</span></button>' +
        '</div>' +
      '</div>' +

      '<div class="doc-studio">' +
        '<section class="panel doc-list-panel" aria-label="文档列表">' +
          '<div class="panel__head" style="padding:10px 12px;gap:8px;">' +
            '<div class="search-wrap" style="width:100%;">' +
              '<span class="search-wrap__icon">' + UI.icon('search', 13) + '</span>' +
              '<input id="doc-search" class="input input--sm" type="search" placeholder="搜索文档…" value="' + UI.esc(docViewState.search) + '" />' +
            '</div>' +
            '<div class="segmented" style="width:100%;justify-content:space-between;" role="tablist">' +
              '<button type="button" class="segmented__btn' + (docViewState.filter === 'all' ? ' is-active' : '') + '" style="flex:1;" data-doc-filter="all">全部</button>' +
              '<button type="button" class="segmented__btn' + (docViewState.filter === 'md' ? ' is-active' : '') + '" style="flex:1;" data-doc-filter="md">MD</button>' +
              '<button type="button" class="segmented__btn' + (docViewState.filter === 'txt' ? ' is-active' : '') + '" style="flex:1;" data-doc-filter="txt">TXT</button>' +
              '<button type="button" class="segmented__btn' + (docViewState.filter === 'api' ? ' is-active' : '') + '" style="flex:1;" data-doc-filter="api">API</button>' +
            '</div>' +
          '</div>' +
          '<div class="doc-list-scroll">' + listHtml + '</div>' +
        '</section>' +
        editorHtml +
      '</div>';

    /* Create MD / TXT */
    container.querySelectorAll('[data-create-md]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var d = Store.addDocument({ title: '未命名 Markdown', format: 'md', content: '# 新笔记\n\n- [ ] 在这里输入内容…\n' });
        docViewState.activeDocId = d.id;
        docViewState.filter = 'all';
        renderDocs(container);
      });
    });

    container.querySelectorAll('[data-create-txt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var d = Store.addDocument({ title: '未命名文本', format: 'txt', content: '' });
        docViewState.activeDocId = d.id;
        docViewState.filter = 'all';
        renderDocs(container);
      });
    });

    /* Upload local .md / .txt */
    var upInput = container.querySelector('#doc-upload-input');
    if (upInput) {
      upInput.addEventListener('change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          var isTxt = /\.txt$/i.test(file.name);
          var title = file.name.replace(/\.(md|markdown|txt)$/i, '');
          var doc = Store.addDocument({
            title: title,
            format: isTxt ? 'txt' : 'md',
            content: String(reader.result || '')
          });
          docViewState.activeDocId = doc.id;
          docViewState.filter = 'all';
          UI.toast('已导入文档「' + doc.title + '」', 'success');
          global.DeskApp.rerender();
        };
        reader.readAsText(file);
      });
    }

    /* Search & Filter */
    var searchEl = container.querySelector('#doc-search');
    if (searchEl) {
      searchEl.addEventListener('input', function () {
        var pos = searchEl.selectionStart;
        docViewState.search = searchEl.value;
        renderDocs(container);
        var ref = container.querySelector('#doc-search');
        if (ref) { ref.focus(); try { ref.setSelectionRange(pos, pos); } catch (e) {} }
      });
    }

    container.querySelectorAll('[data-doc-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        docViewState.filter = btn.getAttribute('data-doc-filter');
        renderDocs(container);
      });
    });

    container.querySelectorAll('[data-pick-doc]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        docViewState.activeDocId = btn.getAttribute('data-pick-doc');
        renderDocs(container);
      });
    });

    if (!activeDoc) return;

    /* Editor live auto-save */
    var titleInput = container.querySelector('#doc-title-input');
    var textarea = container.querySelector('#doc-content-area');
    var previewEl = container.querySelector('#doc-md-preview');
    var saveStateEl = container.querySelector('#doc-save-state');
    var charCountEl = container.querySelector('#doc-char-count');

    function scheduleSave() {
      if (saveStateEl) saveStateEl.textContent = '保存中…';
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(function () {
        Store.updateDocument(activeDoc.id, {
          title: titleInput ? titleInput.value : activeDoc.title,
          content: textarea ? textarea.value : activeDoc.content
        });
        if (saveStateEl) saveStateEl.textContent = '已自动保存在本地';
        var itemTitle = container.querySelector('[data-pick-doc="' + activeDoc.id + '"] .doc-item__title');
        if (itemTitle && titleInput) itemTitle.textContent = titleInput.value || '未命名文档';
      }, 220);
    }

    if (titleInput) titleInput.addEventListener('input', scheduleSave);
    if (textarea) {
      textarea.addEventListener('input', function () {
        if (previewEl) previewEl.innerHTML = Engine.renderMarkdownSafe(textarea.value);
        if (charCountEl) charCountEl.textContent = textarea.value.length + ' 字';
        scheduleSave();
      });
    }

    /* Format & View Mode */
    container.querySelectorAll('[data-doc-fmt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var fmt = btn.getAttribute('data-doc-fmt');
        Store.updateDocument(activeDoc.id, {
          title: titleInput ? titleInput.value : activeDoc.title,
          content: textarea ? textarea.value : activeDoc.content,
          format: fmt
        });
        renderDocs(container);
      });
    });

    container.querySelectorAll('[data-doc-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (textarea) Store.updateDocument(activeDoc.id, { content: textarea.value, title: titleInput ? titleInput.value : activeDoc.title });
        docViewState.mode = btn.getAttribute('data-doc-mode');
        renderDocs(container);
      });
    });

    var grpSel = container.querySelector('#doc-grp-select');
    if (grpSel) {
      grpSel.addEventListener('change', function () {
        Store.updateDocument(activeDoc.id, { groupId: grpSel.value });
        UI.toast('已更新关联组类别');
      });
    }

    /* Markdown formatting toolbar */
    container.querySelectorAll('[data-md-ins]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!textarea) return;
        var kind = btn.getAttribute('data-md-ins');
        var start = textarea.selectionStart;
        var end = textarea.selectionEnd;
        var sel = textarea.value.slice(start, end) || '文本';
        var snippet = sel;
        if (kind === 'h2') snippet = '\n## ' + sel + '\n';
        else if (kind === 'bold') snippet = '**' + sel + '**';
        else if (kind === 'italic') snippet = '*' + sel + '*';
        else if (kind === 'code') snippet = '`' + sel + '`';
        else if (kind === 'list') snippet = '\n- ' + sel;
        else if (kind === 'check') snippet = '\n- [ ] ' + sel;
        else if (kind === 'quote') snippet = '\n> ' + sel;
        else if (kind === 'table') snippet = '\n| 列一 | 列二 | 数值 |\n| --- | --- | --- |\n| 示例 | 说明 | 100 |\n';
        else if (kind === 'codeblock') snippet = '\n```json\n{\n  "key": "value"\n}\n```\n';
        else if (kind === 'link') snippet = '[' + sel + '](https://example.com)';

        textarea.setRangeText(snippet, start, end, 'end');
        textarea.focus();
        textarea.dispatchEvent(new Event('input'));
      });
    });

    /* Pull API response straight into this document */
    var pullApiBtn = container.querySelector('#doc-pull-api');
    if (pullApiBtn) {
      pullApiBtn.addEventListener('click', function () {
        openPullApiToDocModal(activeDoc.id, function () {
          renderDocs(container);
        });
      });
    }

    /* Extract document lines into structured Records */
    var extractBtn = container.querySelector('#doc-extract-recs');
    if (extractBtn) {
      extractBtn.addEventListener('click', function () {
        var currentText = textarea ? textarea.value : activeDoc.content;
        var grpId = grpSel ? grpSel.value : (st.groups[0] ? st.groups[0].id : '');
        var grp = Store.getGroup(grpId);
        var defaultUnit = grp ? grp.defaultUnit : '';
        var fromTable = Engine.markdownTableToRecords(currentText, grpId, defaultUnit);
        var parsed = fromTable.length ? fromTable : Engine.parseLinesToRecords(currentText, grpId, defaultUnit);
        if (!parsed.length) {
          UI.toast('未识别出 Markdown 表格或可提取行（示例：| 咖啡 | 32 | 元 |）', 'error');
          return;
        }
        var previewRows = parsed.slice(0, 6).map(function (r) {
          return '<tr><td>' + UI.esc(r.title) + '</td><td class="is-num mono">' + UI.esc(UI.formatNumber(r.value)) + ' ' + UI.esc(r.unit) + '</td><td>' + UI.esc(Engine.statusLabel(r.status)) + '</td></tr>';
        }).join('');
        var sheet = UI.openModal({
          title: '从文档提取 ' + parsed.length + ' 条记录',
          body: '<div class="stack-md">' +
            '<p style="font-size:13px;color:var(--text-secondary);">将把以下条目批量写入组类别「<strong>' + UI.esc(grp ? grp.name : '默认组') + '</strong>」，原有文档内容保留不变。</p>' +
            '<div style="border:1px solid var(--divider);border-radius:var(--r-md);overflow:hidden;">' +
              '<table class="data-table"><thead><tr><th>标题</th><th class="is-num">数值</th><th>状态</th></tr></thead><tbody>' + previewRows + '</tbody></table>' +
            '</div>' +
            (parsed.length > 6 ? '<span class="field__hint">仅预览前 6 条，共 ' + parsed.length + ' 条</span>' : '') +
          '</div>',
          footer:
            '<button type="button" class="btn" data-close-modal>取消</button>' +
            '<button type="button" class="btn btn--primary" id="confirm-extract-btn">导入到数据表</button>'
        });
        if (!sheet) return;
        sheet.querySelector('#confirm-extract-btn').addEventListener('click', function () {
          var n = Store.addRecordsBulk(parsed);
          UI.closeModal();
          UI.toast('已提取并导入 ' + n + ' 条数据记录', 'success');
          global.DeskApp.rerender();
        });
      });
    }

    /* Copy / Export / Delete */
    var copyBtn = container.querySelector('#doc-copy-btn');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      UI.copyText(textarea ? textarea.value : activeDoc.content, '已复制文档全文');
    });

    var expBtn = container.querySelector('#doc-export-btn');
    if (expBtn) expBtn.addEventListener('click', function () {
      var safeName = String(activeDoc.title || 'note').replace(/[\\/:*?"<>|]/g, '_');
      UI.downloadFile(safeName + '.' + activeDoc.format, textarea ? textarea.value : activeDoc.content, 'text/plain;charset=utf-8');
      UI.toast('已导出 .' + activeDoc.format + ' 文件', 'success');
    });

    var delBtn = container.querySelector('#doc-delete-btn');
    if (delBtn) delBtn.addEventListener('click', function () {
      UI.openConfirm({
        title: '删除文档',
        message: '确定要删除「' + activeDoc.title + '」吗？',
        confirmLabel: '删除',
        danger: true,
        onConfirm: function () {
          Store.deleteDocument(activeDoc.id);
          docViewState.activeDocId = null;
          UI.toast('已删除文档', 'success');
          global.DeskApp.rerender();
        }
      });
    });
  }

  function openPullApiToDocModal(docId, onDone) {
    var Store = global.DeskStore;
    var UI = global.DeskUI;
    var Engine = global.DeskDataEngine;
    var st = Store.getState();

    var connOpts = st.connectors.map(function (c) {
      return '<option value="' + UI.esc(c.id) + '">' + UI.esc(c.name) + ' (' + UI.esc(c.method) + ')</option>';
    }).join('');

    var sheet = UI.openModal({
      title: '从 API 拉取内容写入文档',
      body: '<div class="stack-md">' +
        (st.connectors.length
          ? '<div class="field">' +
              '<label class="field__label" for="pdoc-conn">选择已配置的 API 对接口</label>' +
              '<select id="pdoc-conn" class="select">' + connOpts + '</select>' +
            '</div>'
          : '') +
        '<div class="field">' +
          '<label class="field__label" for="pdoc-custom-url">或直接填写临时 API 地址（优先使用）</label>' +
          '<input id="pdoc-custom-url" class="input mono" type="url" placeholder="https://api.frankfurter.app/latest?from=CNY&to=USD,EUR" />' +
        '</div>' +
        '<div id="pdoc-status"></div>' +
      '</div>',
      footer:
        '<button type="button" class="btn" data-close-modal>取消</button>' +
        '<button type="button" class="btn btn--primary" id="pdoc-go">拉取并追加</button>'
    });
    if (!sheet) return;

    sheet.querySelector('#pdoc-go').addEventListener('click', async function () {
      var btn = sheet.querySelector('#pdoc-go');
      var statusEl = sheet.querySelector('#pdoc-status');
      var customUrl = sheet.querySelector('#pdoc-custom-url').value.trim();
      var connSel = sheet.querySelector('#pdoc-conn');
      var targetCfg = customUrl
        ? { name: '临时接口', method: 'GET', url: customUrl, headers: [], arrayPath: '' }
        : (connSel ? Store.getConnector(connSel.value) : null);

      if (!targetCfg) {
        statusEl.innerHTML = '<div class="notice notice--warn">请先选择一个接口或输入 API URL。</div>';
        return;
      }

      btn.disabled = true;
      btn.textContent = '拉取中…';
      var res = await Store.fetchExternalJson(targetCfg);
      if (!res.ok) {
        btn.disabled = false;
        btn.textContent = '拉取并追加';
        statusEl.innerHTML = '<div class="notice notice--error">' + UI.esc(res.error) + '</div>';
        return;
      }

      var mdBlock = Engine.formatPayloadAsMarkdown(targetCfg.name + ' 同步结果', targetCfg.url, res.payload, targetCfg.arrayPath);
      var doc = Store.getDocument(docId);
      if (doc) {
        var nextContent = (doc.content ? doc.content + '\n\n---\n\n' : '') + mdBlock;
        Store.updateDocument(doc.id, { content: nextContent, source: 'api', connectorName: targetCfg.name });
      }
      UI.closeModal();
      UI.toast('已拉取 API 内容并写入文档', 'success');
      if (typeof onDone === 'function') onDone();
    });
  }

  global.DeskViews.docs = function (container, docId) { renderDocs(container, docId); };
  global.DeskViews.createNewDoc = function (fmt) {
    var d = global.DeskStore.addDocument({
      title: fmt === 'txt' ? '未命名文本' : '未命名 Markdown',
      format: fmt === 'txt' ? 'txt' : 'md',
      content: fmt === 'txt' ? '' : '# 新文档\n\n'
    });
    docViewState.activeDocId = d.id;
    global.DeskApp.navigate('docs/' + encodeURIComponent(d.id));
  };
})(window);
