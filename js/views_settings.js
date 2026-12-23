/* ==========================================================================
   Settings View (偏好设置)
   Appearance (浅色 / 深色 / 跟随系统) · Density · Workspace Name
   Full JSON Backup Export/Import · Outbound API Schema Spec · Reset Data
   ========================================================================== */

(function (global) {
  'use strict';

  /** 渲染偏好设置视图（外观壁纸、存储健康监控、IndexedDB 安全备份、跨端文件同步与 Mac 安装指引） */
  function renderSettings(container) {
    var Store = global.DeskStore;
    var UI = global.DeskUI;
    var st = Store.getState();

    var sampleSchema = JSON.stringify({
      groups: st.groups.slice(0, 2).map(function (g) {
        return { id: g.id, name: g.name, defaultUnit: g.defaultUnit, sourceMode: g.sourceMode };
      }),
      records_example: {
        groupId: st.groups[0] ? st.groups[0].id : 'grp_demo',
        title: '记录名称',
        value: 120.5,
        unit: '元',
        status: 'active',
        date: new Date().toISOString().slice(0, 10),
        note: '可选备注'
      }
    }, null, 2);

    container.innerHTML =
      '<div class="page-head">' +
        '<div class="page-head__titles">' +
          '<h1 class="page-title">偏好设置</h1>' +
          '<p class="page-subtitle">调整 macOS 工作台外观、默认单位与本地数据备份。</p>' +
        '</div>' +
      '</div>' +

      '<div class="grid-2">' +
        '<section class="panel">' +
          '<div class="panel__head"><h2 class="panel__title">外观与显示</h2></div>' +
          '<div class="panel__body stack-md">' +
            '<div class="row-between">' +
              '<div class="stack-xs"><span class="field__label">主题外观</span><span class="field__hint">完整深浅色配色方案</span></div>' +
              '<div class="segmented" role="group" aria-label="外观模式">' +
                '<button type="button" class="segmented__btn' + (st.settings.theme === 'light' ? ' is-active' : '') + '" data-set-theme="light">浅色</button>' +
                '<button type="button" class="segmented__btn' + (st.settings.theme === 'dark' ? ' is-active' : '') + '" data-set-theme="dark">深色</button>' +
                '<button type="button" class="segmented__btn' + (st.settings.theme === 'system' ? ' is-active' : '') + '" data-set-theme="system">跟随系统</button>' +
              '</div>' +
            '</div>' +

            '<div class="row-between" style="padding-top:12px;border-top:1px solid var(--divider);">' +
              '<div class="stack-xs"><span class="field__label">表格密度</span><span class="field__hint">也可点击左上角黄色圆点快速切换</span></div>' +
              '<div class="segmented" role="group" aria-label="表格密度">' +
                '<button type="button" class="segmented__btn' + (st.settings.density !== 'compact' ? ' is-active' : '') + '" data-set-density="comfortable">舒适</button>' +
                '<button type="button" class="segmented__btn' + (st.settings.density === 'compact' ? ' is-active' : '') + '" data-set-density="compact">紧凑</button>' +
              '</div>' +
            '</div>' +

            '<div class="row-between" style="padding-top:12px;border-top:1px solid var(--divider);">' +
              '<div class="stack-xs"><span class="field__label">玻璃通透度</span><span class="field__hint">调整彩色玻璃透光与磨砂模糊强度</span></div>' +
              '<div class="segmented" role="group" aria-label="玻璃通透度">' +
                '<button type="button" class="segmented__btn' + (st.settings.glassTint === 'clear' ? ' is-active' : '') + '" data-set-glass="clear">通透</button>' +
                '<button type="button" class="segmented__btn' + ((!st.settings.glassTint || st.settings.glassTint === 'balanced') ? ' is-active' : '') + '" data-set-glass="balanced">平衡</button>' +
                '<button type="button" class="segmented__btn' + (st.settings.glassTint === 'frosted' ? ' is-active' : '') + '" data-set-glass="frosted">磨砂</button>' +
              '</div>' +
            '</div>' +

            '<div class="stack-xs" style="padding-top:12px;border-top:1px solid var(--divider);">' +
              '<span class="field__label">玻璃壁纸色调</span>' +
              '<div class="wallpaper-grid" role="group" aria-label="壁纸色调">' +
                '<button type="button" class="wallpaper-card' + ((!st.settings.wallpaper || st.settings.wallpaper === 'aurora') ? ' is-active' : '') + '" data-set-wallpaper="aurora">' +
                  '<span class="wallpaper-swatch wallpaper-swatch--aurora" aria-hidden="true"></span>' +
                  '<span class="wallpaper-card__label">冰川极光</span>' +
                '</button>' +
                '<button type="button" class="wallpaper-card' + (st.settings.wallpaper === 'sunset' ? ' is-active' : '') + '" data-set-wallpaper="sunset">' +
                  '<span class="wallpaper-swatch wallpaper-swatch--sunset" aria-hidden="true"></span>' +
                  '<span class="wallpaper-card__label">晚霞粉橘</span>' +
                '</button>' +
                '<button type="button" class="wallpaper-card' + (st.settings.wallpaper === 'mint' ? ' is-active' : '') + '" data-set-wallpaper="mint">' +
                  '<span class="wallpaper-swatch wallpaper-swatch--mint" aria-hidden="true"></span>' +
                  '<span class="wallpaper-card__label">薄荷海玻璃</span>' +
                '</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</section>' +

        '<section class="panel">' +
          '<div class="panel__head"><h2 class="panel__title">工作台信息</h2></div>' +
          '<form id="ws-settings-form" class="panel__body stack-md">' +
            '<div class="field">' +
              '<label class="field__label" for="ws-name">工作台名称</label>' +
              '<input id="ws-name" class="input input--sm" type="text" value="' + UI.esc(st.settings.workspaceName || '') + '" />' +
            '</div>' +
            '<div class="field">' +
              '<label class="field__label" for="ws-unit">默认新建单位</label>' +
              '<input id="ws-unit" class="input input--sm" type="text" value="' + UI.esc(st.settings.defaultUnit || '') + '" placeholder="元 / USD / 条" />' +
            '</div>' +
            '<div><button type="submit" class="btn btn--primary btn--sm">保存设置</button></div>' +
          '</form>' +
        '</section>' +
      '</div>' +

      '<section class="panel">' +
        '<div class="panel__head">' +
          '<div><h2 class="panel__title">存储健康与安全备份（防丢保护）</h2><p class="panel__desc">实时监控 5MB 本地空间余量，并自动异步镜像至浏览器大容量 IndexedDB 安全区</p></div>' +
          '<span id="st-storage-pct" class="state-text"></span>' +
        '</div>' +
        '<div class="panel__body stack-md">' +
          '<div class="storage-meter-wrap">' +
            '<div class="storage-meter">' +
              '<div id="st-meter-fill" class="storage-meter__fill" style="width:0%"></div>' +
            '</div>' +
            '<div class="row-between" style="font-size:12px;color:var(--text-secondary);">' +
              '<span id="st-storage-detail" class="tabular">正在计算存储占用…</span>' +
              '<span id="st-idb-status" class="tabular">IndexedDB 镜像：待检测</span>' +
            '</div>' +
          '</div>' +
          '<div class="row-wrap">' +
            '<button type="button" class="btn btn--sm" id="st-idb-save">' + UI.icon('sync', 13) + '<span>立即备份到安全区</span></button>' +
            '<button type="button" class="btn btn--sm" id="st-idb-restore">从安全区镜像恢复</button>' +
            '<button type="button" class="btn btn--sm" id="st-export-backup">' + UI.icon('download', 13) + '<span>导出完整备份 (JSON)</span></button>' +
            '<label class="btn btn--sm" style="cursor:pointer;">' + UI.icon('upload', 13) + '<span>覆盖恢复</span><input id="st-import-file" type="file" accept="application/json,.json" hidden /></label>' +
            '<button type="button" class="btn btn--sm btn--danger" id="st-reset-demo">恢复初始示例数据</button>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<section class="panel">' +
        '<div class="panel__head">' +
          '<div><h2 class="panel__title">网页版 ↔ Mac 桌面版互通（隐私优先）</h2><p class="panel__desc">无需注册云账号，可绑定同一个 iCloud Drive / OneDrive 文件夹中的 JSON 文件自动双向合并，或手动导出并智能合并</p></div>' +
          '<span id="st-sync-badge" class="cell-meta">未绑定</span>' +
        '</div>' +
        '<div class="panel__body stack-md">' +
          '<div class="row-wrap">' +
            '<button type="button" class="btn btn--sm btn--primary" id="st-bind-sync">创建并绑定同步文件</button>' +
            '<button type="button" class="btn btn--sm" id="st-pick-sync">连接已有同步文件</button>' +
            '<button type="button" class="btn btn--sm" id="st-pull-sync" hidden>从同步文件合并拉取</button>' +
            '<button type="button" class="btn btn--sm" id="st-push-sync" hidden>立即推送写入</button>' +
            '<button type="button" class="btn btn--sm btn--ghost" id="st-unbind-sync" hidden>解除绑定</button>' +
            '<label class="btn btn--sm" style="cursor:pointer;">' + UI.icon('upload', 13) + '<span>智能合并导入 JSON</span><input id="st-merge-file" type="file" accept="application/json,.json" hidden /></label>' +
          '</div>' +
          '<p class="field__hint">「智能合并」会按每条记录的最后更新时间自动保留最新内容，不会把另一端新添加的数据覆盖掉（合并前同样会自动留存 2 分钟撤回快照）。</p>' +
        '</div>' +
      '</section>' +

      '<section class="panel">' +
        '<div class="panel__head">' +
          '<div><h2 class="panel__title">Mac 桌面版安装提示</h2><p class="panel__desc">个人免费打包的应用没有付费苹果签名，首次打开若提示“无法验证开发者”可按下面步骤一键放行</p></div>' +
        '</div>' +
        '<div class="panel__body stack-sm">' +
          '<ol class="install-steps">' +
            '<li>将下载的 <code>DeskGrid.app</code> 拖入「应用程序（Applications）」文件夹。</li>' +
            '<li>首次打开时，按住 <strong>Control</strong> 键点击应用图标 → 选择<strong>「打开」</strong> → 再点一次<strong>「打开」</strong>。</li>' +
            '<li>若仍被拦截，可在终端运行：<code>xattr -cr /Applications/DeskGrid.app</code></li>' +
          '</ol>' +
        '</div>' +
      '</section>' +

      '<section class="panel">' +
        '<div class="panel__head">' +
          '<div><h2 class="panel__title">数据格式参考（用于自建后端对接）</h2><p class="panel__desc">若你有自己的服务端 API，按此结构返回 JSON 即可无缝接入</p></div>' +
          '<button type="button" class="btn btn--sm" id="st-copy-schema">' + UI.icon('copy', 13) + '<span>复制结构</span></button>' +
        '</div>' +
        '<div class="panel__body"><pre class="code-box">' + UI.esc(sampleSchema) + '</pre></div>' +
      '</section>';

    /** 将字节数格式化为易读的 KB / MB 文本 */
    function formatKb(bytes) {
      if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
      return Math.max(1, Math.round(bytes / 1024)) + ' KB';
    }

    /** 刷新存储健康进度条、IndexedDB 镜像时间及同步文件绑定状态 */
    function paintStorageStats() {
      var stats = Store.getStorageStats ? Store.getStorageStats() : null;
      if (!stats) return;
      var fill = container.querySelector('#st-meter-fill');
      var pctEl = container.querySelector('#st-storage-pct');
      var detEl = container.querySelector('#st-storage-detail');
      var idbEl = container.querySelector('#st-idb-status');
      var syncBadge = container.querySelector('#st-sync-badge');
      var pullBtn = container.querySelector('#st-pull-sync');
      var pushBtn = container.querySelector('#st-push-sync');
      var unbindBtn = container.querySelector('#st-unbind-sync');

      if (fill) {
        fill.style.width = Math.max(2, stats.percent) + '%';
        fill.classList.toggle('is-warn', stats.level === 'warn');
        fill.classList.toggle('is-critical', stats.level === 'critical');
      }
      if (pctEl) {
        pctEl.textContent = stats.level === 'critical' ? ('空间紧张 ' + stats.percent + '%') : (stats.level === 'warn' ? ('已用 ' + stats.percent + '%') : ('健康 · ' + stats.percent + '%'));
        pctEl.className = 'state-text ' + (stats.level === 'critical' ? 'state-text--red' : (stats.level === 'warn' ? 'state-text--amber' : 'state-text--green'));
      }
      if (detEl) {
        detEl.textContent = '数据 ' + formatKb(stats.dataBytes) + ' · 撤回快照 ' + formatKb(stats.undoBytes) + ' / 共 5.00 MB';
      }
      if (idbEl) {
        idbEl.textContent = stats.idbLastSavedAt
          ? ('安全区镜像已同步 · ' + UI.formatTimeShort(stats.idbLastSavedAt))
          : '安全区镜像：等待自动备份';
      }
      if (syncBadge) {
        syncBadge.textContent = stats.hasSyncHandle ? ('已绑定：' + stats.syncFileName) : '未绑定';
        syncBadge.className = stats.hasSyncHandle ? 'state-text state-text--green' : 'cell-meta';
      }
      if (pullBtn) pullBtn.hidden = !stats.hasSyncHandle;
      if (pushBtn) pushBtn.hidden = !stats.hasSyncHandle;
      if (unbindBtn) unbindBtn.hidden = !stats.hasSyncHandle;
    }

    paintStorageStats();

    container.querySelectorAll('[data-set-theme]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        Store.updateSettings({ theme: btn.getAttribute('data-set-theme') });
        global.DeskApp.rerender();
      });
    });

    container.querySelectorAll('[data-set-density]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        Store.updateSettings({ density: btn.getAttribute('data-set-density') });
        global.DeskApp.rerender();
      });
    });

    container.querySelectorAll('[data-set-glass]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        Store.updateSettings({ glassTint: btn.getAttribute('data-set-glass') });
        global.DeskApp.rerender();
      });
    });

    container.querySelectorAll('[data-set-wallpaper]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        Store.updateSettings({ wallpaper: btn.getAttribute('data-set-wallpaper') });
        global.DeskApp.rerender();
      });
    });

    container.querySelector('#ws-settings-form').addEventListener('submit', function (e) {
      e.preventDefault();
      Store.updateSettings({
        workspaceName: container.querySelector('#ws-name').value.trim() || '个人数据工作台',
        defaultUnit: container.querySelector('#ws-unit').value.trim()
      });
      UI.toast('已保存工作台设置', 'success');
      global.DeskApp.rerender();
    });

    container.querySelector('#st-idb-save').addEventListener('click', async function () {
      var res = await Store.mirrorToIndexedDB();
      if (res.ok) {
        UI.toast('已完整备份至 IndexedDB 安全区', 'success');
        paintStorageStats();
      } else {
        UI.toast(res.error || '备份失败', 'error');
      }
    });

    container.querySelector('#st-idb-restore').addEventListener('click', function () {
      UI.openConfirm({
        title: '从安全区镜像恢复',
        message: '将用 IndexedDB 中的完整镜像恢复当前数据，操作前会自动保留 2 分钟撤回快照。',
        confirmLabel: '确认恢复',
        onConfirm: async function () {
          var res = await Store.restoreFromIndexedDB();
          if (res.ok) {
            UI.toast('已从安全区镜像恢复成功', 'success');
            global.DeskApp.rerender();
          } else {
            UI.toast(res.error || '恢复失败', 'error');
          }
        }
      });
    });

    container.querySelector('#st-export-backup').addEventListener('click', function () {
      UI.downloadFile('deskgrid-backup-' + new Date().toISOString().slice(0, 10) + '.json', Store.exportBackupJson(), 'application/json;charset=utf-8');
      UI.toast('已导出完整备份 JSON', 'success');
    });

    container.querySelector('#st-import-file').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var res = Store.importBackupJson(String(reader.result || ''));
        if (!res.ok) {
          UI.toast(res.error, 'error');
        } else {
          UI.toast('备份已成功覆盖恢复', 'success');
          global.DeskApp.rerender();
        }
      };
      reader.readAsText(file);
    });

    container.querySelector('#st-merge-file').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var res = Store.mergeBackupJson(String(reader.result || ''));
        if (!res.ok) {
          UI.toast(res.error, 'error');
        } else {
          UI.toast('智能合并完成：新增 ' + res.stats.added + ' 项 · 更新 ' + res.stats.updated + ' 项', 'success');
          global.DeskApp.rerender();
        }
      };
      reader.readAsText(file);
    });

    container.querySelector('#st-bind-sync').addEventListener('click', async function () {
      var res = await Store.bindSyncFile();
      if (res.cancelled) return;
      if (res.ok) {
        UI.toast('已绑定同步文件「' + res.name + '」，后续修改将自动写入', 'success');
        paintStorageStats();
      } else {
        UI.toast(res.error, 'error');
      }
    });

    container.querySelector('#st-pick-sync').addEventListener('click', async function () {
      var res = await Store.pickAndBindExistingSyncFile();
      if (res.cancelled) return;
      if (res.ok) {
        UI.toast('已连接并合并：新增 ' + res.stats.added + ' · 更新 ' + res.stats.updated, 'success');
        global.DeskApp.rerender();
      } else {
        UI.toast(res.error, 'error');
      }
    });

    container.querySelector('#st-pull-sync').addEventListener('click', async function () {
      var res = await Store.pullFromSyncFile();
      if (res.ok) {
        UI.toast('已拉取并合并：新增 ' + res.stats.added + ' · 更新 ' + res.stats.updated, 'success');
        global.DeskApp.rerender();
      } else {
        UI.toast(res.error, 'error');
      }
    });

    container.querySelector('#st-push-sync').addEventListener('click', async function () {
      var res = await Store.pushToSyncFile();
      if (res.ok) UI.toast('已推送最新数据至「' + res.name + '」', 'success');
      else UI.toast(res.error, 'error');
    });

    container.querySelector('#st-unbind-sync').addEventListener('click', async function () {
      await Store.unbindSyncFile();
      UI.toast('已解除同步文件绑定', 'success');
      paintStorageStats();
    });

    container.querySelector('#st-reset-demo').addEventListener('click', function () {
      UI.openConfirm({
        title: '恢复初始示例数据',
        message: '这将清空当前的自定义组类别、数据记录和接口配置，并恢复为模板默认数据。建议先导出备份。',
        confirmLabel: '确认恢复',
        danger: true,
        onConfirm: function () {
          Store.resetDemo();
          UI.toast('已恢复初始示例数据', 'success');
          global.DeskApp.navigate('overview');
        }
      });
    });

    container.querySelector('#st-copy-schema').addEventListener('click', function () {
      UI.copyText(sampleSchema, '已复制 JSON 参考结构');
    });
  }

  global.DeskViews.settings = renderSettings;
})(window);
