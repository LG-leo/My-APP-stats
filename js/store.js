/* ==========================================================================
   DeskGrid — macOS Workspace Reactive Store (localStorage persisted)
   Manages Groups (组类别), Records (手动/API 数据), API Connectors (对接口),
   Sync History, Appearance Settings & Real Fetch Pipeline.
   ========================================================================== */

(function (global) {
  'use strict';

  var STORAGE_KEY = 'deskgrid.macos.v1';
  var UNDO_KEY = 'deskgrid.macos.undo.v1';
  var UNDO_TTL_MS = 120 * 1000; // 临时撤回快照有效期：2 分钟
  var MAX_UNDO_ITEMS = 15;      // 撤回栈上限（空间紧张时自动收敛到 5 条）
  var Engine = global.DeskDataEngine;
  var undoStack = [];
  var undoListeners = [];
  var lastAutoUndo = null;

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
        wallpaper: 'aurora',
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

  /* ---------------- 存储配额预警、IndexedDB 安全镜像与跨端文件同步 ---------------- */
  var QUOTA_BYTES = 5 * 1024 * 1024;
  var IDB_NAME = 'deskgrid_backup_db';
  var IDB_STORE = 'snapshots';
  var IDB_STATE_KEY = 'latest_state';
  var IDB_HANDLE_KEY = 'sync_file_handle';
  var storageListeners = [];
  var lastStorageWarning = null;
  var idbMirrorTimer = null;
  var syncPushTimer = null;
  var editUndoLastKey = '';
  var editUndoLastAt = 0;
  var idbLastSavedAt = null;
  var cachedSyncHandle = null;

  /** 计算字符串 UTF-8 字节长度，用于估算 localStorage 占用 */
  function byteLength(str) {
    if (!str) return 0;
    try { return new Blob([str]).size; } catch (e) { return str.length * 2; }
  }

  /** 汇总当前存储占用比例、健康等级、IndexedDB 备份时间与同步文件状态 */
  function getStorageStats() {
    var dataRaw = '';
    var undoRaw = '';
    try {
      dataRaw = (global.localStorage && global.localStorage.getItem(STORAGE_KEY)) || '';
      undoRaw = (global.localStorage && global.localStorage.getItem(UNDO_KEY)) || '';
    } catch (e) {}
    var dataBytes = byteLength(dataRaw);
    var undoBytes = byteLength(undoRaw);
    var totalBytes = dataBytes + undoBytes;
    var percent = Math.min(100, Math.round((totalBytes / QUOTA_BYTES) * 100));
    var level = percent >= 88 ? 'critical' : (percent >= 70 ? 'warn' : 'ok');
    return {
      dataBytes: dataBytes,
      undoBytes: undoBytes,
      totalBytes: totalBytes,
      quotaBytes: QUOTA_BYTES,
      percent: percent,
      level: level,
      lastWarning: lastStorageWarning,
      idbLastSavedAt: idbLastSavedAt,
      hasSyncHandle: !!cachedSyncHandle,
      syncFileName: cachedSyncHandle ? cachedSyncHandle.name : ''
    };
  }

  function emitStorage(warningMsg) {
    if (warningMsg !== undefined) lastStorageWarning = warningMsg;
    var stats = getStorageStats();
    for (var i = 0; i < storageListeners.length; i++) {
      try { storageListeners[i](stats); } catch (e) {}
    }
  }

  function openBackupDB() {
    return new Promise(function (resolve, reject) {
      if (!global.indexedDB) {
        reject(new Error('当前环境不支持 IndexedDB'));
        return;
      }
      var req = global.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('IndexedDB 打开失败')); };
    });
  }

  function idbPut(key, val) {
    return openBackupDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(val, key);
        tx.oncomplete = function () { db.close(); resolve(true); };
        tx.onerror = function () { db.close(); reject(tx.error); };
      });
    });
  }

  function idbGet(key) {
    return openBackupDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(IDB_STORE, 'readonly');
        var req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = function () { db.close(); resolve(req.result || null); };
        req.onerror = function () { db.close(); reject(req.error); };
      });
    });
  }

  function idbDelete(key) {
    return openBackupDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(key);
        tx.oncomplete = function () { db.close(); resolve(true); };
        tx.onerror = function () { db.close(); reject(tx.error); };
      });
    });
  }

  function scheduleIdbMirror() {
    if (idbMirrorTimer) clearTimeout(idbMirrorTimer);
    idbMirrorTimer = setTimeout(function () {
      var ts = new Date().toISOString();
      idbPut(IDB_STATE_KEY, {
        savedAt: ts,
        payload: JSON.stringify(state)
      }).then(function () {
        idbLastSavedAt = ts;
        emitStorage();
      }).catch(function () {});
    }, 600);
  }

  function scheduleSyncFilePush() {
    if (!cachedSyncHandle) return;
    if (syncPushTimer) clearTimeout(syncPushTimer);
    syncPushTimer = setTimeout(function () {
      if (!cachedSyncHandle) return;
      writeToHandle(cachedSyncHandle, JSON.stringify(state, null, 2)).catch(function () {});
    }, 1200);
  }

  function writeToHandle(handle, text) {
    return handle.createWritable().then(function (writable) {
      return writable.write(text).then(function () { return writable.close(); });
    });
  }

  function hydrateBackupMeta() {
    idbGet(IDB_STATE_KEY).then(function (rec) {
      if (rec && rec.savedAt) {
        idbLastSavedAt = rec.savedAt;
        emitStorage();
      }
    }).catch(function () {});
    idbGet(IDB_HANDLE_KEY).then(function (handle) {
      if (handle && handle.name) {
        cachedSyncHandle = handle;
        emitStorage();
      }
    }).catch(function () {});
  }

  /** 持久化主状态到 localStorage；空间不足时自动裁剪旧撤回快照并触发 IndexedDB 安全镜像 */
  function persist() {
    var serialized = '';
    try {
      serialized = JSON.stringify(state);
    } catch (e) {
      emitStorage('数据序列化失败，请检查内容');
      return false;
    }
    var ok = false;
    try {
      if (global.localStorage) {
        global.localStorage.setItem(STORAGE_KEY, serialized);
        ok = true;
      }
    } catch (e) {
      // QuotaExceededError: aggressively shed undo snapshots and retry once
      while (undoStack.length > 0 && !ok) {
        undoStack.pop();
        try {
          global.localStorage.setItem(UNDO_KEY, JSON.stringify(undoStack));
          global.localStorage.setItem(STORAGE_KEY, serialized);
          ok = true;
        } catch (retryErr) {}
      }
      if (!ok) {
        emitStorage('本地空间已满！已自动将完整数据镜像到安全备份区，请立即在「偏好设置」导出 JSON 备份。');
        scheduleIdbMirror();
        return false;
      }
      emitStorage('本地空间偏紧，已自动清理旧撤回快照以保证数据保存成功。');
    }
    scheduleIdbMirror();
    scheduleSyncFilePush();
    if (ok) {
      var stats = getStorageStats();
      if (stats.level === 'critical') {
        emitStorage('本地存储已达 ' + stats.percent + '%，建议尽快导出 JSON 备份或清理旧文档。');
      } else if (stats.level === 'ok' && lastStorageWarning && lastStorageWarning.indexOf('空间') !== -1) {
        emitStorage(null);
      } else {
        emitStorage();
      }
    }
    return ok;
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
    var wp = state.settings.wallpaper || 'aurora';
    document.documentElement.setAttribute('data-wallpaper', wp);
  }

  function pruneUndoStack() {
    var now = Date.now();
    var before = undoStack.length;
    undoStack = undoStack.filter(function (entry) {
      return entry && entry.expiresAt > now;
    });
    if (undoStack.length !== before) {
      saveUndoStack();
      emitUndo();
    }
  }

  function loadUndoStack() {
    try {
      var raw = global.localStorage.getItem(UNDO_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        var now = Date.now();
        undoStack = parsed.filter(function (e) {
          return e && e.id && e.snapshot && e.expiresAt > now;
        }).slice(0, MAX_UNDO_ITEMS);
      } else {
        undoStack = [];
      }
    } catch (e) {
      undoStack = [];
    }
  }

  function saveUndoStack() {
    try {
      global.localStorage.setItem(UNDO_KEY, JSON.stringify(undoStack.slice(0, MAX_UNDO_ITEMS)));
    } catch (e) {
      // Trim oldest snapshots until it fits inside localStorage
      while (undoStack.length > 1) {
        undoStack.pop();
        try {
          global.localStorage.setItem(UNDO_KEY, JSON.stringify(undoStack));
          return;
        } catch (err2) {}
      }
    }
  }

  function emitUndo() {
    for (var i = 0; i < undoListeners.length; i++) {
      try { undoListeners[i](undoStack); } catch (e) {}
    }
  }

  function captureUndo(label, isAuto) {
    pruneUndoStack();
    var now = Date.now();
    var dataSnapshot = {
      groups: state.groups,
      records: state.records,
      connectors: state.connectors,
      syncLogs: state.syncLogs,
      documents: state.documents,
      comparisons: state.comparisons
    };
    var snapStr = JSON.stringify(dataSnapshot);
    // Avoid duplicating identical consecutive snapshots (saves localStorage quota!)
    if (undoStack.length && undoStack[0].snapshot === snapStr) {
      undoStack[0].expiresAt = now + UNDO_TTL_MS;
      undoStack[0].label = String(label || undoStack[0].label).slice(0, 80);
      saveUndoStack();
      if (isAuto !== false) {
        lastAutoUndo = { id: undoStack[0].id, label: undoStack[0].label, ts: now };
      }
      emitUndo();
      return undoStack[0];
    }
    var entry = {
      id: Engine.makeId('undo'),
      label: String(label || '临时快照').slice(0, 80),
      createdAt: now,
      expiresAt: now + UNDO_TTL_MS,
      snapshot: snapStr
    };
    undoStack.unshift(entry);
    // Dynamically limit snapshot stack when storage gets tight
    var stats = getStorageStats();
    var dynamicMax = stats.percent >= 70 ? 5 : MAX_UNDO_ITEMS;
    if (undoStack.length > dynamicMax) {
      undoStack = undoStack.slice(0, dynamicMax);
    }
    saveUndoStack();
    if (isAuto !== false) {
      lastAutoUndo = { id: entry.id, label: entry.label, ts: now };
    }
    emitUndo();
    return entry;
  }

  /** 在单条记录/组类别等连续编辑前按 10 秒窗口防抖写入撤回快照，避免打字塞满快照栈 */
  function captureUndoBeforeEdit(editKey, label) {
    var now = Date.now();
    if (editUndoLastKey === editKey && (now - editUndoLastAt) < 10000) {
      return;
    }
    editUndoLastKey = editKey;
    editUndoLastAt = now;
    captureUndo(label, true);
  }

  loadState();
  loadUndoStack();
  hydrateBackupMeta();

  var Store = {
    STORAGE_KEY: STORAGE_KEY,
    UNDO_TTL_MS: UNDO_TTL_MS,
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

    subscribeUndo: function (fn) {
      if (typeof fn === 'function') undoListeners.push(fn);
      return function () {
        undoListeners = undoListeners.filter(function (f) { return f !== fn; });
      };
    },

    subscribeStorage: function (fn) {
      if (typeof fn === 'function') storageListeners.push(fn);
      return function () {
        storageListeners = storageListeners.filter(function (f) { return f !== fn; });
      };
    },

    getStorageStats: getStorageStats,

    mirrorToIndexedDB: function () {
      var ts = new Date().toISOString();
      return idbPut(IDB_STATE_KEY, {
        savedAt: ts,
        payload: JSON.stringify(state)
      }).then(function () {
        idbLastSavedAt = ts;
        emitStorage();
        return { ok: true, savedAt: ts };
      }).catch(function (err) {
        return { ok: false, error: err && err.message ? err.message : '镜像写入失败' };
      });
    },

    restoreFromIndexedDB: function () {
      return idbGet(IDB_STATE_KEY).then(function (rec) {
        if (!rec || !rec.payload) {
          return { ok: false, error: '尚未找到 IndexedDB 镜像备份' };
        }
        var res = Store.importBackupJson(rec.payload);
        if (res.ok) return { ok: true, savedAt: rec.savedAt };
        return res;
      }).catch(function (err) {
        return { ok: false, error: err && err.message ? err.message : '读取镜像备份失败' };
      });
    },

    supportsFileSync: function () {
      return typeof global.showSaveFilePicker === 'function' && typeof global.showOpenFilePicker === 'function';
    },

    bindSyncFile: async function () {
      if (!this.supportsFileSync()) {
        return { ok: false, error: '当前浏览器不支持直接绑定本地文件（推荐使用 Chrome / Edge / Mac 桌面版，或使用下方 JSON 智能合并导入）' };
      }
      try {
        var handle = await global.showSaveFilePicker({
          suggestedName: 'deskgrid-sync.json',
          types: [{ description: 'DeskGrid 同步文件', accept: { 'application/json': ['.json'] } }]
        });
        cachedSyncHandle = handle;
        await idbPut(IDB_HANDLE_KEY, handle);
        await writeToHandle(handle, JSON.stringify(state, null, 2));
        emitStorage();
        return { ok: true, name: handle.name };
      } catch (err) {
        if (err && err.name === 'AbortError') return { ok: false, cancelled: true };
        return { ok: false, error: err && err.message ? err.message : '绑定同步文件失败' };
      }
    },

    pickAndBindExistingSyncFile: async function () {
      if (!this.supportsFileSync()) {
        return { ok: false, error: '当前浏览器不支持直接选择同步文件，请使用 JSON 智能合并导入' };
      }
      try {
        var handles = await global.showOpenFilePicker({
          types: [{ description: 'DeskGrid 同步文件', accept: { 'application/json': ['.json'] } }],
          multiple: false
        });
        var handle = handles && handles[0];
        if (!handle) return { ok: false, cancelled: true };
        cachedSyncHandle = handle;
        await idbPut(IDB_HANDLE_KEY, handle);
        emitStorage();
        return await this.pullFromSyncFile();
      } catch (err) {
        if (err && err.name === 'AbortError') return { ok: false, cancelled: true };
        return { ok: false, error: err && err.message ? err.message : '打开同步文件失败' };
      }
    },

    pushToSyncFile: async function () {
      if (!cachedSyncHandle) return { ok: false, error: '尚未绑定同步文件' };
      try {
        if (cachedSyncHandle.requestPermission) {
          var perm = await cachedSyncHandle.requestPermission({ mode: 'readwrite' });
          if (perm !== 'granted') return { ok: false, error: '未获得文件写入权限' };
        }
        await writeToHandle(cachedSyncHandle, JSON.stringify(state, null, 2));
        emitStorage();
        return { ok: true, name: cachedSyncHandle.name };
      } catch (err) {
        return { ok: false, error: err && err.message ? err.message : '写入同步文件失败' };
      }
    },

    pullFromSyncFile: async function () {
      if (!cachedSyncHandle) return { ok: false, error: '尚未绑定同步文件' };
      try {
        if (cachedSyncHandle.requestPermission) {
          var perm = await cachedSyncHandle.requestPermission({ mode: 'readwrite' });
          if (perm !== 'granted') return { ok: false, error: '未获得文件读取权限' };
        }
        var file = await cachedSyncHandle.getFile();
        var text = await file.text();
        var mergeRes = this.mergeBackupJson(text);
        if (!mergeRes.ok) return mergeRes;
        // Write merged result back so both devices stay in sync
        await writeToHandle(cachedSyncHandle, JSON.stringify(state, null, 2));
        return mergeRes;
      } catch (err) {
        return { ok: false, error: err && err.message ? err.message : '读取同步文件失败' };
      }
    },

    unbindSyncFile: function () {
      cachedSyncHandle = null;
      return idbDelete(IDB_HANDLE_KEY).then(function () {
        emitStorage();
        return { ok: true };
      }).catch(function () {
        emitStorage();
        return { ok: true };
      });
    },

    getUndoEntries: function () {
      pruneUndoStack();
      var now = Date.now();
      return undoStack.map(function (e) {
        return {
          id: e.id,
          label: e.label,
          createdAt: e.createdAt,
          expiresAt: e.expiresAt,
          remainingMs: Math.max(0, e.expiresAt - now)
        };
      });
    },

    consumeRecentAutoUndo: function (maxAgeMs) {
      if (!lastAutoUndo) return null;
      var age = Date.now() - lastAutoUndo.ts;
      var picked = age <= (maxAgeMs || 600) ? lastAutoUndo : null;
      lastAutoUndo = null;
      return picked;
    },

    saveTempSnapshot: function (customLabel) {
      var label = String(customLabel || '手动暂存快照').trim() || '手动暂存快照';
      return captureUndo(label, false);
    },

    restoreUndo: function (undoId) {
      pruneUndoStack();
      var idx = undoStack.findIndex(function (e) { return e.id === undoId; });
      if (idx === -1) return { ok: false, error: '该临时记录已超过 2 分钟有效期并自动清理' };
      var target = undoStack[idx];
      var parsed;
      try {
        parsed = JSON.parse(target.snapshot);
      } catch (e) {
        undoStack.splice(idx, 1);
        saveUndoStack();
        emitUndo();
        return { ok: false, error: '快照数据解析失败' };
      }
      state = Object.assign({}, state, {
        groups: Array.isArray(parsed.groups) ? parsed.groups : state.groups,
        records: Array.isArray(parsed.records) ? parsed.records : state.records,
        connectors: Array.isArray(parsed.connectors) ? parsed.connectors : state.connectors,
        syncLogs: Array.isArray(parsed.syncLogs) ? parsed.syncLogs : state.syncLogs,
        documents: Array.isArray(parsed.documents) ? parsed.documents : state.documents,
        comparisons: Array.isArray(parsed.comparisons) ? parsed.comparisons : state.comparisons
      });
      undoStack.splice(idx, 1);
      saveUndoStack();
      lastAutoUndo = null;
      emit();
      emitUndo();
      return { ok: true, label: target.label };
    },

    undoLatest: function () {
      pruneUndoStack();
      if (!undoStack.length) return { ok: false, error: '暂无 2 分钟内可撤回的操作' };
      return this.restoreUndo(undoStack[0].id);
    },

    clearUndo: function () {
      undoStack = [];
      lastAutoUndo = null;
      saveUndoStack();
      emitUndo();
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
      captureUndoBeforeEdit('grp:' + id, '修改组类别「' + (state.groups[idx].name || '分组') + '」');
      state.groups[idx] = Object.assign({}, state.groups[idx], check.value, {
        updatedAt: new Date().toISOString()
      });
      emit();
      return { ok: true, group: state.groups[idx] };
    },

    deleteGroup: function (id, mode) {
      var idx = state.groups.findIndex(function (g) { return g.id === id; });
      if (idx === -1) return { ok: false, error: '未找到该组类别' };
      captureUndo('删除组类别「' + (state.groups[idx].name || '分组') + '」');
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
      captureUndoBeforeEdit('rec:' + id, '修改记录「' + (state.records[idx].title || '数据') + '」');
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
      var target = state.records.find(function (r) { return r.id === id; });
      if (target) captureUndo('删除记录「' + (target.title || '数据') + '」');
      state.records = state.records.filter(function (r) { return r.id !== id; });
      emit();
    },

    deleteRecordsBulk: function (ids) {
      if (!Array.isArray(ids) || !ids.length) return 0;
      var idSet = {};
      ids.forEach(function (id) { idSet[id] = true; });
      var before = state.records.length;
      captureUndo('批量删除 ' + ids.length + ' 条记录');
      state.records = state.records.filter(function (r) { return !idSet[r.id]; });
      emit();
      return before - state.records.length;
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
        useProxy: input.useProxy !== false,
        refreshMinutes: Math.max(0, Number(input.refreshMinutes) || 0),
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
        }, input.mapping || {}),
        updatedAt: new Date().toISOString()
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
      var target = state.connectors.find(function (c) { return c.id === id; });
      if (target) captureUndo('删除 API 接口「' + (target.name || '接口') + '」');
      state.connectors = state.connectors.filter(function (c) { return c.id !== id; });
      emit();
    },

    /** 请求外部 JSON 接口：默认优先走同源 /api/proxy 去跨域，瞬态 502-504 自动重试 1 次 */
    fetchExternalJson: async function (config) {
      var urlCheck = Engine.validateUrl(config.url);
      if (!urlCheck.ok) return { ok: false, error: urlCheck.error, corsHint: false };

      var headers = { 'Accept': 'application/json' };
      (config.headers || []).forEach(function (h) {
        if (h && h.key) headers[h.key] = h.value || '';
      });
      var method = config.method === 'POST' ? 'POST' : 'GET';
      if (method === 'POST' && config.body && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
      }

      var isHttpOrigin = global.location && (global.location.protocol === 'http:' || global.location.protocol === 'https:');
      var useProxy = isHttpOrigin && config.useProxy !== false;

      async function doAttempt() {
        var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        var timer = controller ? setTimeout(function () { controller.abort(); }, 12000) : null;
        var started = Date.now();
        try {
          var res;
          if (useProxy) {
            res = await global.fetch('/api/proxy', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'DeskGrid'
              },
              body: JSON.stringify({
                url: urlCheck.url,
                method: method,
                headers: headers,
                body: method === 'POST' ? (config.body || '') : ''
              }),
              signal: controller ? controller.signal : undefined
            });
            var elapsedProxy = Date.now() - started;
            var proxyJson = null;
            try { proxyJson = await res.json(); } catch (pjErr) {}
            if (!res.ok || !proxyJson || !proxyJson.ok) {
              var msg = (proxyJson && proxyJson.error) ? proxyJson.error : ('代理返回 HTTP ' + res.status);
              return {
                ok: false,
                error: msg,
                status: (proxyJson && proxyJson.status) || res.status,
                elapsed: elapsedProxy,
                retryable: res.status >= 502 && res.status <= 504,
                corsHint: false
              };
            }
            return {
              ok: true,
              payload: proxyJson.payload,
              status: proxyJson.status || 200,
              elapsed: elapsedProxy,
              viaProxy: true
            };
          }

          var opts = { method: method, headers: headers };
          if (method === 'POST' && config.body) opts.body = config.body;
          if (controller) opts.signal = controller.signal;
          res = await global.fetch(urlCheck.url, opts);
          var elapsed = Date.now() - started;
          if (!res.ok) {
            return {
              ok: false,
              error: 'HTTP ' + res.status + ' ' + (res.statusText || '请求失败'),
              status: res.status,
              elapsed: elapsed,
              retryable: res.status >= 502 && res.status <= 504,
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
              retryable: false,
              corsHint: false
            };
          }
          return { ok: true, payload: json, status: res.status, elapsed: elapsed, viaProxy: false };
        } catch (err) {
          var elapsedErr = Date.now() - started;
          var isAbort = err && err.name === 'AbortError';
          return {
            ok: false,
            error: isAbort
              ? '请求超时（超过 12 秒）'
              : (useProxy ? '无法连接到本地代理服务，请检查网络或切换直连模式' : '浏览器无法直接访问该接口（可能是目标站点未开放 CORS 跨域或网络受限）'),
            elapsed: elapsedErr,
            retryable: !isAbort,
            corsHint: !isAbort && !useProxy
          };
        } finally {
          if (timer) clearTimeout(timer);
        }
      }

      var first = await doAttempt();
      if (!first.ok && first.retryable) {
        await new Promise(function (r) { setTimeout(r, 800); });
        return await doAttempt();
      }
      return first;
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
      captureUndoBeforeEdit('doc:' + id, '修改文档「' + (state.documents[idx].title || '文档') + '」');
      state.documents[idx] = Object.assign({}, state.documents[idx], patch || {}, {
        updatedAt: new Date().toISOString()
      });
      emit();
      return state.documents[idx];
    },

    deleteDocument: function (id) {
      var target = state.documents.find(function (d) { return d.id === id; });
      if (target) captureUndo('删除文档「' + (target.title || '文档') + '」');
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
      captureUndo('批量导入 ' + records.length + ' 条数据');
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
      captureUndoBeforeEdit('cmp:' + id, '修改对比表「' + (state.comparisons[idx].title || '对比表') + '」');
      state.comparisons[idx] = Object.assign({}, state.comparisons[idx], patch || {}, {
        updatedAt: new Date().toISOString()
      });
      emit();
      return state.comparisons[idx];
    },

    deleteComparison: function (id) {
      if (!Array.isArray(state.comparisons)) return;
      var target = state.comparisons.find(function (c) { return c.id === id; });
      if (target) captureUndo('删除对比表「' + (target.title || '对比表') + '」');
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
      captureUndo('导入备份前快照');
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

    mergeBackupJson: function (jsonText) {
      var parsed;
      try {
        parsed = JSON.parse(jsonText);
      } catch (e) {
        return { ok: false, error: 'JSON 格式无效，无法解析' };
      }
      if (!parsed || !Array.isArray(parsed.groups) || !Array.isArray(parsed.records)) {
        return { ok: false, error: '同步文件缺少 groups 或 records 数组' };
      }
      captureUndo('智能合并同步前快照');
      var mergedRes = Engine.mergeWorkspaceStates(state, parsed, this.MAX_COMPARISONS);
      state = mergedRes.merged;
      applyThemeAndDensity();
      emit();
      return { ok: true, stats: mergedRes.stats };
    },

    resetDemo: function () {
      captureUndo('恢复示例数据前快照');
      state = createSeedState();
      applyThemeAndDensity();
      emit();
      return state;
    }
  };

  global.DeskStore = Store;
})(window);
