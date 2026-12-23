/* ==========================================================================
   Pure Data Engine — Path Extraction, API Field Mapping, Upsert & CSV
   Zero DOM dependencies · Compatible with Browser global & Node.js tests
   ========================================================================== */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.DeskDataEngine = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VALID_COLORS = ['blue', 'teal', 'indigo', 'amber', 'rose', 'green', 'slate'];
  var VALID_STATUSES = ['active', 'pending', 'done', 'archived'];

  function sanitizeColor(c) {
    return VALID_COLORS.indexOf(c) !== -1 ? c : 'blue';
  }

  function sanitizeStatus(s) {
    var raw = String(s || '').trim().toLowerCase();
    if (raw === 'active' || raw === '活跃' || raw === '进行中' || raw === '正常' || raw === 'ok' || raw === 'online' || raw === 'enabled') return 'active';
    if (raw === 'pending' || raw === '待处理' || raw === '等待' || raw === '草稿' || raw === 'warning' || raw === 'open') return 'pending';
    if (raw === 'done' || raw === '已完成' || raw === '完成' || raw === '已结算' || raw === 'paid' || raw === 'completed' || raw === 'success') return 'done';
    if (raw === 'archived' || raw === '已归档' || raw === '停用' || raw === '已关闭' || raw === 'closed' || raw === 'disabled') return 'archived';
    return 'active';
  }

  function statusLabel(s) {
    switch (sanitizeStatus(s)) {
      case 'active': return '活跃';
      case 'pending': return '待处理';
      case 'done': return '已完成';
      case 'archived': return '已归档';
      default: return '活跃';
    }
  }

  function validateUrl(url) {
    var trimmed = String(url || '').trim();
    if (!trimmed) return { ok: false, error: '请输入 API 地址' };
    try {
      var parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return { ok: false, error: '仅支持 http:// 或 https:// 协议地址' };
      }
      return { ok: true, url: parsed.toString() };
    } catch (e) {
      return { ok: false, error: 'API 地址格式不正确，请输入完整 URL' };
    }
  }

  function getByPath(obj, path) {
    if (obj === null || obj === undefined) return undefined;
    var clean = String(path || '').trim();
    if (!clean || clean === '$' || clean === 'root') return obj;
    var normalized = clean.replace(/^\$\.?/, '').replace(/\[(\d+)\]/g, '.$1');
    var parts = normalized.split('.').filter(Boolean);
    var cur = obj;
    for (var i = 0; i < parts.length; i++) {
      if (cur === null || cur === undefined) return undefined;
      if (typeof cur !== 'object') return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }

  /**
   * Extract an array of row objects from arbitrary API JSON payloads.
   * Supports:
   * - Direct root array: [...]
   * - Nested array path: data.items
   * - Key-value map object: { rates: { USD: 0.14, EUR: 0.13 } } -> [{ key: 'USD', value: 0.14 }, ...]
   * - Single object fallback -> [obj]
   */
  function extractArray(payload, arrayPath) {
    var target = String(arrayPath || '').trim() ? getByPath(payload, arrayPath) : payload;
    if (target === undefined || target === null) return [];
    if (Array.isArray(target)) return target;

    if (typeof target === 'object') {
      // If user left arrayPath empty, inspect common wrapper keys automatically
      if (!String(arrayPath || '').trim()) {
        var candidates = ['items', 'data', 'results', 'records', 'list', 'rows', 'products', 'users', 'posts', 'entries'];
        for (var i = 0; i < candidates.length; i++) {
          if (Array.isArray(target[candidates[i]])) return target[candidates[i]];
        }
      }
      // Dictionary object (e.g., currency rates map)
      var keys = Object.keys(target);
      var allPrimitives = keys.length > 0 && keys.every(function (k) {
        var v = target[k];
        return v === null || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean';
      });
      if (allPrimitives) {
        return keys.map(function (k) {
          return { key: k, value: target[k] };
        });
      }
      return [target];
    }
    return [{ value: target }];
  }

  function collectKeys(rows, maxSamples) {
    var seen = {};
    var out = [];
    var limit = Math.min(rows.length, maxSamples || 10);

    function walk(obj, prefix, depth) {
      if (!obj || typeof obj !== 'object' || Array.isArray(obj) || depth > 2) return;
      var keys = Object.keys(obj);
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        var full = prefix ? prefix + '.' + k : k;
        var val = obj[k];
        if (!seen[full]) {
          seen[full] = true;
          out.push(full);
        }
        if (val && typeof val === 'object' && !Array.isArray(val) && depth < 2) {
          walk(val, full, depth + 1);
        }
      }
    }

    for (var i = 0; i < limit; i++) {
      walk(rows[i], '', 0);
    }
    return out;
  }

  function toNumber(val) {
    if (val === null || val === undefined || val === '') return 0;
    if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
    var cleaned = String(val).replace(/[,\s¥$€£%]/g, '');
    var n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }

  function slugId(prefix, raw) {
    var base = String(raw || '')
      .toLowerCase()
      .trim()
      .replace(/[^\w\u4e00-\u9fa5]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 28);
    return prefix + '_' + (base || Math.random().toString(36).slice(2, 8));
  }

  function makeId(prefix) {
    return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  /**
   * Transform an external API JSON payload into normalized records and discovered groups.
   */
  function mapPayloadToRecords(payload, config, existingGroups) {
    var cfg = config || {};
    var mapping = cfg.mapping || {};
    var rows = extractArray(payload, cfg.arrayPath);
    var groups = Array.isArray(existingGroups) ? existingGroups : [];
    var nowIso = cfg.nowIso || new Date().toISOString();
    var today = nowIso.slice(0, 10);

    var groupByName = {};
    var groupById = {};
    groups.forEach(function (g) {
      groupById[g.id] = g;
      groupByName[String(g.name || '').trim().toLowerCase()] = g;
    });

    var newGroups = [];
    var records = [];
    var defaultGroupId = cfg.defaultGroupId && groupById[cfg.defaultGroupId]
      ? cfg.defaultGroupId
      : (groups[0] ? groups[0].id : 'grp_default');

    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var rawTitle = mapping.title ? getByPath(row, mapping.title) : (row.title || row.name || row.key || row.id);
      var title = String(rawTitle === undefined || rawTitle === null || rawTitle === '' ? ('记录 #' + (i + 1)) : rawTitle).trim();

      var rawVal = mapping.value ? getByPath(row, mapping.value) : (row.value !== undefined ? row.value : (row.price !== undefined ? row.price : row.amount));
      var value = toNumber(rawVal);

      var rawUnit = mapping.unit ? getByPath(row, mapping.unit) : '';
      var rawNote = mapping.note ? getByPath(row, mapping.note) : '';
      var rawDate = mapping.date ? getByPath(row, mapping.date) : '';
      var rawStatus = mapping.status ? getByPath(row, mapping.status) : 'active';
      var rawExtId = mapping.externalId ? getByPath(row, mapping.externalId) : (row.id !== undefined ? row.id : (row.key !== undefined ? row.key : title));

      // Resolve group category mapping
      var targetGroupId = defaultGroupId;
      var rawGroupName = mapping.group ? getByPath(row, mapping.group) : '';
      if (rawGroupName !== undefined && rawGroupName !== null && String(rawGroupName).trim() !== '') {
        var gName = String(rawGroupName).trim();
        var gKey = gName.toLowerCase();
        if (groupByName[gKey]) {
          targetGroupId = groupByName[gKey].id;
        } else if (cfg.autoCreateGroups !== false) {
          var created = {
            id: slugId('grp_api', gName),
            name: gName,
            description: '由 API 接口「' + (cfg.connectorName || '未命名接口') + '」自动创建的组类别',
            color: VALID_COLORS[(groups.length + newGroups.length) % VALID_COLORS.length],
            defaultUnit: cfg.defaultUnit || '',
            sourceMode: 'api',
            fields: []
          };
          // Ensure unique id if collision
          while (groupById[created.id]) {
            created.id = created.id + '_' + (newGroups.length + 1);
          }
          groupById[created.id] = created;
          groupByName[gKey] = created;
          newGroups.push(created);
          targetGroupId = created.id;
        }
      }

      var resolvedGroup = groupById[targetGroupId];
      var unit = String(rawUnit || cfg.defaultUnit || (resolvedGroup && resolvedGroup.defaultUnit) || '').trim();
      var dateStr = String(rawDate || today).trim().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) dateStr = today;

      var extId = String(rawExtId === undefined || rawExtId === null ? i : rawExtId).trim();
      var connectorId = cfg.connectorId || 'manual_import';

      records.push({
        id: makeId('rec'),
        groupId: targetGroupId,
        title: title.slice(0, 140),
        value: value,
        unit: unit.slice(0, 24),
        status: sanitizeStatus(rawStatus),
        date: dateStr,
        note: String(rawNote || '').trim().slice(0, 600),
        source: 'api',
        connectorId: connectorId,
        connectorName: cfg.connectorName || 'API 接入',
        externalId: connectorId + '::' + extId,
        custom: {},
        updatedAt: nowIso
      });
    }

    return {
      rowsFound: rows.length,
      records: records,
      newGroups: newGroups
    };
  }

  /**
   * Merge newly synced API records into existing store records.
   * Manual records are always preserved.
   * Modes: 'upsert' (default) | 'replace' | 'append'
   */
  function mergeSyncedRecords(existingRecords, incomingRecords, mode, connectorId) {
    var existing = Array.isArray(existingRecords) ? existingRecords.slice() : [];
    var incoming = Array.isArray(incomingRecords) ? incomingRecords : [];
    var m = mode || 'upsert';

    if (m === 'replace' && connectorId) {
      var kept = existing.filter(function (r) {
        return !(r.source === 'api' && r.connectorId === connectorId);
      });
      return {
        records: incoming.concat(kept),
        added: incoming.length,
        updated: 0
      };
    }

    if (m === 'append') {
      return {
        records: incoming.concat(existing),
        added: incoming.length,
        updated: 0
      };
    }

    // Default: upsert by externalId (never overwrites manual records)
    var indexByExt = {};
    for (var i = 0; i < existing.length; i++) {
      if (existing[i].source === 'api' && existing[i].externalId) {
        indexByExt[existing[i].externalId] = i;
      }
    }

    var addedList = [];
    var updatedCount = 0;

    for (var j = 0; j < incoming.length; j++) {
      var inc = incoming[j];
      var idx = inc.externalId ? indexByExt[inc.externalId] : undefined;
      if (idx !== undefined) {
        existing[idx] = Object.assign({}, existing[idx], inc, { id: existing[idx].id });
        updatedCount++;
      } else {
        addedList.push(inc);
      }
    }

    return {
      records: addedList.concat(existing),
      added: addedList.length,
      updated: updatedCount
    };
  }

  function validateGroupInput(input) {
    var name = String((input && input.name) || '').trim();
    if (!name) return { ok: false, error: '请输入组类别名称' };
    if (name.length > 48) return { ok: false, error: '组类别名称不能超过 48 个字符' };
    return {
      ok: true,
      value: {
        name: name,
        description: String((input && input.description) || '').trim().slice(0, 200),
        color: sanitizeColor(input && input.color),
        defaultUnit: String((input && input.defaultUnit) || '').trim().slice(0, 20),
        sourceMode: (input && input.sourceMode) === 'api' ? 'api' : ((input && input.sourceMode) === 'hybrid' ? 'hybrid' : 'manual')
      }
    };
  }

  function validateRecordInput(input) {
    var title = String((input && input.title) || '').trim();
    if (!title) return { ok: false, error: '请输入标题 / 名称' };
    var groupId = String((input && input.groupId) || '').trim();
    if (!groupId) return { ok: false, error: '请选择所属组类别' };
    var rawValue = input && input.value;
    var numValue = rawValue === '' || rawValue === null || rawValue === undefined ? 0 : Number(rawValue);
    if (!Number.isFinite(numValue)) return { ok: false, error: '请输入有效的数字' };
    var date = String((input && input.date) || new Date().toISOString().slice(0, 10)).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      date = new Date().toISOString().slice(0, 10);
    }
    return {
      ok: true,
      value: {
        groupId: groupId,
        title: title.slice(0, 140),
        value: numValue,
        unit: String((input && input.unit) || '').trim().slice(0, 24),
        status: sanitizeStatus(input && input.status),
        date: date,
        note: String((input && input.note) || '').trim().slice(0, 600)
      }
    };
  }

  function computeSummary(groups, records, connectors) {
    var grps = Array.isArray(groups) ? groups : [];
    var recs = Array.isArray(records) ? records : [];
    var apis = Array.isArray(connectors) ? connectors : [];

    var totalValue = 0;
    var manualCount = 0;
    var apiCount = 0;
    var statusCounts = { active: 0, pending: 0, done: 0, archived: 0 };
    var groupStatsMap = {};

    grps.forEach(function (g) {
      groupStatsMap[g.id] = {
        id: g.id,
        name: g.name,
        color: g.color,
        defaultUnit: g.defaultUnit || '',
        count: 0,
        manualCount: 0,
        apiCount: 0,
        totalValue: 0
      };
    });

    recs.forEach(function (r) {
      var v = Number(r.value) || 0;
      totalValue += v;
      if (r.source === 'api') apiCount++;
      else manualCount++;

      var st = sanitizeStatus(r.status);
      statusCounts[st] = (statusCounts[st] || 0) + 1;

      if (groupStatsMap[r.groupId]) {
        var gs = groupStatsMap[r.groupId];
        gs.count++;
        gs.totalValue += v;
        if (r.source === 'api') gs.apiCount++;
        else gs.manualCount++;
      }
    });

    var groupStats = grps.map(function (g) { return groupStatsMap[g.id]; });
    var totalCount = recs.length;

    return {
      groupCount: grps.length,
      recordCount: totalCount,
      connectorCount: apis.length,
      totalValue: totalValue,
      manualCount: manualCount,
      apiCount: apiCount,
      manualShare: totalCount ? Math.round((manualCount / totalCount) * 100) : 0,
      apiShare: totalCount ? (100 - Math.round((manualCount / totalCount) * 100)) : 0,
      statusCounts: statusCounts,
      groupStats: groupStats
    };
  }

  function escapeCsvCell(val) {
    var s = val === null || val === undefined ? '' : String(val);
    if (/^[=+\-@\t\r]/.test(s)) {
      s = "'" + s;
    }
    if (/[",\r\n]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function toCsv(records, groups) {
    var gMap = {};
    (groups || []).forEach(function (g) { gMap[g.id] = g.name; });
    var headers = ['ID', '组类别', '标题', '数值', '单位', '状态', '日期', '来源', '接入接口', '备注'];
    var lines = [headers.join(',')];
    (records || []).forEach(function (r) {
      lines.push([
        r.id,
        gMap[r.groupId] || r.groupId,
        r.title,
        r.value,
        r.unit || '',
        statusLabel(r.status),
        r.date || '',
        r.source === 'api' ? 'API 接入' : '手动录入',
        r.connectorName || '',
        r.note || ''
      ].map(escapeCsvCell).join(','));
    });
    return '\uFEFF' + lines.join('\r\n');
  }

  function buildCurlCommand(connector) {
    var c = connector || {};
    var method = String(c.method || 'GET').toUpperCase();
    var parts = ['curl -sS -X ' + method + ' "' + String(c.url || '').replace(/"/g, '\\"') + '"'];
    var headers = Array.isArray(c.headers) ? c.headers : [];
    headers.forEach(function (h) {
      if (h && h.key && h.value) {
        parts.push('  -H "' + String(h.key).replace(/"/g, '\\"') + ': ' + String(h.value).replace(/"/g, '\\"') + '"');
      }
    });
    if (method !== 'GET' && c.body) {
      parts.push("  -d '" + String(c.body).replace(/'/g, "'\\''") + "'");
    }
    return parts.join(' \\\n');
  }

  function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderInlineMarkdown(escapedLine) {
    var out = escapedLine;
    // Inline code first (protect content inside backticks)
    var codeTokens = [];
    out = out.replace(/`([^`]+)`/g, function (_, code) {
      var idx = codeTokens.length;
      codeTokens.push('<code>' + code + '</code>');
      return '\u0000C' + idx + '\u0000';
    });
    // Safe links: only http:// or https://
    out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (_, label, url) {
      var raw = String(url).replace(/&amp;/g, '&');
      if (/^https?:\/\//i.test(raw)) {
        return '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + label + '</a>';
      }
      return label;
    });
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    out = out.replace(/\u0000C(\d+)\u0000/g, function (_, idx) {
      return codeTokens[Number(idx)] || '';
    });
    return out;
  }

  /**
   * Pure XSS-safe Markdown -> HTML converter.
   * Escapes all raw HTML first before applying safe structural transforms.
   */
  function renderMarkdownSafe(markdown) {
    var src = String(markdown || '').replace(/\r\n/g, '\n');
    if (!src.trim()) {
      return '<p style="color:var(--text-tertiary);">暂无内容，请在左侧编辑或从 API 拉取内容…</p>';
    }

    var escaped = escapeHtml(src);
    var blocks = [];
    // Extract fenced code blocks first so internal lines aren't parsed as headings/lists
    escaped = escaped.replace(/```([\w-]*)\n([\s\S]*?)```/g, function (_, lang, code) {
      var idx = blocks.length;
      blocks.push('<pre><code' + (lang ? ' class="lang-' + lang + '"' : '') + '>' + code.replace(/\n$/, '') + '</code></pre>');
      return '\n\u0000B' + idx + '\u0000\n';
    });

    var lines = escaped.split('\n');
    var html = [];
    var listType = null; // 'ul' | 'ol'

    function closeList() {
      if (listType) {
        html.push('</' + listType + '>');
        listType = null;
      }
    }

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var trimmed = line.trim();

      var blockMatch = trimmed.match(/^\u0000B(\d+)\u0000$/);
      if (blockMatch) {
        closeList();
        html.push(blocks[Number(blockMatch[1])] || '');
        continue;
      }

      if (!trimmed) {
        closeList();
        continue;
      }

      // Simple Markdown pipe table
      if (trimmed.indexOf('|') !== -1 && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]+\|?\s*$/.test(lines[i + 1])) {
        closeList();
        var parseRow = function (rowLine) {
          return rowLine.trim().replace(/^\||\|$/g, '').split('|').map(function (c) { return c.trim(); });
        };
        var headers = parseRow(trimmed);
        var tbl = '<table><thead><tr>' + headers.map(function (h) { return '<th>' + renderInlineMarkdown(h) + '</th>'; }).join('') + '</tr></thead><tbody>';
        i += 2;
        while (i < lines.length && lines[i].trim().indexOf('|') !== -1) {
          var cells = parseRow(lines[i]);
          tbl += '<tr>' + cells.map(function (c) { return '<td>' + renderInlineMarkdown(c) + '</td>'; }).join('') + '</tr>';
          i++;
        }
        i--;
        tbl += '</tbody></table>';
        html.push(tbl);
        continue;
      }

      if (/^---+$/.test(trimmed) || /^\*\*\*+$/.test(trimmed)) {
        closeList();
        html.push('<hr />');
        continue;
      }

      var hMatch = trimmed.match(/^(#{1,4})\s+(.*)$/);
      if (hMatch) {
        closeList();
        var lvl = hMatch[1].length;
        html.push('<h' + lvl + '>' + renderInlineMarkdown(hMatch[2]) + '</h' + lvl + '>');
        continue;
      }

      var bqMatch = trimmed.match(/^&gt;\s?(.*)$/);
      if (bqMatch) {
        closeList();
        html.push('<blockquote>' + renderInlineMarkdown(bqMatch[1]) + '</blockquote>');
        continue;
      }

      var chkMatch = trimmed.match(/^[-*]\s+\[([ xX])\]\s+(.*)$/);
      if (chkMatch) {
        if (listType !== 'ul') { closeList(); html.push('<ul>'); listType = 'ul'; }
        var checked = chkMatch[1].toLowerCase() === 'x';
        html.push('<li class="md-check"><input type="checkbox" disabled' + (checked ? ' checked' : '') + ' /><span>' + renderInlineMarkdown(chkMatch[2]) + '</span></li>');
        continue;
      }

      var ulMatch = trimmed.match(/^[-*]\s+(.*)$/);
      if (ulMatch) {
        if (listType !== 'ul') { closeList(); html.push('<ul>'); listType = 'ul'; }
        html.push('<li>' + renderInlineMarkdown(ulMatch[1]) + '</li>');
        continue;
      }

      var olMatch = trimmed.match(/^\d+\.\s+(.*)$/);
      if (olMatch) {
        if (listType !== 'ol') { closeList(); html.push('<ol>'); listType = 'ol'; }
        html.push('<li>' + renderInlineMarkdown(olMatch[1]) + '</li>');
        continue;
      }

      closeList();
      html.push('<p>' + renderInlineMarkdown(trimmed) + '</p>');
    }
    closeList();
    return html.join('\n');
  }

  /**
   * Parse TXT/Markdown lines into structured records (for 1-click extraction).
   * Supports:
   * - "- 咖啡: 32 元" / "Figma：112" / "服务器 288"
   * - "- [x] 完成登录页" (status='done') / "- [ ] 优化样式" (status='pending')
   */
  function parseLinesToRecords(text, defaultGroupId, defaultUnit) {
    var lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
    var today = new Date().toISOString().slice(0, 10);
    var out = [];

    for (var i = 0; i < lines.length; i++) {
      var raw = lines[i].trim();
      if (!raw || /^#{1,6}\s/.test(raw) || /^```/.test(raw) || /^---+$/.test(raw) || /^\|/.test(raw) || /^>/.test(raw)) {
        continue;
      }
      var isChecklist = false;
      var isListItem = false;
      var status = 'active';
      var body = raw;
      var chk = body.match(/^[-*]\s+\[([ xX])\]\s+(.*)$/);
      if (chk) {
        isChecklist = true;
        status = chk[1].toLowerCase() === 'x' ? 'done' : 'pending';
        body = chk[2].trim();
      } else if (/^([-*]|\d+\.)\s+/.test(body)) {
        isListItem = true;
        body = body.replace(/^([-*]|\d+\.)\s+/, '').trim();
      }
      if (!body) continue;

      var title = body;
      var value = 0;
      var unit = defaultUnit || '';
      var hasNumericPair = false;

      // Match "Title: 123.45 unit" or "Title：123"
      var kv = body.match(/^([^:：]+)[:：]\s*(-?\d+(?:\.\d+)?)\s*([^\s]*)/);
      if (kv) {
        title = kv[1].trim();
        value = toNumber(kv[2]);
        if (kv[3]) unit = kv[3].trim();
        hasNumericPair = true;
      } else {
        // Match trailing number "Title 123"
        var trail = body.match(/^(.*?)\s+(-?\d+(?:\.\d+)?)\s*([a-zA-Z\u4e00-\u9fa5%¥$€]{0,8})$/);
        if (trail && trail[1].trim()) {
          title = trail[1].trim();
          value = toNumber(trail[2]);
          if (trail[3]) unit = trail[3].trim();
          hasNumericPair = true;
        }
      }

      // Skip plain narrative prose lines that aren't bullets, checklists, or numeric pairs
      if (!isChecklist && !isListItem && !hasNumericPair) continue;
      if (!title) continue;
      out.push({
        id: makeId('rec'),
        groupId: defaultGroupId || '',
        title: title.slice(0, 140),
        value: value,
        unit: unit.slice(0, 24),
        status: status,
        date: today,
        note: '从文档提取',
        source: 'manual',
        connectorId: null,
        connectorName: '',
        externalId: null,
        custom: {},
        updatedAt: new Date().toISOString()
      });
    }
    return out;
  }

  /**
   * Format an API JSON payload as a clean Markdown document.
   */
  function formatPayloadAsMarkdown(title, url, payload, arrayPath) {
    var rows = extractArray(payload, arrayPath);
    var now = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
    var lines = [
      '# ' + (title || 'API 同步文档'),
      '',
      '- **来源接口**：`' + (url || '手动粘贴') + '`',
      '- **拉取时间**：' + now,
      '- **解析条目**：' + rows.length + ' 条',
      ''
    ];

    if (rows.length > 0 && typeof rows[0] === 'object' && rows[0] !== null) {
      var cols = Object.keys(rows[0]).slice(0, 5);
      if (cols.length > 0) {
        lines.push('## 数据摘要表', '');
        lines.push('| ' + cols.join(' | ') + ' |');
        lines.push('| ' + cols.map(function () { return '---'; }).join(' | ') + ' |');
        rows.slice(0, 12).forEach(function (r) {
          lines.push('| ' + cols.map(function (c) {
            var v = r[c];
            if (v === null || v === undefined) return '';
            if (typeof v === 'object') return '[对象]';
            return String(v).replace(/\|/g, '/').replace(/\n/g, ' ').slice(0, 48);
          }).join(' | ') + ' |');
        });
        lines.push('');
      }
    }

    var jsonStr = JSON.stringify(payload, null, 2);
    if (jsonStr.length > 6000) {
      jsonStr = jsonStr.slice(0, 6000) + '\n... (内容过长已截断)';
    }
    lines.push('## 原始 JSON 响应', '', '```json', jsonStr, '```');
    return lines.join('\n');
  }

  /**
   * Parse the first Markdown pipe table inside text.
   * Returns { headers: string[], rows: string[][] } or null.
   */
  function parseMarkdownTable(text) {
    var lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
    var parseRow = function (line) {
      return line.trim().replace(/^\||\|$/g, '').split('|').map(function (c) { return c.trim(); });
    };
    for (var i = 0; i < lines.length - 1; i++) {
      var cur = lines[i].trim();
      var next = lines[i + 1].trim();
      if (cur.indexOf('|') !== -1 && /^\|?[\s:-]+\|[\s|:-]+\|?$/.test(next)) {
        var headers = parseRow(cur);
        var rows = [];
        var j = i + 2;
        while (j < lines.length && lines[j].trim().indexOf('|') !== -1) {
          var cells = parseRow(lines[j]);
          if (cells.some(function (c) { return c !== ''; })) {
            rows.push(cells);
          }
          j++;
        }
        if (headers.length > 0 && rows.length > 0) {
          return { headers: headers, rows: rows };
        }
      }
    }
    return null;
  }

  /**
   * Convert a Markdown pipe table into structured record objects.
   * Matches columns by common Chinese/English header keywords, with safe positional fallback.
   */
  function markdownTableToRecords(text, defaultGroupId, defaultUnit) {
    var tbl = parseMarkdownTable(text);
    if (!tbl) return [];
    var headers = tbl.headers.map(function (h) { return String(h || '').trim().toLowerCase(); });
    var findCol = function (patterns) {
      for (var i = 0; i < headers.length; i++) {
        for (var p = 0; p < patterns.length; p++) {
          if (headers[i].indexOf(patterns[p]) !== -1) return i;
        }
      }
      return -1;
    };

    var titleIdx = findCol(['标题', '名称', '项目', 'title', 'name', 'item']);
    var valIdx = findCol(['数值', '金额', '价格', '数量', '费用', 'value', 'price', 'amount', 'count', 'num']);
    var unitIdx = findCol(['单位', 'unit', '货币', 'currency']);
    var statusIdx = findCol(['状态', 'status', 'state']);
    var dateIdx = findCol(['日期', '时间', 'date', 'time']);
    var noteIdx = findCol(['备注', '说明', '描述', 'note', 'desc']);

    if (titleIdx === -1) titleIdx = 0;
    if (valIdx === -1 && headers.length >= 2) valIdx = 1;

    var today = new Date().toISOString().slice(0, 10);
    return tbl.rows.map(function (cells) {
      var title = String(cells[titleIdx] || '').trim();
      if (!title) return null;
      var rawVal = valIdx !== -1 ? String(cells[valIdx] || '').trim() : '';
      var unit = unitIdx !== -1 ? String(cells[unitIdx] || '').trim() : (defaultUnit || '');
      // Handle inline unit inside value cell like "68 元" or "12.5 USD"
      var numMatch = rawVal.match(/^(-?\d+(?:\.\d+)?)\s*([^\s\d]*)$/);
      var num = 0;
      if (numMatch) {
        num = toNumber(numMatch[1]);
        if (!unit && numMatch[2]) unit = numMatch[2];
      } else {
        num = toNumber(rawVal);
      }
      var rawDate = dateIdx !== -1 ? String(cells[dateIdx] || '').trim() : '';
      var date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : today;
      var rawNote = noteIdx !== -1 ? String(cells[noteIdx] || '').trim() : '';
      return {
        id: makeId('rec'),
        groupId: defaultGroupId || '',
        title: title.slice(0, 140),
        value: num,
        unit: unit.slice(0, 24),
        status: statusIdx !== -1 ? sanitizeStatus(cells[statusIdx]) : 'active',
        date: date,
        note: (rawNote || '来自 Markdown 表格').slice(0, 600),
        source: 'manual',
        connectorId: null,
        connectorName: '',
        externalId: null,
        custom: {},
        updatedAt: new Date().toISOString()
      };
    }).filter(Boolean);
  }

  /**
   * Parse a Product x Metric comparison matrix Markdown table:
   *   | 0 | A | B | C | D | E |
   *   | -- | -- | -- | -- | -- | -- |
   *   | a | 72 | 88 | 64 | 95 | 81 |
   *   | b | 45 | 62 | 58 | 49 | 77 |
   * Headers (columns 1..N) are products; rows are comparison metrics.
   */
  function parseComparisonMatrix(markdown) {
    var tbl = parseMarkdownTable(markdown);
    if (!tbl || tbl.headers.length < 2) return null;
    var cornerLabel = tbl.headers[0] || '';
    var products = tbl.headers.slice(1).map(function (p, i) {
      return String(p || '').trim() || ('P' + (i + 1));
    });

    var metrics = tbl.rows.map(function (cells, rowIdx) {
      var name = String(cells[0] || '').trim() || ('项 ' + (rowIdx + 1));
      var detectedUnits = [];
      var values = products.map(function (_, colIdx) {
        var raw = String(cells[colIdx + 1] === undefined ? '' : cells[colIdx + 1]).trim();
        if (!raw || raw === '-' || raw === '—' || raw.toLowerCase() === 'n/a' || raw.toLowerCase() === 'data') {
          return { raw: raw, value: null, unit: '' };
        }
        var m = raw.match(/^([¥$€]?\s*-?\d+(?:,\d{3})*(?:\.\d+)?)\s*([^\s\d]*)$/);
        if (m) {
          var prefixUnit = '';
          var numStr = m[1].replace(/,/g, '').trim();
          if (/^[¥$€]/.test(numStr)) {
            prefixUnit = numStr.charAt(0);
            numStr = numStr.slice(1).trim();
          }
          var num = Number(numStr);
          var suffixUnit = m[2] || prefixUnit || '';
          if (Number.isFinite(num)) {
            if (suffixUnit) detectedUnits.push(suffixUnit);
            return { raw: raw, value: num, unit: suffixUnit };
          }
        }
        var fallback = Number(raw.replace(/,/g, ''));
        return Number.isFinite(fallback)
          ? { raw: raw, value: fallback, unit: '' }
          : { raw: raw, value: null, unit: '' };
      });

      var nums = values.filter(function (v) { return v.value !== null; }).map(function (v) { return v.value; });
      var unit = '';
      if (detectedUnits.length > 0) {
        var first = detectedUnits[0];
        if (detectedUnits.every(function (u) { return u === first; })) {
          unit = first;
        }
      }

      return {
        name: name,
        unit: unit,
        values: values,
        min: nums.length ? Math.min.apply(null, nums) : 0,
        max: nums.length ? Math.max.apply(null, nums) : 0,
        validCount: nums.length
      };
    });

    return {
      cornerLabel: cornerLabel,
      products: products,
      metrics: metrics
    };
  }

  /**
   * Serialize a comparison matrix back into a clean Markdown pipe table.
   */
  function serializeComparisonMatrix(matrix) {
    if (!matrix || !Array.isArray(matrix.products) || !matrix.products.length) return '';
    var corner = matrix.cornerLabel !== undefined && matrix.cornerLabel !== null && matrix.cornerLabel !== ''
      ? String(matrix.cornerLabel)
      : '0';
    var cols = [corner].concat(matrix.products);
    var rows = (matrix.metrics || []).map(function (m) {
      return [m.name].concat(matrix.products.map(function (_, idx) {
        var cell = m.values && m.values[idx];
        if (!cell) return '';
        if (cell.raw !== undefined && cell.raw !== '') return String(cell.raw);
        if (cell.value !== null && cell.value !== undefined) return String(cell.value);
        return '';
      }));
    });
    var widths = cols.map(function (h, c) {
      var w = Math.max(2, String(h).length);
      rows.forEach(function (r) { w = Math.max(w, String(r[c] || '').length); });
      return w;
    });
    var pad = function (s, w) {
      var str = String(s || '');
      return str + (str.length < w ? ' '.repeat(w - str.length) : '');
    };
    var head = '| ' + cols.map(function (h, i) { return pad(h, widths[i]); }).join(' | ') + ' |';
    var sep = '| ' + widths.map(function (w) { return '-'.repeat(w); }).join(' | ') + ' |';
    var body = rows.map(function (r) {
      return '| ' + r.map(function (cell, i) { return pad(cell, widths[i]); }).join(' | ') + ' |';
    });
    return [head, sep].concat(body).join('\n');
  }

  /**
   * 解析 CSV / TSV（Excel、Numbers、飞书剪贴板）文本为表头与数据行。
   * 自动移除 UTF-8 BOM、识别分隔符（Tab / 分号 / 逗号），并正确处理双引号转义。
   */
  function parseDelimitedTable(text, forcedDelimiter) {
    var src = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    if (!src.trim()) return { delimiter: ',', headers: [], rows: [] };

    var delim = forcedDelimiter;
    if (!delim) {
      var firstNonEmpty = src.split('\n').find(function (l) { return l.trim() !== ''; }) || '';
      var tabCount = (firstNonEmpty.match(/\t/g) || []).length;
      var commaCount = (firstNonEmpty.match(/,/g) || []).length;
      var semiCount = (firstNonEmpty.match(/;/g) || []).length;
      if (tabCount > 0 && tabCount >= commaCount) delim = '\t';
      else if (semiCount > commaCount) delim = ';';
      else delim = ',';
    }

    var rows = [];
    var row = [];
    var cell = '';
    var inQuotes = false;

    for (var i = 0; i < src.length; i++) {
      var ch = src[i];
      if (inQuotes) {
        if (ch === '"') {
          if (src[i + 1] === '"') {
            cell += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          cell += ch;
        }
      } else {
        if (ch === '"' && cell === '') {
          inQuotes = true;
        } else if (ch === delim) {
          row.push(cell.trim());
          cell = '';
        } else if (ch === '\n') {
          row.push(cell.trim());
          if (row.some(function (c) { return c !== ''; })) rows.push(row);
          row = [];
          cell = '';
        } else {
          cell += ch;
        }
      }
    }
    row.push(cell.trim());
    if (row.some(function (c) { return c !== ''; })) rows.push(row);

    if (!rows.length) return { delimiter: delim, headers: [], rows: [] };
    return {
      delimiter: delim,
      headers: rows[0],
      rows: rows.slice(1)
    };
  }

  /**
   * 将解析后的 CSV / TSV 表格按中英文表头关键词转换为标准化数据记录数组。
   */
  function delimitedTableToRecords(text, defaultGroupId, defaultUnit) {
    var tbl = parseDelimitedTable(text);
    if (!tbl.headers.length || !tbl.rows.length) return [];
    var headers = tbl.headers.map(function (h) { return String(h || '').trim().toLowerCase(); });
    var findCol = function (patterns) {
      for (var i = 0; i < headers.length; i++) {
        for (var p = 0; p < patterns.length; p++) {
          if (headers[i].indexOf(patterns[p]) !== -1) return i;
        }
      }
      return -1;
    };

    var titleIdx = findCol(['标题', '名称', '项目', 'title', 'name', 'item']);
    var valIdx = findCol(['数值', '金额', '价格', '数量', '分数', '费用', 'value', 'price', 'amount', 'score', 'count', 'num']);
    var unitIdx = findCol(['单位', 'unit', '货币', 'currency']);
    var statusIdx = findCol(['状态', 'status', 'state']);
    var dateIdx = findCol(['日期', '时间', 'date', 'time']);
    var noteIdx = findCol(['备注', '说明', '描述', 'note', 'desc', 'remark']);

    if (titleIdx === -1) titleIdx = 0;
    if (valIdx === -1 && headers.length >= 2) valIdx = 1;

    var today = new Date().toISOString().slice(0, 10);
    return tbl.rows.map(function (cells) {
      var title = String(cells[titleIdx] || '').trim();
      if (!title) return null;
      var rawVal = valIdx !== -1 ? String(cells[valIdx] || '').trim() : '';
      var unit = unitIdx !== -1 ? String(cells[unitIdx] || '').trim() : (defaultUnit || '');
      var numMatch = rawVal.match(/^([¥$€]?\s*-?\d+(?:,\d{3})*(?:\.\d+)?)\s*([^\s\d]*)$/);
      var num = 0;
      if (numMatch) {
        var nStr = numMatch[1].replace(/,/g, '').trim();
        if (/^[¥$€]/.test(nStr)) {
          if (!unit) unit = nStr.charAt(0);
          nStr = nStr.slice(1).trim();
        }
        num = toNumber(nStr);
        if (!unit && numMatch[2]) unit = numMatch[2];
      } else {
        num = toNumber(rawVal);
      }
      var rawDate = dateIdx !== -1 ? String(cells[dateIdx] || '').trim() : '';
      var dateNorm = rawDate.replace(/\//g, '-').slice(0, 10);
      var date = /^\d{4}-\d{2}-\d{2}$/.test(dateNorm) ? dateNorm : today;
      var rawNote = noteIdx !== -1 ? String(cells[noteIdx] || '').trim() : '';
      return {
        id: makeId('rec'),
        groupId: defaultGroupId || '',
        title: title.slice(0, 140),
        value: num,
        unit: unit.slice(0, 24),
        status: statusIdx !== -1 ? sanitizeStatus(cells[statusIdx]) : 'active',
        date: date,
        note: (rawNote || '来自 CSV/Excel 导入').slice(0, 600),
        source: 'manual',
        connectorId: null,
        connectorName: '',
        externalId: null,
        custom: {},
        updatedAt: new Date().toISOString()
      };
    }).filter(Boolean);
  }

  /**
   * 将 CSV / TSV（如从 Excel 直接复制的行列矩阵）转换为对比图表使用的 Markdown 矩阵。
   */
  function delimitedTableToMatrix(text) {
    var tbl = parseDelimitedTable(text);
    if (!tbl.headers || tbl.headers.length < 2 || !tbl.rows.length) return null;
    var corner = String(tbl.headers[0] || '时间').trim() || '时间';
    var products = tbl.headers.slice(1).map(function (h, idx) {
      return String(h || '').trim() || ('P' + (idx + 1));
    });
    var metrics = tbl.rows.map(function (cells, rIdx) {
      var name = String(cells[0] || ('T' + (rIdx + 1))).trim();
      var values = products.map(function (_, cIdx) {
        var raw = String(cells[cIdx + 1] === undefined ? '' : cells[cIdx + 1]).trim();
        if (!raw || raw === '-' || raw === '—') return { raw: raw, value: null };
        var num = Number(raw.replace(/[,\s¥$€%]/g, ''));
        return { raw: raw, value: Number.isFinite(num) ? num : null };
      });
      return { name: name, values: values };
    });
    return {
      cornerLabel: corner,
      products: products,
      metrics: metrics,
      markdown: serializeComparisonMatrix({ cornerLabel: corner, products: products, metrics: metrics })
    };
  }

  /**
   * 智能合并两份 DeskGrid 状态快照（按 ID 去重、按 updatedAt 最新时间戳胜出）。
   * 用于网页版 ↔ Mac 桌面版通过同步文件互通时保留双方最新修改。
   */
  function mergeWorkspaceStates(localState, remoteState, maxComparisons) {
    var maxCmp = maxComparisons || 10;
    function mergeCollection(localArr, remoteArr, keyFn) {
      var map = {};
      var order = [];
      (Array.isArray(localArr) ? localArr : []).forEach(function (item) {
        if (!item) return;
        var k = keyFn(item);
        if (!k) return;
        map[k] = item;
        order.push(k);
      });
      var added = 0;
      var updated = 0;
      (Array.isArray(remoteArr) ? remoteArr : []).forEach(function (item) {
        if (!item) return;
        var k = keyFn(item);
        if (!k) return;
        var existing = map[k];
        if (!existing) {
          map[k] = item;
          order.unshift(k);
          added++;
        } else {
          var lTime = String(existing.updatedAt || existing.lastSyncAt || '');
          var rTime = String(item.updatedAt || item.lastSyncAt || '');
          if (rTime && (!lTime || rTime > lTime)) {
            map[k] = item;
            updated++;
          }
        }
      });
      return {
        items: order.map(function (k) { return map[k]; }),
        added: added,
        updated: updated
      };
    }

    var idKey = function (x) { return x && x.id; };
    var groupsM = mergeCollection(localState.groups, remoteState.groups, idKey);
    var recordsM = mergeCollection(localState.records, remoteState.records, idKey);
    var connsM = mergeCollection(localState.connectors, remoteState.connectors, idKey);
    var docsM = mergeCollection(localState.documents, remoteState.documents, idKey);
    var cmpsM = mergeCollection(localState.comparisons, remoteState.comparisons, idKey);
    var logsM = mergeCollection(localState.syncLogs, remoteState.syncLogs, idKey);

    return {
      merged: {
        version: 1,
        settings: localState.settings,
        groups: groupsM.items,
        records: recordsM.items,
        connectors: connsM.items,
        syncLogs: logsM.items.slice(0, 40),
        documents: docsM.items,
        comparisons: cmpsM.items.slice(0, maxCmp)
      },
      stats: {
        added: groupsM.added + recordsM.added + connsM.added + docsM.added + cmpsM.added,
        updated: groupsM.updated + recordsM.updated + connsM.updated + docsM.updated + cmpsM.updated,
        recordsAdded: recordsM.added,
        recordsUpdated: recordsM.updated
      }
    };
  }

  return {
    VALID_COLORS: VALID_COLORS,
    VALID_STATUSES: VALID_STATUSES,
    sanitizeColor: sanitizeColor,
    sanitizeStatus: sanitizeStatus,
    statusLabel: statusLabel,
    validateUrl: validateUrl,
    getByPath: getByPath,
    extractArray: extractArray,
    collectKeys: collectKeys,
    toNumber: toNumber,
    slugId: slugId,
    makeId: makeId,
    mapPayloadToRecords: mapPayloadToRecords,
    mergeSyncedRecords: mergeSyncedRecords,
    validateGroupInput: validateGroupInput,
    validateRecordInput: validateRecordInput,
    computeSummary: computeSummary,
    toCsv: toCsv,
    buildCurlCommand: buildCurlCommand,
    escapeHtml: escapeHtml,
    renderMarkdownSafe: renderMarkdownSafe,
    parseLinesToRecords: parseLinesToRecords,
    parseMarkdownTable: parseMarkdownTable,
    markdownTableToRecords: markdownTableToRecords,
    parseComparisonMatrix: parseComparisonMatrix,
    serializeComparisonMatrix: serializeComparisonMatrix,
    parseDelimitedTable: parseDelimitedTable,
    delimitedTableToRecords: delimitedTableToRecords,
    delimitedTableToMatrix: delimitedTableToMatrix,
    mergeWorkspaceStates: mergeWorkspaceStates,
    formatPayloadAsMarkdown: formatPayloadAsMarkdown
  };
});
