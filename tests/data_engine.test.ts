import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Engine = require('../js/data_engine.js');

test('validateUrl accepts http/https and rejects unsafe schemes', () => {
  assert.equal(Engine.validateUrl('https://api.example.com/v1/data').ok, true);
  assert.equal(Engine.validateUrl('http://localhost:8080/items').ok, true);
  assert.equal(Engine.validateUrl('javascript:alert(1)').ok, false);
  assert.equal(Engine.validateUrl('not-a-url').ok, false);
  assert.equal(Engine.validateUrl('').ok, false);
});

test('extractArray handles root arrays, nested paths, and dictionary objects', () => {
  assert.deepEqual(Engine.extractArray([{ a: 1 }], ''), [{ a: 1 }]);
  assert.deepEqual(Engine.extractArray({ data: { items: [{ id: 1 }, { id: 2 }] } }, 'data.items'), [{ id: 1 }, { id: 2 }]);
  assert.deepEqual(Engine.extractArray({ products: [{ title: 'Mac' }] }, ''), [{ title: 'Mac' }]);
  assert.deepEqual(Engine.extractArray({ rates: { USD: 0.14, EUR: 0.13 } }, 'rates'), [
    { key: 'USD', value: 0.14 },
    { key: 'EUR', value: 0.13 }
  ]);
});

test('mapPayloadToRecords auto-creates groups and maps nested fields', () => {
  const existingGroups = [
    { id: 'grp_default', name: '默认组', defaultUnit: '元', color: 'blue', sourceMode: 'manual' }
  ];
  const payload = {
    items: [
      { id: 101, meta: { title: 'MacBook Air' }, price: '7999', cat: '笔记本', status: 'active' },
      { id: 102, meta: { title: '默认组物品' }, price: 50, cat: '默认组', status: 'pending' },
      { id: 103, meta: { title: 'Magic Trackpad' }, price: 899, cat: '配件', status: 'done' }
    ]
  };
  const result = Engine.mapPayloadToRecords(payload, {
    connectorId: 'conn_1',
    connectorName: '测试接口',
    arrayPath: 'items',
    defaultGroupId: 'grp_default',
    defaultUnit: 'CNY',
    autoCreateGroups: true,
    mapping: {
      externalId: 'id',
      title: 'meta.title',
      value: 'price',
      group: 'cat',
      status: 'status'
    }
  }, existingGroups);

  assert.equal(result.rowsFound, 3);
  assert.equal(result.newGroups.length, 2);
  assert.equal(result.newGroups[0].name, '笔记本');
  assert.equal(result.newGroups[1].name, '配件');
  assert.equal(result.records[0].value, 7999);
  assert.equal(result.records[1].groupId, 'grp_default');
  assert.equal(result.records[1].status, 'pending');
  assert.equal(result.records[2].status, 'done');
  assert.equal(result.records[0].externalId, 'conn_1::101');
});

test('mergeSyncedRecords upserts API entries while preserving manual entries', () => {
  const existing = [
    { id: 'r_manual', source: 'manual', title: 'Manual Item', value: 100, groupId: 'g1' },
    { id: 'r_api_1', source: 'api', connectorId: 'c1', externalId: 'c1::1', title: 'Old API', value: 10, groupId: 'g1' }
  ];
  const incoming = [
    { id: 'r_new_1', source: 'api', connectorId: 'c1', externalId: 'c1::1', title: 'Updated API', value: 25, groupId: 'g1' },
    { id: 'r_new_2', source: 'api', connectorId: 'c1', externalId: 'c1::2', title: 'Fresh API', value: 40, groupId: 'g1' }
  ];
  const merged = Engine.mergeSyncedRecords(existing, incoming, 'upsert', 'c1');
  assert.equal(merged.added, 1);
  assert.equal(merged.updated, 1);
  assert.equal(merged.records.length, 3);
  assert.equal(merged.records.find((r: any) => r.id === 'r_manual')?.title, 'Manual Item');
  assert.equal(merged.records.find((r: any) => r.id === 'r_api_1')?.title, 'Updated API');
});

test('mergeSyncedRecords replace mode replaces only target connector records', () => {
  const existing = [
    { id: 'm1', source: 'manual', title: 'Keep Manual', groupId: 'g1' },
    { id: 'a1', source: 'api', connectorId: 'c1', title: 'Drop c1', groupId: 'g1' },
    { id: 'a2', source: 'api', connectorId: 'c2', title: 'Keep c2', groupId: 'g1' }
  ];
  const incoming = [
    { id: 'a3', source: 'api', connectorId: 'c1', title: 'New c1', groupId: 'g1' }
  ];
  const merged = Engine.mergeSyncedRecords(existing, incoming, 'replace', 'c1');
  assert.equal(merged.records.length, 3);
  assert.equal(merged.records.some((r: any) => r.title === 'Drop c1'), false);
  assert.equal(merged.records.some((r: any) => r.title === 'Keep Manual'), true);
  assert.equal(merged.records.some((r: any) => r.title === 'Keep c2'), true);
});

test('computeSummary aggregates manual/api shares and per-group totals accurately', () => {
  const groups = [
    { id: 'g1', name: 'A', color: 'blue', defaultUnit: '元' },
    { id: 'g2', name: 'B', color: 'teal', defaultUnit: 'USD' }
  ];
  const records = [
    { id: '1', groupId: 'g1', value: 100, source: 'manual', status: 'active' },
    { id: '2', groupId: 'g1', value: 50, source: 'api', status: 'done' },
    { id: '3', groupId: 'g2', value: 25, source: 'manual', status: 'pending' },
    { id: '4', groupId: 'g2', value: 25, source: 'api', status: 'active' }
  ];
  const s = Engine.computeSummary(groups, records, [{ id: 'c1' }]);
  assert.equal(s.groupCount, 2);
  assert.equal(s.recordCount, 4);
  assert.equal(s.totalValue, 200);
  assert.equal(s.manualCount, 2);
  assert.equal(s.apiCount, 2);
  assert.equal(s.manualShare, 50);
  assert.equal(s.apiShare, 50);
  assert.equal(s.groupStats[0].totalValue, 150);
  assert.equal(s.groupStats[1].totalValue, 50);
});

test('toCsv escapes formulas, commas, and quotes safely', () => {
  const csv = Engine.toCsv(
    [{ id: '1', groupId: 'g1', title: '=SUM(A1), "Quoted"', value: 42, unit: '元', status: 'active', date: '2026-12-21', source: 'manual', connectorName: '', note: 'hello' }],
    [{ id: 'g1', name: '组一' }]
  );
  assert.equal(csv.startsWith('\uFEFF'), true);
  assert.equal(csv.includes('"\'=SUM(A1), ""Quoted"""'), true);
});

test('renderMarkdownSafe escapes HTML, blocks unsafe URLs, and renders core Markdown', () => {
  const md = [
    '# 标题一',
    '',
    '这是 **加粗** 和 `<code>` 以及 [安全](https://example.com) 与 [危险](javascript:alert(1))',
    '',
    '<script>alert("xss")</script>',
    '',
    '- [x] 已完成任务',
    '- [ ] 待办任务',
    '',
    '| 名称 | 数值 |',
    '| --- | --- |',
    '| 苹果 | 12 |',
    '',
    '```js',
    'const x = "<tag>";',
    '```'
  ].join('\n');

  const html = Engine.renderMarkdownSafe(md);
  assert.equal(html.includes('<script>'), false);
  assert.equal(html.includes('&lt;script&gt;'), true);
  assert.equal(html.includes('javascript:alert'), false);
  assert.equal(html.includes('href="https://example.com"'), true);
  assert.equal(html.includes('<h1>标题一</h1>'), true);
  assert.equal(html.includes('<strong>加粗</strong>'), true);
  assert.equal(html.includes('<code>&lt;code&gt;</code>'), true);
  assert.equal(html.includes('md-check'), true);
  assert.equal(html.includes('<table'), true);
  assert.equal(html.includes('<pre><code class="lang-js">'), true);
  assert.equal(html.includes('&lt;tag&gt;'), true);
});

test('parseLinesToRecords extracts structured records and ignores headings/tables', () => {
  const text = [
    '# 本周开销',
    '这是一段普通说明文字，不应该被当成数据记录提取。',
    '| 项目 | 金额 |',
    '| --- | --- |',
    '- 咖啡: 32 元',
    '服务器 288.5 USD',
    '- [x] 完成接口对接',
    '- 纯文字备忘'
  ].join('\n');

  const records = Engine.parseLinesToRecords(text, 'grp_1', '元');
  assert.equal(records.length, 4);
  assert.equal(records[0].title, '咖啡');
  assert.equal(records[0].value, 32);
  assert.equal(records[0].unit, '元');
  assert.equal(records[0].groupId, 'grp_1');

  assert.equal(records[1].title, '服务器');
  assert.equal(records[1].value, 288.5);
  assert.equal(records[1].unit, 'USD');

  assert.equal(records[2].title, '完成接口对接');
  assert.equal(records[2].status, 'done');

  assert.equal(records[3].title, '纯文字备忘');
  assert.equal(records[3].value, 0);
});

test('formatPayloadAsMarkdown produces heading, summary table, and fenced JSON', () => {
  const payload = {
    items: [
      { id: 1, title: 'Alpha', price: 10 },
      { id: 2, title: 'Beta', price: 20 }
    ]
  };
  const md = Engine.formatPayloadAsMarkdown('测试接口', 'https://api.example.com/items', payload, 'items');
  assert.equal(md.includes('# 测试接口'), true);
  assert.equal(md.includes('https://api.example.com/items'), true);
  assert.equal(md.includes('| '), true);
  assert.equal(md.includes('Alpha'), true);
  assert.equal(md.includes('```json'), true);
});

test('parseMarkdownTable and markdownTableToRecords convert pipe tables cleanly', () => {
  const md = [
    '说明文字',
    '',
    '| 标题 | 数值 | 单位 | 状态 | 备注 |',
    '| --- | --- | --- | --- | --- |',
    '| 域名续费 | 79 | 元 | active | 年度 |',
    '| 咖啡豆 | 48 元 | | pending | 拼配 |'
  ].join('\n');

  const tbl = Engine.parseMarkdownTable(md);
  assert.ok(tbl);
  assert.equal(tbl.headers.length, 5);
  assert.equal(tbl.rows.length, 2);

  const recs = Engine.markdownTableToRecords(md, 'grp_1', '');
  assert.equal(recs.length, 2);
  assert.equal(recs[0].title, '域名续费');
  assert.equal(recs[0].value, 79);
  assert.equal(recs[0].unit, '元');
  assert.equal(recs[0].status, 'active');
  assert.equal(recs[0].note, '年度');
  assert.equal(recs[1].title, '咖啡豆');
  assert.equal(recs[1].value, 48);
  assert.equal(recs[1].unit, '元');
  assert.equal(recs[1].status, 'pending');
});

test('parseComparisonMatrix parses products as columns and metrics as rows with units', () => {
  const md = [
    '| 0 | A | B | C | D | E |',
    '| -- | -- | -- | -- | -- | -- |',
    '| a | 72 | 88 | 64 | 95 | 81 |',
    '| b | 45元 | 62元 | data | 49元 | 77元 |'
  ].join('\n');

  const matrix = Engine.parseComparisonMatrix(md);
  assert.ok(matrix);
  assert.equal(matrix.cornerLabel, '0');
  assert.deepEqual(matrix.products, ['A', 'B', 'C', 'D', 'E']);
  assert.equal(matrix.metrics.length, 2);
  assert.equal(matrix.metrics[0].name, 'a');
  assert.equal(matrix.metrics[0].min, 64);
  assert.equal(matrix.metrics[0].max, 95);
  assert.equal(matrix.metrics[0].validCount, 5);
  assert.equal(matrix.metrics[1].name, 'b');
  assert.equal(matrix.metrics[1].unit, '元');
  assert.equal(matrix.metrics[1].values[2].value, null);
  assert.equal(matrix.metrics[1].validCount, 4);

  const out = Engine.serializeComparisonMatrix(matrix);
  const roundTrip = Engine.parseComparisonMatrix(out);
  assert.ok(roundTrip);
  assert.deepEqual(roundTrip.products, ['A', 'B', 'C', 'D', 'E']);
  assert.equal(roundTrip.metrics[0].name, 'a');
  assert.equal(roundTrip.metrics[0].values[3].value, 95);
  assert.equal(roundTrip.metrics[1].values[2].value, null);
});



