/* ==========================================================================
   DeskGrid — macOS Workspace Reactive Store (localStorage persisted)
   Manages Groups (组类别), Records (手动/API 数据), API Connectors (对接口),
   Sync History, Appearance Settings & Real Fetch Pipeline.
   ========================================================================== */

(function (global) {
  'use strict';

  var STORAGE_KEY = 'deskgrid.macos.v1';
  var Engine = global.DeskDataEngine;

  var COLOR_MAP = {
    blue: '#007AFF',
    teal: '#0D9488',
    indigo: '#4F46E5',
    amber: '#D97706',
    rose: '#E11D48',
    green: '#16A34A',
    slate: '#64748B'
  };

  var COLOR_LABELS = {
    blue: '蓝',
    teal: '青',
    indigo: '靛',
    amber: '琥珀',
    rose: '玫红',
    green: '绿',
    slate: '灰'
  };

  var API_PRESETS = [
    {
      id: 'preset_fx',
      name: 'Frankfurter 实时汇率',
      desc: '拉取人民币兑主要货币实时汇率（字典对象自动转行）',
      method: 'GET',
      url: 'https://api.frankfurter.app/latest?from=CNY&to=USD,EUR,JPY,GBP,HKD,SGD',
      headers: [],
      arrayPath: 'rates',
      defaultUnit: 'FX',
      autoCreateGroups: false,
      syncMode: 'upsert',
      mapping: {
        externalId: 'key',
        title: 'key',
        value: 'value',
        unit: '',
        group: '',
        status: '',
        date: '',
        note: ''
      }
    },
    {
      id: 'preset_products',
      name: 'DummyJSON 商品与分类',
      desc: '按外部 API 返回的 category 字段自动创建组类别并导入',
      method: 'GET',
      url: 'https://dummyjson.com/products?limit=8',
      headers: [],
      arrayPath: 'products',
      defaultUnit: 'USD',
      autoCreateGroups: true,
      syncMode: 'upsert',
      mapping: {
        externalId: 'id',
        title: 'title',
        value: 'price',
        unit: '',
        group: 'category',
        status: 'availabilityStatus',
        date: '',
        note: 'description'
      }
    },
    {
      id: 'preset_posts',
      name: 'JSONPlaceholder 示例条目',
      desc: '快速验证 REST API 连通性与字段映射',
      method: 'GET',
      url: 'https://jsonplaceholder.typicode.com/posts?_limit=6',
      headers: [],
      arrayPath: '',
      defaultUnit: '条',
      autoCreateGroups: false,
      syncMode: 'upsert',
      mapping: {
        externalId: 'id',
        title: 'title',
        value: 'userId',
        unit: '',
        group: '',
        status: '',
        date: '',
        note: 'body'
      }
    },
    {
      id: 'preset_weather',
      name: 'Open-Meteo 城市气温',
      desc: '免密钥获取上海实时天气数据接口',
      method: 'GET',
      url: 'https://api.open-meteo.com/v1/forecast?latitude=31.23&longitude=121.47&daily=temperature_2m_max&timezone=Asia%2FShanghai&forecast_days=5',
      headers: [],
      arrayPath: 'daily.temperature_2m_max',
      defaultUnit: '°C',
      autoCreateGroups: false,
      syncMode: 'replace',
      mapping: {
        externalId: '',
        title: '',
        value: '',
        unit: '',
        group: '',
        status: '',
        date: '',
        note: ''
      }
    }
  ];

  function createSeedState() {
    var today = new Date();
    function daysAgo(n) {
      var d = new Date(today.getTime() - n * 86400000);
      return d.toISOString().slice(0, 10);
    }

    return {
      version: 1,
      settings: {
        workspaceName: '个人数据工作台',
        theme: 'light',
        density: 'comfortable',
        glassTint: 'balanced',
        defaultUnit: '元',
        sidebarCollapsed: false,
        otherExpanded: false
      },
      groups: [
        {
          id: 'grp_subs',
          name: '订阅与软件开销',
          description: '手动记录每月固定订阅与 SaaS 工具费用，方便核对周期支出。',
          color: 'blue',
          defaultUnit: '元',
          sourceMode: 'manual',
          fields: []
        },
        {
          id: 'grp_projects',
          name: '项目里程碑',
          description: '手动跟踪关键任务进度、交付工时或预算执行状态。',
          color: 'indigo',
          defaultUnit: 'h',
          sourceMode: 'hybrid',
          fields: []
        },
        {
          id: 'grp_fx',
          name: '汇率参考接口',
          description: '通过 Frankfurter 外部 API 对接并同步最新外汇牌价。',
          color: 'teal',
          defaultUnit: 'FX',
          sourceMode: 'api',
          fields: []
        },
        {
          id: 'grp_catalog',
          name: '外部商品样本',
          description: '混合模式：既支持手动补录SKU，也支持从 API 端口一键拉取。',
          color: 'amber',
          defaultUnit: 'USD',
          sourceMode: 'hybrid',
          fields: []
        }
      ],
      records: [
        {
          id: 'rec_seed_1',
          groupId: 'grp_subs',
          title: 'iCloud+ 2TB 存储空间',
          value: 68,
          unit: '元',
          status: 'active',
          date: daysAgo(1),
          note: '按月自动续费，家庭共享已开启',
          source: 'manual',
          connectorId: null,
          connectorName: '',
          externalId: null,
          custom: {},
          updatedAt: today.toISOString()
        },
        {
          id: 'rec_seed_2',
          groupId: 'grp_subs',
          title: 'Figma Professional 个人席位',
          value: 112,
          unit: '元',
          status: 'active',
          date: daysAgo(3),
          note: '设计系统与原型协作工具',
          source: 'manual',
          connectorId: null,
          connectorName: '',
          externalId: null,
          custom: {},
          updatedAt: today.toISOString()
        },
        {
          id: 'rec_seed_3',
          groupId: 'grp_subs',
          title: '域名与云解析年费折算',
          value: 25,
          unit: '元',
          status: 'pending',
          date: daysAgo(6),
          note: '下月续费提醒，确认是否开启域名隐私保护',
          source: 'manual',
          connectorId: null,
          connectorName: '',
          externalId: null,
          custom: {},
          updatedAt: today.toISOString()
        },
        {
          id: 'rec_seed_4',
          groupId: 'grp_projects',
          title: '重构 macOS 侧边栏导航与快捷键',
          value: 14,
          unit: 'h',
          status: 'done',
          date: daysAgo(0),
          note: '完成 ⌘K 搜索与侧边栏折叠状态本地保存',
          source: 'manual',
          connectorId: null,
          connectorName: '',
          externalId: null,
          custom: {},
          updatedAt: today.toISOString()
        },
        {
          id: 'rec_seed_5',
          groupId: 'grp_projects',
          title: '对接外部 REST API 字段映射器',
          value: 9.5,
          unit: 'h',
          status: 'active',
          date: daysAgo(2),
          note: '支持 JSON 路径提取、自动建组与增量合并',
          source: 'manual',
          connectorId: null,
          connectorName: '',
          externalId: null,
          custom: {},
          updatedAt: today.toISOString()
        },
        {
          id: 'rec_seed_6',
          groupId: 'grp_fx',
          title: 'USD',
          value: 0.138,
          unit: 'FX',
          status: 'active',
          date: daysAgo(1),
          note: '示例汇率基准，可点击 API 接口中的“立即同步”刷新为实时值',
          source: 'api',
          connectorId: 'conn_fx',
          connectorName: 'Frankfurter 实时汇率',
          externalId: 'conn_fx::USD',
          custom: {},
          updatedAt: today.toISOString()
        },
        {
          id: 'rec_seed_7',
          groupId: 'grp_fx',
          title: 'EUR',
          value: 0.129,
          unit: 'FX',
          status: 'active',
          date: daysAgo(1),
          note: '示例汇率基准，可随时通过接口拉取更新',
          source: 'api',
          connectorId: 'conn_fx',
          connectorName: 'Frankfurter 实时汇率',
          externalId: 'conn_fx::EUR',
          custom: {},
          updatedAt: today.toISOString()
        },
        {
          id: 'rec_seed_8',
          groupId: 'grp_catalog',
          title: 'Studio Display 增高支架',
          value: 299,
          unit: 'USD',
          status: 'active',
          date: daysAgo(4),
          note: '手动补录参考 SKU',
          source: 'manual',
          connectorId: null,
          connectorName: '',
          externalId: null,
          custom: {},
          updatedAt: today.toISOString()
        },
        {
          id: 'rec_seed_9',
          groupId: 'grp_catalog',
          title: '雷电 4 编织连接线 1.8m',
          value: 129,
          unit: 'USD',
          status: 'done',
          date: daysAgo(5),
          note: '已入库并完成价格核对',
          source: 'manual',
          connectorId: null,
          connectorName: '',
          externalId: null,
          custom: {},
          updatedAt: today.toISOString()
        }
      ],
      connectors: [
        {
          id: 'conn_fx',
          name: 'Frankfurter 实时汇率',
          method: 'GET',
          url: 'https://api.frankfurter.app/latest?from=CNY&to=USD,EUR,JPY,GBP,HKD,SGD',
          headers: [],
          body: '',
          arrayPath: 'rates',
          defaultGroupId: 'grp_fx',
          defaultUnit: 'FX',
          autoCreateGroups: false,
          syncMode: 'upsert',
          mapping: {
            externalId: 'key',
            title: 'key',
            value: 'value',
            unit: '',
            group: '',
            status: '',
            date: '',
            note: ''
          },
          lastSyncAt: null,
          lastStatus: '待同步',
          lastCount: 2,
          lastError: ''
        },
        {
          id: 'conn_products',
          name: 'DummyJSON 商品与分类',
          method: 'GET',
          url: 'https://dummyjson.com/products?limit=6',
          headers: [],
          body: '',
          arrayPath: 'products',
          defaultGroupId: 'grp_catalog',
          defaultUnit: 'USD',
          autoCreateGroups: true,
          syncMode: 'upsert',
          mapping: {
            externalId: 'id',
            title: 'title',
            value: 'price',
            unit: '',
            group: 'category',
            status: 'availabilityStatus',
            date: '',
            note: 'description'
          },
          lastSyncAt: null,
          lastStatus: '待同步',
          lastCount: 0,
          lastError: ''
        }
      ],
      syncLogs: [
        {
          id: 'log_seed_1',
          connectorId: 'conn_fx',
          connectorName: 'Frankfurter 实时汇率',
          timestamp: today.toISOString(),
          ok: true,
          summary: '已载入初始汇率样本（点击“立即同步”可连接实时接口）'
        }
      ],
      documents: [
        {
          id: 'doc_welcome_md',
          title: '工作台使用与 API 对接笔记',
          format: 'md',
          groupId: 'grp_projects',
          source: 'manual',
          connectorName: '',
          updatedAt: today.toISOString(),
          content: [
            '# 欢迎使用液态玻璃文档与数据空间',
            '',
            '这里可以直接撰写 **Markdown** 或 **纯文本 (TXT)** 笔记，也支持将外部 API 的返回结果一键拉取到这里存档。',
            '',
            '## 本周待办与记录清单',
            '- [x] 开启磨砂玻璃透色外观（可在偏好设置中调整通透度）',
            '- [ ] 整理本月固定订阅开支并提取为数据记录',
            '- [ ] 测试连接 Frankfurter 实时汇率接口',
            '',
            '## 可直接提取为数据行的写法示例',
            '- 咖啡与饮品: 38 元',
            '- 云存储续费: 68 元',
            '- 键盘键帽配件: 199 元',
            '',
            '> 提示：点击上方工具栏的 **「提取为数据」**，可以把清单行直接写入所选组类别。',
            '',
            '| 功能模块 | 输入方式 | 本地保存 |',
            '| --- | --- | --- |',
            '| 数据与组类别 | 手动填表 / 快捷行 / API | 自动 |',
            '| 文档笔记 | Markdown / TXT / 上传 / API | 自动 |'
          ].join('\n')
        },
        {
          id: 'doc_quick_txt',
          title: '快速随手记（TXT）',
          format: 'txt',
          groupId: 'grp_subs',
          source: 'manual',
          connectorName: '',
          updatedAt: today.toISOString(),
          content: [
            '本月临时预算备忘：',
            'Domain 域名续费: 95 元',
            'AI 工具订阅: 145 元',
            'Notion 空间升级: 72 元',
            '',
            '需要对接的内部接口：',
            'https://api.example.com/v1/expenses'
          ].join('\n')
        }
      ],
      comparisons: [
        {
          id: 'cmp_demo_1',
          title: '产品分数 × 时间对比',
          chartType: 'spot', // 'spot' | 'bar'
          metricMeta: { _unit: '分' },
          markdown: [
            '| 时间 | A  | B  | C  | D  | E  |',
            '| ---- | -- | -- | -- | -- | -- |',
            '| 1月  | 72 | 88 | 64 | 95 | 81 |',
            '| 2月  | 78 | 84 | 69 | 91 | 76 |',
            '| 3月  | 85 | 79 | 74 | 93 | 82 |',
            '| 4月  | 90 | 86 | 77 | 89 | 88 |'
          ].join('\n'),
          updatedAt: today.toISOString()
        }
      ]
    };
  }

  var state = createSeedState();
  var listeners = [];

  function loadState() {
    try {
      var raw = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.groups) && Array.isArray(parsed.records)) {
          var seed = createSeedState();
          state = {
            version: 1,
            settings: Object.assign({}, seed.settings, parsed.settings || {}),
            groups: parsed.groups,
            records: parsed.records,
            connectors: Array.isArray(parsed.connectors) ? parsed.connectors : seed.connectors,
            syncLogs: Array.isArray(parsed.syncLogs) ? parsed.syncLogs : [],
            documents: Array.isArray(parsed.documents) ? parsed.documents : seed.documents,
            comparisons: Array.isArray(parsed.comparisons) ? parsed.comparisons : seed.comparisons
          };
        }
      }
    } catch (e) {
      // Fallback safely to seed state
    }
  }

  function persist() {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      }
    } catch (e) {
      // Ignore quota or storage restriction errors
    }
  }

  function emit() {
    persist();
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](state); } catch (e) {}
    }
  }

  function applyThemeAndDensity() {
    var theme = state.settings.theme || 'light';
    var isDark = theme === 'dark' || (theme === 'system' && global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', !!isDark);
    if (state.settings.density === 'compact') {
      document.documentElement.setAttribute('data-density', 'compact');
    } else {
      document.documentElement.removeAttribute('data-density');
    }
    var glass = state.settings.glassTint || 'balanced';
    document.documentElement.setAttribute('data-glass', glass);
  }

  loadState();

  var Store = {
    STORAGE_KEY: STORAGE_KEY,
    COLOR_MAP: COLOR_MAP,
    COLOR_LABELS: COLOR_LABELS,
    API_PRESETS: API_PRESETS,

    getState: function () { return state; },

    subscribe: function (fn) {
      if (typeof fn === 'function') listeners.push(fn);
      return function () {
        listeners = listeners.filter(function (f) { return f !== fn; });
      };
    },

    applyThemeAndDensity: applyThemeAndDensity,

    updateSettings: function (patch) {
      state.settings = Object.assign({}, state.settings, patch || {});
      applyThemeAndDensity();
      emit();
      return state.settings;
    },

    toggleTheme: function () {
      var isCurrentlyDark = document.documentElement.classList.contains('dark');
      return this.updateSettings({ theme: isCurrentlyDark ? 'light' : 'dark' });
    },

    toggleDensity: function () {
      var next = state.settings.density === 'compact' ? 'comfortable' : 'compact';
      return this.updateSettings({ density: next });
    },

    toggleSidebar: function () {
      return this.updateSettings({ sidebarCollapsed: !state.settings.sidebarCollapsed });
    },

    toggleOtherGroup: function (forceVal) {
      var next = typeof forceVal === 'boolean' ? forceVal : !state.settings.otherExpanded;
      return this.updateSettings({ otherExpanded: next });
    },

    getGroup: function (id) {
      return state.groups.find(function (g) { return g.id === id; }) || null;
    },

    getGroupColorHex: function (colorName) {
      return COLOR_MAP[colorName] || COLOR_MAP.blue;
    },

    /* ---------------- Groups (组类别) ---------------- */
    addGroup: function (input) {
      var check = Engine.validateGroupInput(input);
      if (!check.ok) return check;
      var grp = Object.assign({
        id: Engine.makeId('grp'),
        fields: []
      }, check.value);
      state.groups.push(grp);
      emit();
      return { ok: true, group: grp };
    },

    updateGroup: function (id, input) {
      var idx = state.groups.findIndex(function (g) { return g.id === id; });
      if (idx === -1) return { ok: false, error: '未找到该组类别' };
      var check = Engine.validateGroupInput(input);
      if (!check.ok) return check;
      state.groups[idx] = Object.assign({}, state.groups[idx], check.value);
      emit();
      return { ok: true, group: state.groups[idx] };
    },

    deleteGroup: function (id, mode) {
      var idx = state.groups.findIndex(function (g) { return g.id === id; });
      if (idx === -1) return { ok: false, error: '未找到该组类别' };
      state.groups.splice(idx, 1);
      if (mode === 'delete_records') {
        state.records = state.records.filter(function (r) { return r.groupId !== id; });
      } else {
        var fallback = state.groups[0];
        if (fallback) {
          state.records.forEach(function (r) {
            if (r.groupId === id) r.groupId = fallback.id;
          });
        } else {
          state.records = [];
        }
      }
      // Re-point any connectors referencing the deleted group
      var nextFallback = state.groups[0] ? state.groups[0].id : '';
      state.connectors.forEach(function (c) {
        if (c.defaultGroupId === id) c.defaultGroupId = nextFallback;
      });
      emit();
      return { ok: true };
    },

    /* ---------------- Records (手动数据与 API 数据) ---------------- */
    addRecord: function (input) {
      var check = Engine.validateRecordInput(input);
      if (!check.ok) return check;
      var grp = this.getGroup(check.value.groupId);
      var rec = Object.assign({
        id: Engine.makeId('rec'),
        source: 'manual',
        connectorId: null,
        connectorName: '',
        externalId: null,
        custom: {},
        updatedAt: new Date().toISOString()
      }, check.value);
      if (!rec.unit && grp && grp.defaultUnit) rec.unit = grp.defaultUnit;
      state.records.unshift(rec);
      emit();
      return { ok: true, record: rec };
    },

    updateRecord: function (id, input) {
      var idx = state.records.findIndex(function (r) { return r.id === id; });
      if (idx === -1) return { ok: false, error: '未找到该记录' };
      var check = Engine.validateRecordInput(input);
      if (!check.ok) return check;
      state.records[idx] = Object.assign({}, state.records[idx], check.value, {
        updatedAt: new Date().toISOString()
      });
      emit();
      return { ok: true, record: state.records[idx] };
    },

    duplicateRecord: function (id) {
      var src = state.records.find(function (r) { return r.id === id; });
      if (!src) return null;
      var copy = Object.assign({}, src, {
        id: Engine.makeId('rec'),
        title: src.title + ' (副本)',
        source: 'manual',
        connectorId: null,
        connectorName: '',
        externalId: null,
        updatedAt: new Date().toISOString()
      });
      state.records.unshift(copy);
      emit();
      return copy;
    },

    deleteRecord: function (id) {
      state.records = state.records.filter(function (r) { return r.id !== id; });
      emit();
    },

    /* ---------------- API Connectors (外部 API 对接口) ---------------- */
    getConnector: function (id) {
      return state.connectors.find(function (c) { return c.id === id; }) || null;
    },

    saveConnector: function (input) {
      var name = String((input && input.name) || '').trim();
      if (!name) return { ok: false, error: '请输入接口名称' };
      var urlCheck = Engine.validateUrl(input && input.url);
      if (!urlCheck.ok) return urlCheck;

      var headers = Array.isArray(input.headers)
        ? input.headers.filter(function (h) { return h && String(h.key || '').trim() !== ''; })
            .map(function (h) { return { key: String(h.key).trim(), value: String(h.value || '').trim() }; })
        : [];

      var clean = {
        name: name.slice(0, 60),
        method: (String(input.method || 'GET').toUpperCase() === 'POST') ? 'POST' : 'GET',
        url: urlCheck.url,
        headers: headers,
        body: String(input.body || ''),
        arrayPath: String(input.arrayPath || '').trim(),
        defaultGroupId: String(input.defaultGroupId || (state.groups[0] ? state.groups[0].id : '')),
        defaultUnit: String(input.defaultUnit || '').trim().slice(0, 20),
        autoCreateGroups: !!input.autoCreateGroups,
        syncMode: (input.syncMode === 'replace' || input.syncMode === 'append') ? input.syncMode : 'upsert',
        mapping: Object.assign({
          externalId: '',
          title: '',
          value: '',
          unit: '',
          group: '',
          status: '',
          date: '',
          note: ''
        }, input.mapping || {})
      };

      if (input.id) {
        var idx = state.connectors.findIndex(function (c) { return c.id === input.id; });
        if (idx !== -1) {
          state.connectors[idx] = Object.assign({}, state.connectors[idx], clean);
          emit();
          return { ok: true, connector: state.connectors[idx] };
        }
      }

      var created = Object.assign({
        id: Engine.makeId('conn'),
        lastSyncAt: null,
        lastStatus: '待同步',
        lastCount: 0,
        lastError: ''
      }, clean);
      state.connectors.unshift(created);
      emit();
      return { ok: true, connector: created };
    },

    deleteConnector: function (id) {
      state.connectors = state.connectors.filter(function (c) { return c.id !== id; });
      emit();
    },

    fetchExternalJson: async function (config) {
      var urlCheck = Engine.validateUrl(config.url);
      if (!urlCheck.ok) return { ok: false, error: urlCheck.error, corsHint: false };

      var headers = { 'Accept': 'application/json' };
      (config.headers || []).forEach(function (h) {
        if (h && h.key) headers[h.key] = h.value || '';
      });

      var opts = {
        method: config.method === 'POST' ? 'POST' : 'GET',
        headers: headers
      };
      if (opts.method === 'POST' && config.body) {
        opts.body = config.body;
        if (!headers['Content-Type']) headers['Content-Type'] = 'application/json';
      }

      var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = controller ? setTimeout(function () { controller.abort(); }, 12000) : null;
      if (controller) opts.signal = controller.signal;

      var started = Date.now();
      try {
        var res = await global.fetch(urlCheck.url, opts);
        var elapsed = Date.now() - started;
        if (!res.ok) {
          return {
            ok: false,
            error: 'HTTP ' + res.status + ' ' + (res.statusText || '请求失败'),
            status: res.status,
            elapsed: elapsed,
            corsHint: false
          };
        }
        var text = await res.text();
        var json;
        try {
          json = JSON.parse(text);
        } catch (parseErr) {
          return {
            ok: false,
            error: '响应内容不是合法 JSON（前 120 字：' + text.slice(0, 120) + '）',
            elapsed: elapsed,
            corsHint: false
          };
        }
        return { ok: true, payload: json, status: res.status, elapsed: elapsed };
      } catch (err) {
        var elapsedErr = Date.now() - started;
        var isAbort = err && err.name === 'AbortError';
        return {
          ok: false,
          error: isAbort
            ? '请求超时（超过 12 秒）'
            : '浏览器无法直接访问该接口（可能是目标站点未开放 CORS 跨域或网络受限）',
          elapsed: elapsedErr,
          corsHint: !isAbort
        };
      } finally {
        if (timer) clearTimeout(timer);
      }
    },

    applyMappedPayload: function (connectorId, connectorConfig, payload) {
      var mapped = Engine.mapPayloadToRecords(payload, {
        connectorId: connectorId || 'manual_json',
        connectorName: connectorConfig.name || 'JSON 映射导入',
        arrayPath: connectorConfig.arrayPath,
        defaultGroupId: connectorConfig.defaultGroupId,
        defaultUnit: connectorConfig.defaultUnit,
        autoCreateGroups: connectorConfig.autoCreateGroups,
        mapping: connectorConfig.mapping
      }, state.groups);

      if (mapped.newGroups.length > 0) {
        state.groups = state.groups.concat(mapped.newGroups);
      }

      var merged = Engine.mergeSyncedRecords(
        state.records,
        mapped.records,
        connectorConfig.syncMode || 'upsert',
        connectorId
      );
      state.records = merged.records;

      var now = new Date().toISOString();
      var summary = '解析 ' + mapped.rowsFound + ' 条 · 新增 ' + merged.added + ' · 更新 ' + merged.updated + (mapped.newGroups.length ? ' · 自动建组 ' + mapped.newGroups.length : '');

      if (connectorId) {
        var conn = this.getConnector(connectorId);
        if (conn) {
          conn.lastSyncAt = now;
          conn.lastStatus = '已同步';
          conn.lastCount = mapped.rowsFound;
          conn.lastError = '';
        }
      }

      state.syncLogs.unshift({
        id: Engine.makeId('log'),
        connectorId: connectorId || 'manual_json',
        connectorName: connectorConfig.name || 'JSON 映射导入',
        timestamp: now,
        ok: true,
        summary: summary
      });
      state.syncLogs = state.syncLogs.slice(0, 40);

      emit();
      return {
        ok: true,
        rowsFound: mapped.rowsFound,
        added: merged.added,
        updated: merged.updated,
        newGroups: mapped.newGroups,
        summary: summary
      };
    },

    syncConnectorNow: async function (id) {
      var conn = this.getConnector(id);
      if (!conn) return { ok: false, error: '未找到该 API 接口' };
      var res = await this.fetchExternalJson(conn);
      if (!res.ok) {
        var now = new Date().toISOString();
        conn.lastSyncAt = now;
        conn.lastStatus = '同步失败';
        conn.lastError = res.error;
        state.syncLogs.unshift({
          id: Engine.makeId('log'),
          connectorId: conn.id,
          connectorName: conn.name,
          timestamp: now,
          ok: false,
          summary: res.error
        });
        state.syncLogs = state.syncLogs.slice(0, 40);
        emit();
        return res;
      }
      return this.applyMappedPayload(conn.id, conn, res.payload);
    },

    /* ---------------- Documents (TXT / Markdown 文档笔记) ---------------- */
    getDocument: function (id) {
      return state.documents.find(function (d) { return d.id === id; }) || null;
    },

    addDocument: function (input) {
      var fmt = (input && input.format === 'txt') ? 'txt' : 'md';
      var doc = {
        id: Engine.makeId('doc'),
        title: String((input && input.title) || (fmt === 'txt' ? '未命名文本' : '未命名文档')).trim().slice(0, 120),
        format: fmt,
        groupId: String((input && input.groupId) || (state.groups[0] ? state.groups[0].id : '')),
        source: (input && input.source === 'api') ? 'api' : 'manual',
        connectorName: String((input && input.connectorName) || ''),
        content: String((input && input.content) || ''),
        updatedAt: new Date().toISOString()
      };
      state.documents.unshift(doc);
      emit();
      return doc;
    },

    updateDocument: function (id, patch) {
      var idx = state.documents.findIndex(function (d) { return d.id === id; });
      if (idx === -1) return null;
      state.documents[idx] = Object.assign({}, state.documents[idx], patch || {}, {
        updatedAt: new Date().toISOString()
      });
      emit();
      return state.documents[idx];
    },

    deleteDocument: function (id) {
      state.documents = state.documents.filter(function (d) { return d.id !== id; });
      emit();
    },

    importApiToDocument: async function (connectorId) {
      var conn = this.getConnector(connectorId);
      if (!conn) return { ok: false, error: '未找到该 API 接口' };
      var res = await this.fetchExternalJson(conn);
      if (!res.ok) return res;
      var md = Engine.formatPayloadAsMarkdown(conn.name + ' 响应快照', conn.url, res.payload, conn.arrayPath);
      var doc = this.addDocument({
        title: conn.name + ' (' + new Date().toISOString().slice(5, 16).replace('T', ' ') + ')',
        format: 'md',
        groupId: conn.defaultGroupId || (state.groups[0] ? state.groups[0].id : ''),
        source: 'api',
        connectorName: conn.name,
        content: md
      });
      return { ok: true, doc: doc };
    },

    addRecordsBulk: function (records) {
      if (!Array.isArray(records) || !records.length) return 0;
      state.records = records.concat(state.records);
      emit();
      return records.length;
    },

    /* ---------------- Product x Metric Comparisons (up to 10 tables) ---------------- */
    MAX_COMPARISONS: 10,

    getComparisons: function () {
      return Array.isArray(state.comparisons) ? state.comparisons : [];
    },

    canAddComparison: function () {
      return this.getComparisons().length < this.MAX_COMPARISONS;
    },

    getComparison: function (id) {
      return this.getComparisons().find(function (c) { return c.id === id; }) || null;
    },

    addComparison: function (input) {
      if (!Array.isArray(state.comparisons)) state.comparisons = [];
      if (state.comparisons.length >= this.MAX_COMPARISONS) return null;
      var o = input || {};
      var nextNum = state.comparisons.length + 1;
      var cmp = {
        id: Engine.makeId('cmp'),
        title: String(o.title || ('对比表 ' + nextNum)).trim().slice(0, 80),
        chartType: o.chartType === 'bar' ? 'bar' : 'spot',
        metricMeta: o.metricMeta && typeof o.metricMeta === 'object' ? o.metricMeta : { _unit: '分' },
        markdown: String(o.markdown || [
          '| 时间 | A | B | C | D | E |',
          '| ---- | - | - | - | - | - |',
          '| 1月  | 72 | 88 | 64 | 95 | 81 |',
          '| 2月  | 76 | 84 | 70 | 89 | 85 |',
          '| 3月  | 81 | 91 | 68 | 93 | 79 |'
        ].join('\n')),
        updatedAt: new Date().toISOString()
      };
      state.comparisons.unshift(cmp);
      emit();
      return cmp;
    },

    updateComparison: function (id, patch) {
      if (!Array.isArray(state.comparisons)) state.comparisons = [];
      var idx = state.comparisons.findIndex(function (c) { return c.id === id; });
      if (idx === -1) return null;
      state.comparisons[idx] = Object.assign({}, state.comparisons[idx], patch || {}, {
        updatedAt: new Date().toISOString()
      });
      emit();
      return state.comparisons[idx];
    },

    deleteComparison: function (id) {
      if (!Array.isArray(state.comparisons)) return;
      state.comparisons = state.comparisons.filter(function (c) { return c.id !== id; });
      emit();
    },

    /* ---------------- Backup Export / Import / Reset ---------------- */
    exportBackupJson: function () {
      return JSON.stringify(state, null, 2);
    },

    importBackupJson: function (jsonText) {
      var parsed;
      try {
        parsed = JSON.parse(jsonText);
      } catch (e) {
        return { ok: false, error: 'JSON 格式无效，无法解析' };
      }
      if (!parsed || !Array.isArray(parsed.groups) || !Array.isArray(parsed.records)) {
        return { ok: false, error: '备份文件缺少 groups 或 records 数组' };
      }
      var seed = createSeedState();
      state = {
        version: 1,
        settings: Object.assign({}, seed.settings, parsed.settings || {}),
        groups: parsed.groups,
        records: parsed.records,
        connectors: Array.isArray(parsed.connectors) ? parsed.connectors : [],
        syncLogs: Array.isArray(parsed.syncLogs) ? parsed.syncLogs : [],
        documents: Array.isArray(parsed.documents) ? parsed.documents : seed.documents,
        comparisons: Array.isArray(parsed.comparisons) ? parsed.comparisons : seed.comparisons
      };
      applyThemeAndDensity();
      emit();
      return { ok: true };
    },

    resetDemo: function () {
      state = createSeedState();
      applyThemeAndDensity();
      emit();
      return state;
    }
  };

  global.DeskStore = Store;
})(window);
