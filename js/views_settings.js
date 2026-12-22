/* ==========================================================================
   Settings View (偏好设置)
   Appearance (浅色 / 深色 / 跟随系统) · Density · Workspace Name
   Full JSON Backup Export/Import · Outbound API Schema Spec · Reset Data
   ========================================================================== */

(function (global) {
  'use strict';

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
          '<div><h2 class="panel__title">本地数据备份与迁移</h2><p class="panel__desc">所有组类别、手动数据、API 接口映射均自动保存在浏览器 localStorage 中</p></div>' +
        '</div>' +
        '<div class="panel__body stack-md">' +
          '<div class="row-wrap">' +
            '<button type="button" class="btn" id="st-export-backup">' + UI.icon('download', 14) + '<span>导出完整备份 (JSON)</span></button>' +
            '<label class="btn" style="cursor:pointer;">' + UI.icon('upload', 14) + '<span>导入备份恢复</span><input id="st-import-file" type="file" accept="application/json,.json" hidden /></label>' +
            '<button type="button" class="btn btn--danger" id="st-reset-demo">恢复初始示例数据</button>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<section class="panel">' +
        '<div class="panel__head">' +
          '<div><h2 class="panel__title">数据格式参考（用于自建后端对接）</h2><p class="panel__desc">若你有自己的服务端 API，按此结构返回 JSON 即可无缝接入</p></div>' +
          '<button type="button" class="btn btn--sm" id="st-copy-schema">' + UI.icon('copy', 13) + '<span>复制结构</span></button>' +
        '</div>' +
        '<div class="panel__body"><pre class="code-box">' + UI.esc(sampleSchema) + '</pre></div>' +
      '</section>';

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

    container.querySelector('#ws-settings-form').addEventListener('submit', function (e) {
      e.preventDefault();
      Store.updateSettings({
        workspaceName: container.querySelector('#ws-name').value.trim() || '个人数据工作台',
        defaultUnit: container.querySelector('#ws-unit').value.trim()
      });
      UI.toast('已保存工作台设置', 'success');
      global.DeskApp.rerender();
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
          UI.toast('备份已成功恢复', 'success');
          global.DeskApp.rerender();
        }
      };
      reader.readAsText(file);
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
