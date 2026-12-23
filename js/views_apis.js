/* ==========================================================================
   External API Connectors & Field Mapping View (API 接口对接)
   Real browser fetch() · Header Auth · JSON Array Path · Visual Field Mapper
   Auto-create Groups from API · CORS-safe JSON Paste fallback · cURL helper
   ========================================================================== */

(function (global) {
  'use strict';

  /** 将同步策略代码转换为中文展示文案 */
  function syncModeLabel(mode) {
    if (mode === 'replace') return '替换该接口数据';
    if (mode === 'append') return '追加写入';
    return '增量去重更新';
  }

  /** 渲染 API 接口管理列表、快速测试预设与最近同步日志 */
  function renderApis(container) {
    var Store = global.DeskStore;
    var UI = global.DeskUI;
    var Engine = global.DeskDataEngine;
    var st = Store.getState();

    var connHtml = st.connectors.length
      ? st.connectors.map(function (c) {
          var targetGrp = Store.getGroup(c.defaultGroupId);
          var stClass = c.lastStatus === '已同步'
            ? 'state-text state-text--green'
            : (c.lastStatus === '同步失败' ? 'state-text state-text--red' : 'state-text state-text--muted');
          var groupMeta = c.mapping && c.mapping.group
            ? '组映射：' + c.mapping.group + (c.autoCreateGroups ? '（自动建组）' : '')
            : ('目标组：' + (targetGrp ? targetGrp.name : '默认组'));

          return (
            '<div class="connector-row">' +
              '<div class="connector-row__info">' +
                '<div class="row-wrap" style="gap:8px;">' +
                  '<span class="connector-row__name">' + UI.esc(c.name) + '</span>' +
                  '<span class="meta-sep" aria-hidden="true">·</span>' +
                  '<span class="' + stClass + '">' + UI.esc(c.lastStatus || '待同步') + '</span>' +
                '</div>' +
                '<div class="connector-row__url">' + UI.esc(c.method || 'GET') + ' ' + UI.esc(c.url) + '</div>' +
                '<div class="meta-inline" style="flex-wrap:wrap;padding-top:2px;">' +
                  '<span>' + UI.esc(groupMeta) + '</span>' +
                  '<span class="meta-sep" aria-hidden="true">·</span>' +
                  '<span>' + UI.esc(syncModeLabel(c.syncMode)) + '</span>' +
                  '<span class="meta-sep" aria-hidden="true">·</span>' +
                  '<span>' + (c.useProxy !== false ? '代理去跨域' : '直连') + '</span>' +
                  (c.refreshMinutes > 0 ? '<span class="meta-sep" aria-hidden="true">·</span><span class="state-text state-text--green">每 ' + c.refreshMinutes + ' 分钟自动刷新</span>' : '') +
                  '<span class="meta-sep" aria-hidden="true">·</span>' +
                  '<span>上次 ' + UI.esc(UI.formatTimeShort(c.lastSyncAt)) + '</span>' +
                  (c.lastCount ? '<span class="meta-sep" aria-hidden="true">·</span><span>' + c.lastCount + ' 条</span>' : '') +
                '</div>' +
                (c.lastError ? '<div class="field__error" style="margin-top:3px;">' + UI.esc(c.lastError) + '</div>' : '') +
              '</div>' +
              '<div class="connector-row__actions">' +
                '<button type="button" class="btn btn--sm btn--primary" data-conn-sync="' + UI.esc(c.id) + '">' + UI.icon('sync', 13) + '<span>立即同步</span></button>' +
                '<button type="button" class="btn btn--sm" data-conn-todoc="' + UI.esc(c.id) + '">拉取为文档</button>' +
                '<button type="button" class="btn btn--sm" data-conn-edit="' + UI.esc(c.id) + '">编辑映射</button>' +
                '<button type="button" class="icon-btn" data-conn-curl="' + UI.esc(c.id) + '" aria-label="复制 cURL 命令" title="复制 cURL">' + UI.icon('copy', 14) + '</button>' +
                '<button type="button" class="icon-btn" data-conn-del="' + UI.esc(c.id) + '" aria-label="删除接口 ' + UI.esc(c.name) + '" title="删除">' + UI.icon('trash', 14) + '</button>' +
              '</div>' +
            '</div>'
          );
        }).join('')
      : UI.emptyState({
          title: '尚未配置外部 API 对接口',
          desc: '添加一个 REST API 地址或选择下方公共预设，即可把外部组类别与数据接入工作台。',
          actionHtml: '<button type="button" class="btn btn--primary" data-open-new-api>新增 API 接口</button>'
        });

    var presetsHtml = Store.API_PRESETS.map(function (p) {
      return (
        '<div class="preset-item">' +
          '<div class="stack-xs">' +
            '<div class="preset-item__title">' + UI.esc(p.name) + '</div>' +
            '<div class="preset-item__desc">' + UI.esc(p.desc) + '</div>' +
          '</div>' +
          '<button type="button" class="btn btn--sm" data-use-preset="' + UI.esc(p.id) + '">使用此预设</button>' +
        '</div>'
      );
    }).join('');

    var logsHtml = (st.syncLogs || []).slice(0, 12).map(function (log) {
      return (
        '<tr>' +
          '<td class="cell-meta mono nowrap">' + UI.esc(UI.formatTimeShort(log.timestamp)) + '</td>' +
          '<td class="nowrap" style="font-weight:500;">' + UI.esc(log.connectorName || '接口') + '</td>' +
          '<td class="nowrap"><span class="state-text ' + (log.ok ? 'state-text--green' : 'state-text--red') + '">' + (log.ok ? '成功' : '失败') + '</span></td>' +
          '<td class="cell-meta">' + UI.esc(log.summary || '') + '</td>' +
        '</tr>'
      );
    }).join('');

    container.innerHTML =
      '<div class="page-head">' +
        '<div class="page-head__titles">' +
          '<h1 class="page-title">API 接口对接</h1>' +
          '<p class="page-subtitle">配置外部 API 端口、请求头与字段映射；支持自动建组、增量去重与 CORS 受限时的 JSON 粘贴导入。</p>' +
        '</div>' +
        '<div class="row-wrap">' +
          '<button type="button" class="btn" data-open-json-dock>' + UI.icon('upload', 14) + '<span>粘贴 JSON 导入</span></button>' +
        '</div>' +
      '</div>' +

      '<section class="panel">' +
        '<div class="panel__head">' +
          '<div><h2 class="panel__title">已配置的接口</h2><p class="panel__desc">每个接口均可独立设置目标组类别、组字段映射与同步策略</p></div>' +
          '<span class="cell-meta tabular">' + st.connectors.length + ' 个端口</span>' +
        '</div>' +
        connHtml +
      '</section>' +

      '<section class="panel">' +
        '<div class="panel__head">' +
          '<div><h2 class="panel__title">快速测试预设（免密钥）</h2><p class="panel__desc">可一键载入公开 CORS 接口，体验实时拉取、字段映射与自动分组</p></div>' +
        '</div>' +
        '<div class="panel__body">' +
          '<div class="grid-2">' + presetsHtml + '</div>' +
        '</div>' +
      '</section>' +

      '<section class="panel">' +
        '<div class="panel__head">' +
          '<h2 class="panel__title">最近同步记录</h2>' +
        '</div>' +
        (logsHtml
          ? '<div class="table-scroll"><table class="data-table">' +
              '<thead><tr><th>时间</th><th>接口</th><th>状态</th><th>结果摘要</th></tr></thead>' +
              '<tbody>' + logsHtml + '</tbody>' +
            '</table></div>'
          : '<div class="panel__body"><p class="cell-meta">暂无同步记录</p></div>') +
      '</section>';

    container.querySelectorAll('[data-open-new-api]').forEach(function (btn) {
      btn.addEventListener('click', function () { openConnectorModal(null); });
    });

    var jsonDockBtn = container.querySelector('[data-open-json-dock]');
    if (jsonDockBtn) {
      jsonDockBtn.addEventListener('click', function () { openConnectorModal(null, { focusPaste: true }); });
    }

    container.querySelectorAll('[data-conn-sync]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        var id = btn.getAttribute('data-conn-sync');
        btn.disabled = true;
        btn.innerHTML = UI.icon('sync', 13) + '<span>同步中…</span>';
        var res = await Store.syncConnectorNow(id);
        if (res.ok) {
          UI.toast(res.summary, 'success');
        } else {
          UI.toast('同步失败：' + res.error, 'error');
        }
        global.DeskApp.rerender();
      });
    });

    container.querySelectorAll('[data-conn-todoc]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        var id = btn.getAttribute('data-conn-todoc');
        btn.disabled = true;
        btn.textContent = '拉取中…';
        var res = await Store.importApiToDocument(id);
        btn.disabled = false;
        btn.textContent = '拉取为文档';
        if (!res || !res.ok) {
          UI.toast('拉取失败：' + (res && res.error ? res.error : '未知错误'), 'error');
          return;
        }
        UI.toast('已拉取并生成 Markdown 文档', 'success');
        global.DeskApp.navigate('docs/' + encodeURIComponent(res.doc.id));
      });
    });

    container.querySelectorAll('[data-conn-edit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openConnectorModal(btn.getAttribute('data-conn-edit'));
      });
    });

    container.querySelectorAll('[data-conn-curl]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var c = Store.getConnector(btn.getAttribute('data-conn-curl'));
        if (!c) return;
        UI.copyText(Engine.buildCurlCommand(c), '已复制 cURL 命令');
      });
    });

    container.querySelectorAll('[data-conn-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-conn-del');
        var c = Store.getConnector(id);
        if (!c) return;
        UI.openConfirm({
          title: '删除接口「' + c.name + '」',
          message: '仅删除此接口配置，已经同步到本地的数据记录会继续保留。',
          confirmLabel: '删除接口',
          danger: true,
          onConfirm: function () {
            Store.deleteConnector(id);
            UI.toast('已删除接口', 'success');
            global.DeskApp.rerender();
          }
        });
      });
    });

    container.querySelectorAll('[data-use-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var pid = btn.getAttribute('data-use-preset');
        var preset = Store.API_PRESETS.find(function (p) { return p.id === pid; });
        if (!preset) return;
        openConnectorModal(null, { preset: preset });
      });
    });
  }

  /* ---------------- 交互式接口配置与 JSON 字段映射弹窗 ---------------- */
  /** 打开新增/编辑外部 API 对接口弹窗，支持代理去跨域开关、定时刷新与 JSON 粘贴兜底 */
  function openConnectorModal(connectorId, opts) {
    var Store = global.DeskStore;
    var UI = global.DeskUI;
    var Engine = global.DeskDataEngine;
    var st = Store.getState();
    var o = opts || {};

    var existing = connectorId ? Store.getConnector(connectorId) : null;
    var base = existing
      ? JSON.parse(JSON.stringify(existing))
      : (o.preset
          ? Object.assign({
              id: null,
              headers: [],
              body: '',
              defaultGroupId: st.groups[0] ? st.groups[0].id : ''
            }, JSON.parse(JSON.stringify(o.preset)))
          : {
              id: null,
              name: '',
              method: 'GET',
              url: '',
              headers: [],
              body: '',
              arrayPath: '',
              defaultGroupId: st.groups[0] ? st.groups[0].id : '',
              defaultUnit: st.settings.defaultUnit || '',
              autoCreateGroups: true,
              useProxy: true,
              refreshMinutes: 0,
              syncMode: 'upsert',
              mapping: {
                externalId: 'id',
                title: 'title',
                value: 'value',
                unit: '',
                group: 'category',
                status: 'status',
                date: 'date',
                note: 'note'
              }
            });

    var previewPayload = null;
    var detectedKeys = [];
    var headersState = Array.isArray(base.headers) && base.headers.length ? base.headers.slice() : [];

    var groupOpts = st.groups.map(function (g) {
      return '<option value="' + UI.esc(g.id) + '"' + (g.id === base.defaultGroupId ? ' selected' : '') + '>' + UI.esc(g.name) + '</option>';
    }).join('');

    var mappingDefs = [
      { key: 'title', label: '标题 (title)', hint: '主名称字段，如 name / title / key' },
      { key: 'value', label: '数值 (value)', hint: '数字字段，如 price / amount / value' },
      { key: 'group', label: '组类别 (group)', hint: '外部类别字段，可自动建组' },
      { key: 'unit', label: '单位 (unit)', hint: '留空则使用默认单位' },
      { key: 'status', label: '状态 (status)', hint: '可选，如 status / state' },
      { key: 'date', label: '日期 (date)', hint: '可选，YYYY-MM-DD' },
      { key: 'note', label: '备注 (note)', hint: '可选，如 description / body' },
      { key: 'externalId', label: '唯一键 (ID)', hint: '用于增量更新去重' }
    ];

    var mappingRowsHtml = mappingDefs.map(function (m) {
      return (
        '<span class="field__label">' + UI.esc(m.label) + '</span>' +
        '<input class="input input--sm mono" list="api-keys-list" data-map-field="' + m.key + '" value="' + UI.esc((base.mapping && base.mapping[m.key]) || '') + '" placeholder="JSON 字段路径" />' +
        '<span class="field__hint">' + UI.esc(m.hint) + '</span>'
      );
    }).join('');

    var body =
      '<div class="stack-lg">' +
        '<datalist id="api-keys-list"></datalist>' +

        /* Step 1: Endpoint connection */
        '<div class="stack-sm">' +
          '<div class="row-between"><strong style="font-size:13px;">1. 接口连接信息</strong><span class="cell-meta">仅支持 http/https JSON 接口</span></div>' +
          '<div class="form-grid-2">' +
            '<div class="field">' +
              '<label class="field__label" for="api-name">接口名称</label>' +
              '<input id="api-name" class="input input--sm" type="text" value="' + UI.esc(base.name) + '" placeholder="例如：ERP 产品库、财务汇率" />' +
            '</div>' +
            '<div class="field">' +
              '<label class="field__label" for="api-method">请求方式</label>' +
              '<select id="api-method" class="select select--sm">' +
                '<option value="GET"' + (base.method !== 'POST' ? ' selected' : '') + '>GET</option>' +
                '<option value="POST"' + (base.method === 'POST' ? ' selected' : '') + '>POST</option>' +
              '</select>' +
            '</div>' +
          '</div>' +
          '<div class="field">' +
            '<label class="field__label" for="api-url">接口 URL</label>' +
            '<div class="row" style="gap:8px;">' +
              '<input id="api-url" class="input input--sm mono" type="url" value="' + UI.esc(base.url) + '" placeholder="https://api.example.com/v1/items" />' +
              '<button type="button" class="btn btn--sm btn--primary nowrap" id="api-fetch-btn">测试并拉取</button>' +
            '</div>' +
          '</div>' +
          '<div class="field">' +
            '<div class="row-between">' +
              '<span class="field__label">请求头 Headers（如 Authorization / X-API-Key）</span>' +
              '<button type="button" class="btn btn--sm btn--ghost" id="api-add-header">+ 添加 Header</button>' +
            '</div>' +
            '<div id="api-headers-box" class="stack-xs"></div>' +
          '</div>' +
          '<div class="field" id="api-body-wrap" ' + (base.method === 'POST' ? '' : 'hidden') + '>' +
            '<label class="field__label" for="api-req-body">POST 请求体 (JSON)</label>' +
            '<textarea id="api-req-body" class="textarea mono" rows="2" placeholder=\'{"page":1}\'>' + UI.esc(base.body || '') + '</textarea>' +
          '</div>' +
          '<div class="row-between" style="flex-wrap:wrap;gap:10px;padding:6px 0;">' +
            '<label class="switch">' +
              '<input id="api-use-proxy" type="checkbox"' + (base.useProxy !== false ? ' checked' : '') + ' />' +
              '<span>通过本地代理请求（自动绕过浏览器 CORS 跨域限制）</span>' +
            '</label>' +
            '<div class="row" style="gap:6px;">' +
              '<label class="field__label" for="api-refresh-min" style="white-space:nowrap;">定时自动刷新</label>' +
              '<select id="api-refresh-min" class="select select--sm" style="width:auto;">' +
                '<option value="0"' + (!(base.refreshMinutes > 0) ? ' selected' : '') + '>关闭</option>' +
                '<option value="5"' + (Number(base.refreshMinutes) === 5 ? ' selected' : '') + '>每 5 分钟</option>' +
                '<option value="15"' + (Number(base.refreshMinutes) === 15 ? ' selected' : '') + '>每 15 分钟</option>' +
                '<option value="30"' + (Number(base.refreshMinutes) === 30 ? ' selected' : '') + '>每 30 分钟</option>' +
                '<option value="60"' + (Number(base.refreshMinutes) === 60 ? ' selected' : '') + '>每 1 小时</option>' +
              '</select>' +
            '</div>' +
          '</div>' +
          '<div class="field__hint">安全提示：敏感私钥请勿填入公共设备上的浏览器请求头；代理模式仅访问公网 HTTP/HTTPS 接口并自动拦截内网地址。</div>' +
          '<div id="api-fetch-status"></div>' +
        '</div>' +

        /* Optional JSON paste (CORS fallback) */
        '<details id="api-paste-details"' + (o.focusPaste ? ' open' : '') + ' style="border:1px solid var(--border);border-radius:var(--r-md);padding:10px 12px;background:var(--bg-panel-subtle);">' +
          '<summary style="cursor:pointer;font-size:12.5px;font-weight:600;color:var(--text-primary);">直接粘贴 JSON 响应体（适用于 CORS 受限接口或离线调试）</summary>' +
          '<div class="stack-sm" style="margin-top:10px;">' +
            '<textarea id="api-paste-json" class="textarea mono" rows="4" placeholder=\'[{"id":1,"title":"示例项","category":"测试组","price":99}]\'></textarea>' +
            '<div class="row-between">' +
              '<span class="field__hint">粘贴后点击右侧按钮即可抽取字段并预览映射结果</span>' +
              '<button type="button" class="btn btn--sm" id="api-parse-paste">解析 JSON</button>' +
            '</div>' +
          '</div>' +
        '</details>' +

        /* Step 2: Field mapping & group docking */
        '<div class="stack-sm" style="padding-top:12px;border-top:1px solid var(--divider);">' +
          '<div class="row-between"><strong style="font-size:13px;">2. 组类别与数据字段映射</strong><span class="cell-meta" id="api-rows-hint">拉取或粘贴 JSON 后自动提示字段名</span></div>' +
          '<div class="form-grid-3">' +
            '<div class="field">' +
              '<label class="field__label" for="api-array-path">数据数组路径</label>' +
              '<input id="api-array-path" class="input input--sm mono" type="text" value="' + UI.esc(base.arrayPath || '') + '" placeholder="留空自动识别 / data.items" />' +
            '</div>' +
            '<div class="field">' +
              '<label class="field__label" for="api-default-grp">默认目标组类别</label>' +
              '<select id="api-default-grp" class="select select--sm">' + groupOpts + '</select>' +
            '</div>' +
            '<div class="field">' +
              '<label class="field__label" for="api-default-unit">默认单位</label>' +
              '<input id="api-default-unit" class="input input--sm" type="text" value="' + UI.esc(base.defaultUnit || '') + '" placeholder="USD / 元 / 条" />' +
            '</div>' +
          '</div>' +
          '<div class="row-between" style="padding:6px 0;gap:12px;flex-wrap:wrap;">' +
            '<label class="switch">' +
              '<input id="api-auto-grp" type="checkbox"' + (base.autoCreateGroups ? ' checked' : '') + ' />' +
              '<span>若映射的组类别不存在，自动创建新组</span>' +
            '</label>' +
            '<div class="row" style="gap:8px;">' +
              '<label class="field__label" for="api-sync-mode" style="white-space:nowrap;">同步策略</label>' +
              '<select id="api-sync-mode" class="select select--sm" style="width:auto;">' +
                '<option value="upsert"' + (base.syncMode === 'upsert' ? ' selected' : '') + '>增量去重更新</option>' +
                '<option value="replace"' + (base.syncMode === 'replace' ? ' selected' : '') + '>替换该接口旧数据</option>' +
                '<option value="append"' + (base.syncMode === 'append' ? ' selected' : '') + '>仅追加写入</option>' +
              '</select>' +
            '</div>' +
          '</div>' +
          '<div class="mapping-grid">' +
            '<div class="mapping-head">本地字段</div>' +
            '<div class="mapping-head">API JSON 路径</div>' +
            '<div class="mapping-head">说明</div>' +
            mappingRowsHtml +
          '</div>' +
          '<div id="api-preview-box"></div>' +
        '</div>' +
      '</div>';

    var sheet = UI.openModal({
      title: existing ? '编辑 API 接口与字段映射' : '新增外部 API 对接口',
      wide: true,
      body: body,
      footer:
        '<button type="button" class="btn" data-close-modal>取消</button>' +
        '<button type="button" class="btn" id="api-save-only">仅保存配置</button>' +
        '<button type="button" class="btn btn--primary" id="api-save-and-import">保存并导入数据</button>'
    });
    if (!sheet) return;

    var methodSel = sheet.querySelector('#api-method');
    var bodyWrap = sheet.querySelector('#api-body-wrap');
    var headersBox = sheet.querySelector('#api-headers-box');
    var statusBox = sheet.querySelector('#api-fetch-status');
    var keysList = sheet.querySelector('#api-keys-list');
    var rowsHint = sheet.querySelector('#api-rows-hint');
    var previewBox = sheet.querySelector('#api-preview-box');

    function renderHeadersEditor() {
      if (!headersState.length) {
        headersBox.innerHTML = '<div class="field__hint">当前无自定义请求头（公开接口可直接留空）</div>';
        return;
      }
      headersBox.innerHTML = headersState.map(function (h, i) {
        return (
          '<div class="row" style="gap:6px;">' +
            '<input class="input input--sm mono" style="flex:1;" placeholder="Header 名" data-hk="' + i + '" value="' + UI.esc(h.key || '') + '" />' +
            '<input class="input input--sm mono" style="flex:1.4;" placeholder="值" data-hv="' + i + '" value="' + UI.esc(h.value || '') + '" />' +
            '<button type="button" class="icon-btn" data-hdel="' + i + '" aria-label="删除 Header">' + UI.icon('close', 13) + '</button>' +
          '</div>'
        );
      }).join('');

      headersBox.querySelectorAll('[data-hk]').forEach(function (inp) {
        inp.addEventListener('input', function () {
          headersState[Number(inp.getAttribute('data-hk'))].key = inp.value;
        });
      });
      headersBox.querySelectorAll('[data-hv]').forEach(function (inp) {
        inp.addEventListener('input', function () {
          headersState[Number(inp.getAttribute('data-hv'))].value = inp.value;
        });
      });
      headersBox.querySelectorAll('[data-hdel]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          headersState.splice(Number(btn.getAttribute('data-hdel')), 1);
          renderHeadersEditor();
        });
      });
    }

    renderHeadersEditor();

    sheet.querySelector('#api-add-header').addEventListener('click', function () {
      headersState.push({ key: '', value: '' });
      renderHeadersEditor();
    });

    methodSel.addEventListener('change', function () {
      bodyWrap.hidden = methodSel.value !== 'POST';
    });

    function readFormConfig() {
      var mapping = {};
      sheet.querySelectorAll('[data-map-field]').forEach(function (inp) {
        mapping[inp.getAttribute('data-map-field')] = inp.value.trim();
      });
      return {
        id: base.id || null,
        name: sheet.querySelector('#api-name').value.trim(),
        method: methodSel.value,
        url: sheet.querySelector('#api-url').value.trim(),
        headers: headersState.slice(),
        body: sheet.querySelector('#api-req-body').value,
        arrayPath: sheet.querySelector('#api-array-path').value.trim(),
        defaultGroupId: sheet.querySelector('#api-default-grp').value,
        defaultUnit: sheet.querySelector('#api-default-unit').value.trim(),
        autoCreateGroups: sheet.querySelector('#api-auto-grp').checked,
        useProxy: sheet.querySelector('#api-use-proxy').checked,
        refreshMinutes: Number(sheet.querySelector('#api-refresh-min').value) || 0,
        syncMode: sheet.querySelector('#api-sync-mode').value,
        mapping: mapping
      };
    }

    function updatePreview() {
      if (!previewPayload) {
        previewBox.innerHTML = '';
        return;
      }
      var cfg = readFormConfig();
      var rows = Engine.extractArray(previewPayload, cfg.arrayPath);
      detectedKeys = Engine.collectKeys(rows, 12);
      keysList.innerHTML = detectedKeys.map(function (k) {
        return '<option value="' + UI.esc(k) + '"></option>';
      }).join('');
      rowsHint.textContent = '已识别 ' + rows.length + ' 条记录 · ' + detectedKeys.length + ' 个字段候选';

      var mapped = Engine.mapPayloadToRecords(previewPayload, {
        connectorId: cfg.id || 'preview',
        connectorName: cfg.name || '预览',
        arrayPath: cfg.arrayPath,
        defaultGroupId: cfg.defaultGroupId,
        defaultUnit: cfg.defaultUnit,
        autoCreateGroups: cfg.autoCreateGroups,
        mapping: cfg.mapping
      }, st.groups);

      var sampleRows = mapped.records.slice(0, 4).map(function (r) {
        var existingGrp = st.groups.find(function (g) { return g.id === r.groupId; });
        var newGrp = mapped.newGroups.find(function (g) { return g.id === r.groupId; });
        var gName = existingGrp ? existingGrp.name : (newGrp ? newGrp.name + ' (新组)' : '默认');
        return (
          '<tr>' +
            '<td class="truncate" style="max-width:200px;">' + UI.esc(r.title) + '</td>' +
            '<td>' + UI.esc(gName) + '</td>' +
            '<td class="is-num mono">' + UI.esc(UI.formatNumber(r.value)) + (r.unit ? ' ' + UI.esc(r.unit) : '') + '</td>' +
            '<td>' + UI.esc(Engine.statusLabel(r.status)) + '</td>' +
          '</tr>'
        );
      }).join('');

      previewBox.innerHTML =
        '<div class="stack-xs" style="margin-top:8px;">' +
          '<div class="row-between">' +
            '<span class="field__label">映射预览（前 ' + Math.min(4, mapped.records.length) + ' / ' + mapped.records.length + ' 条）</span>' +
            (mapped.newGroups.length ? '<span class="state-text state-text--green">将自动创建 ' + mapped.newGroups.length + ' 个组类别</span>' : '') +
          '</div>' +
          (sampleRows
            ? '<div style="border:1px solid var(--border);border-radius:var(--r-md);overflow:hidden;"><table class="data-table"><thead><tr><th>标题</th><th>目标组类别</th><th class="is-num">数值</th><th>状态</th></tr></thead><tbody>' + sampleRows + '</tbody></table></div>'
            : '<div class="notice notice--warn">当前数组路径下未解析到任何行，请检查“数据数组路径”设置。</div>') +
        '</div>';
    }

    sheet.querySelector('#api-array-path').addEventListener('input', updatePreview);
    sheet.querySelector('#api-default-grp').addEventListener('change', updatePreview);
    sheet.querySelector('#api-default-unit').addEventListener('input', updatePreview);
    sheet.querySelector('#api-auto-grp').addEventListener('change', updatePreview);
    sheet.querySelectorAll('[data-map-field]').forEach(function (inp) {
      inp.addEventListener('input', updatePreview);
    });

    /* Live Fetch Test */
    var fetchBtn = sheet.querySelector('#api-fetch-btn');
    fetchBtn.addEventListener('click', async function () {
      var cfg = readFormConfig();
      fetchBtn.disabled = true;
      fetchBtn.textContent = '拉取中…';
      statusBox.innerHTML = '';
      var res = await Store.fetchExternalJson(cfg);
      fetchBtn.disabled = false;
      fetchBtn.textContent = '测试并拉取';
      if (!res.ok) {
        var extra = res.corsHint
          ? ' 你可以展开下方「直接粘贴 JSON 响应体」完成同等字段映射导入，或先用 cURL 在本地获取 JSON。'
          : '';
        statusBox.innerHTML = '<div class="notice notice--error">' + UI.esc(res.error + extra) + '</div>';
        return;
      }
      previewPayload = res.payload;
      statusBox.innerHTML = '<div class="notice notice--ok">连接成功 · HTTP ' + res.status + ' · 耗时 ' + res.elapsed + ' ms</div>';
      updatePreview();
    });

    /* Parse Pasted JSON */
    sheet.querySelector('#api-parse-paste').addEventListener('click', function () {
      var raw = sheet.querySelector('#api-paste-json').value.trim();
      if (!raw) {
        statusBox.innerHTML = '<div class="notice notice--warn">请先粘贴一段 JSON 数据。</div>';
        return;
      }
      try {
        previewPayload = JSON.parse(raw);
        statusBox.innerHTML = '<div class="notice notice--ok">JSON 解析成功，已提取字段供下方映射。</div>';
        updatePreview();
      } catch (e) {
        statusBox.innerHTML = '<div class="notice notice--error">JSON 格式错误：' + UI.esc(e.message) + '</div>';
      }
    });

    /* Save Only */
    sheet.querySelector('#api-save-only').addEventListener('click', function () {
      var cfg = readFormConfig();
      var res = Store.saveConnector(cfg);
      if (!res.ok) {
        statusBox.innerHTML = '<div class="notice notice--error">' + UI.esc(res.error) + '</div>';
        return;
      }
      UI.closeModal();
      UI.toast('已保存接口「' + res.connector.name + '」', 'success');
      global.DeskApp.rerender();
    });

    /* Save & Import Now */
    var importBtn = sheet.querySelector('#api-save-and-import');
    importBtn.addEventListener('click', async function () {
      var cfg = readFormConfig();

      // If user pasted JSON without a URL, allow direct one-shot JSON mapped import!
      if (!cfg.url && previewPayload) {
        var direct = Store.applyMappedPayload(null, Object.assign({}, cfg, { name: cfg.name || 'JSON 粘贴导入' }), previewPayload);
        UI.closeModal();
        UI.toast(direct.summary, 'success');
        global.DeskApp.rerender();
        return;
      }

      var saved = Store.saveConnector(cfg);
      if (!saved.ok) {
        statusBox.innerHTML = '<div class="notice notice--error">' + UI.esc(saved.error) + '</div>';
        return;
      }

      if (previewPayload) {
        var applied = Store.applyMappedPayload(saved.connector.id, saved.connector, previewPayload);
        UI.closeModal();
        UI.toast(applied.summary, 'success');
        global.DeskApp.rerender();
        return;
      }

      importBtn.disabled = true;
      importBtn.textContent = '同步中…';
      var syncRes = await Store.syncConnectorNow(saved.connector.id);
      if (!syncRes.ok) {
        importBtn.disabled = false;
        importBtn.textContent = '保存并导入数据';
        statusBox.innerHTML = '<div class="notice notice--error">接口已保存，但拉取失败：' + UI.esc(syncRes.error) + '</div>';
        return;
      }
      UI.closeModal();
      UI.toast(syncRes.summary, 'success');
      global.DeskApp.rerender();
    });
  }

  global.DeskViews.apis = renderApis;
  global.DeskViews.openConnectorModal = openConnectorModal;
})(window);
