# DeskGrid 协作与开发规范（agent.md）

本文件专门说明 **DeskGrid（个人数据工作台）** 的目录分工（哪个文件负责哪个任务）以及**代码注释与安全规范**。任何后续修改、新增功能或重构前，请先阅读本文件并严格遵守。

---

## 一、核心技术架构

- **纯原生前端**：HTML + CSS（自定义变量体系）+ 原生 JavaScript（IIFE 模块挂在 `window.Desk*` 全局命名空间），**不使用 React 或 Tailwind**。
- **本地优先存储（无强制云端账号）**：主数据存储在 `localStorage`（键名 `deskgrid.macos.v1`），2 分钟临时撤回快照存储在 `deskgrid.macos.undo.v1`；后台异步镜像至大容量 **IndexedDB**（`deskgrid_backup_db`），并支持通过 File System Access API 与 iCloud Drive / OneDrive 的 `deskgrid-sync.json` 文件双向智能合并。
- **后端服务**：Express + Vite 中间件（`server.ts`，端口 `3000`），提供安全加固的 `/api/proxy` 接口，帮助前端在公网 API 未开启 CORS 时拉取 JSON 数据。
- **Mac 桌面端隔离**：Electron 与 `electron-builder` 相关依赖仅允许放在 `/desktop/` 目录内，不得污染根目录 `package.json`。

---

## 二、文件职责总表（哪个文件负责哪个任务）

### 1. 根目录与构建服务
| 文件路径 | 负责的任务 |
| --- | --- |
| `index.html` | 页面唯一入口，按顺序加载样式与 `js/*.js` 模块脚本，挂载 `#mac-shell` 容器与标题/Meta 信息。 |
| `index.css` | Vite 入口样式聚合文件，引入 `css/tokens.css` 与 `css/app.css`。 |
| `server.ts` | Express + Vite 开发/生产统一服务；实现带 SSRF 防护、DNS 校验、请求头白名单、2MB 限流、10s 超时与禁止重定向的 `/api/proxy` 代理接口。 |
| `vite.config.ts` | Vite 构建配置（仅负责静态资源与打包，不在此处挂载 Express）。 |
| `tsconfig.json` | TypeScript 类型检查配置（包含 `server.ts` 与测试文件）。 |
| `package.json` | 根目录依赖与脚本（`dev`: `tsx server.ts`，`start`: `node server.ts`，`build`: `vite build`）。 |
| `metadata.json` | 应用名称与元数据声明（**严禁重命名**）。 |
| `README.md` | 项目说明、核心功能与 macOS 未签名应用放行安装指引。 |
| `agent.md` | 本文件：目录职责清单与强制代码注释/安全规范。 |

### 2. 样式层（`css/`）
| 文件路径 | 负责的任务 |
| --- | --- |
| `css/tokens.css` | 设计令牌（浅色/深色主题变量、Liquid Glass 玻璃透色参数、圆角、阴影、字体与间距刻度）。 |
| `css/app.css` | 全局布局、侧边栏、工具栏、数据表格、批量操作栏、分页器、文档编辑器、对比图表（散点图/柱状图/图例显示隐藏状态）、弹窗/抽屉、Toast 与存储健康条样式。 |

### 3. 前端核心层（`js/`）
| 文件路径 | 负责的任务 |
| --- | --- |
| `js/data_engine.js` | **纯数据计算引擎**（零 DOM 依赖，兼容浏览器与 Node.js）：JSON 路径提取、API 字段映射、增量合并/去重、CSV/TSV/Excel 解析与转导出、Markdown 安全渲染（防 XSS）、文本清单提取、对比矩阵解析/序列化、跨端智能合并（按 `updatedAt` 最新胜出）。 |
| `js/store.js` | **全局状态与持久化中心**：管理组类别、数据记录、API 接口、同步日志、文档、对比矩阵与外观设置；内置 5MB 存储配额预警与快照自动裁剪、IndexedDB 镜像备份与恢复、File System Access 文件同步、2 分钟临时撤回栈（含单条编辑防抖自动存快照）、支持代理切换与重试的 `fetchExternalJson`。 |
| `js/ui.js` | **共享 UI 组件库**：SVG 图标、安全转义 `UI.esc`、侧边栏与工具栏渲染、Toast 提示（含内联「撤回」按钮）、确认弹窗、通用 Modal、右侧记录详情 Inspector 抽屉、2 分钟暂存撤回抽屉、`⌘K` Spotlight 全局搜索面板。 |
| `js/app.js` | **路由与全局控制器**：解析 `#/` Hash 路由、分发视图渲染、绑定侧边栏/工具栏按钮与红黄绿圆点行为、全局快捷键（`⌘K`、`⌘Z`/`Ctrl+Z`、`[`、`Esc`）、存储警告 Toast 订阅以及每 30 秒检查一次的 API 后台定时自动刷新器。 |

### 4. 页面视图层（`js/views_*.js`）
| 文件路径 | 负责的任务 |
| --- | --- |
| `js/views_overview.js` | **总览数据表 (`#/overview`)**：分单位 KPI 汇总、快捷新增行、150ms 防抖搜索、来源/状态筛选、批量勾选/导出/删除、分页（20/50/100/全部）、CSV/TSV/Excel/Markdown 表格批量导入弹窗与 CSV 导出。 |
| `js/views_records.js` | **全部数据与单组详情 (`#/records`, `#/group/<id>`)**：按组类别筛选数据、快捷新增、150ms 防抖搜索、分页、导出 CSV/JSON 与跳转编辑组类别。 |
| `js/views_groups.js` | **组类别管理 (`#/groups`)**：创建、编辑、查看各组记录数与汇总值、安全删除组类别并处理所属记录迁移。 |
| `js/views_compare.js` | **对比图表 (`#/compare`)**：最多 10 张对比表切换、15 色产品 × 时间 **Spot 散点图 / 分组柱状图**、趋势连线开关、**图例多显/多隐过滤（彻底隐藏未选产品 + 纵轴自动重算 + 反选/全隐/全部显示 + 可选淡化参考）**、Markdown 与可视化表格双向编辑、CSV/Excel 矩阵导入、2× 高清 PNG 与矢量 SVG 下载导出。 |
| `js/views_docs.js` | **文档笔记 (`#/docs`, `#/docs/<id>`)**：Markdown / TXT 本地上传、分栏实时安全预览、自动保存、一键「提取清单为数据记录」及「从 API 拉取生成文档」。 |
| `js/views_apis.js` | **API 接口对接 (`#/apis`)**：新增/编辑外部 REST API 接口、请求头配置、可视化 JSON 字段映射、自动建组、**代理去跨域开关**、**定时自动刷新周期（5/15/30/60 分钟）**、手动粘贴 JSON 兜底、复制 cURL 命令与同步日志查看。 |
| `js/views_analytics.js` | **数据洞察 (`#/analytics`)**：纯 SVG 可视化统计图（数据来源占比环图、各组分布与状态统计）。 |
| `js/views_settings.js` | **偏好设置 (`#/settings`)**：浅色/深色/跟随系统主题、表格密度、玻璃通透度、壁纸色调、工作台名称与默认单位、**5MB 存储健康进度条 + IndexedDB 镜像备份/恢复**、**网页版 ↔ Mac 桌面版文件同步与智能合并 JSON 导入**、Mac 未签名应用安装放行提示与后端对接 JSON 参考结构。 |

### 5. 桌面端、CI 与测试
| 文件路径 | 负责的任务 |
| --- | --- |
| `desktop/main.cjs` | Electron 主进程，加载打包后的网页入口、适配系统主题并安全拦截外链。 |
| `desktop/sync-web.mjs` | 执行根目录构建并将 `dist/` 同步复制到 `desktop/app/`。 |
| `desktop/electron-builder.yml` | Mac DMG / ZIP 打包配置（`arm64` / `x64`）。 |
| `desktop/package.json` | 桌面端独立依赖与打包脚本（`dist:mac`）。 |
| `desktop/README.md` | 桌面端本地构建说明。 |
| `desktop/icon.png` | 桌面端应用图标。 |
| `.github/workflows/build-desktop.yml` | GitHub Actions 自动构建 Mac 安装包工作流。 |
| `tests/data_engine.test.ts` | 纯数据引擎核心逻辑的单元测试（`node:test`）。 |

---

## 三、强制代码注释规范

所有代码文件在新增或修改时，**必须写清楚简明、准确的注释**：

1. **文件头注释**：每个 `.js` / `.ts` 文件顶部必须有注释块，说明该文件的定位与主要职责。
2. **核心函数注释**：所有对外导出函数、数据处理函数及复杂渲染函数，必须用简洁的注释（JSDoc `/** ... */` 或单行说明）写明**做什么、关键参数或返回值**。
3. **关键逻辑与边界条件注释**：涉及非显而易见的设计决策时，必须用行内注释解释 **“为什么这样写”**，例如：
   - 存储配额溢出的自动裁剪与 IndexedDB 镜像兜底；
   - SSRF 内网 IP 过滤与禁止重定向原因；
   - 对比图表彻底隐藏产品 vs 淡化参考、纵轴边界重算逻辑；
   - 散点重叠时的水平扇形错开偏移算法；
   - 撤回快照去重与单条编辑防抖（避免频繁打字塞满快照栈）。
4. **注释与代码同步**：修改逻辑时必须同步更新对应注释，禁止留下误导性或过时注释；注释应精炼清晰（优先使用简明中文），避免无意义的逐行复述。

---

## 四、开发、安全与验证底线

- **防 XSS**：所有拼入 `innerHTML` 的用户输入、外部 API 数据、表格单元格和文件名，必须经过 `UI.esc(...)` 或 `Engine.escapeHtml(...)` 转义；Markdown 渲染必须使用 `Engine.renderMarkdownSafe(...)`。
- **代理接口安全（`server.ts`）**：`/api/proxy` 必须校验 `X-Requested-With: DeskGrid`，仅允许 `http/https` 公网地址，拦截内网/私有/元数据 IP 与重定向，仅透传白名单请求头，并保持超时与响应体大小上限。
- **数据防丢**：任何涉及删除、批量操作、覆盖恢复或智能合并的操作前，必须在 `store.js` 中调用 `captureUndo(...)` 写入 2 分钟临时撤回快照；严禁在存储异常时静默吞掉错误。
- **构建与自检**：每次完成代码修改后，请同时执行构建检查与类型检查，并打开运行中的页面验证核心交互与浏览器控制台无报错。
