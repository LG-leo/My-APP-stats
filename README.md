# DeskGrid · 个人数据工作台

具有 macOS 玻璃质感的个人数据、文档与多产品对比工作台，支持手动录入、外部 API 对接、Markdown 表格实时转 2D Spot 散点图（纵轴分数 · 横轴时间 · 15 色区分产品），以及最多 **10 个**对比表格的创建与管理。

---

## 下载桌面版（macOS `.dmg` & Windows `.exe`）

<!-- DOWNLOAD_LINKS_START -->
最新版本已自动打包完成（[查看 Release 页面](https://github.com/LG-leo/My-APP-stats/releases/tag/latest)）：

| 平台 | 安装包 | 直接下载 |
| --- | --- | --- |
| macOS (.dmg) | `DeskGrid-1.0.0-arm64.dmg` | [点击下载](https://github.com/LG-leo/My-APP-stats/releases/download/latest/DeskGrid-1.0.0-arm64.dmg) |
| macOS (.zip) | `DeskGrid-1.0.0-arm64.zip` | [点击下载](https://github.com/LG-leo/My-APP-stats/releases/download/latest/DeskGrid-1.0.0-arm64.zip) |
| Windows 便携版 (.exe) | `DeskGrid-Portable-1.0.0-x64.exe` | [点击下载](https://github.com/LG-leo/My-APP-stats/releases/download/latest/DeskGrid-Portable-1.0.0-x64.exe) |
| Windows 安装版 (.exe) | `DeskGrid-Setup-1.0.0-x64.exe` | [点击下载](https://github.com/LG-leo/My-APP-stats/releases/download/latest/DeskGrid-Setup-1.0.0-x64.exe) |

- **在线直接打开（免安装）**：[打开共享链接](https://ais-pre-avvz7sxkruqxtwjn7et2wd-516446706518.europe-west2.run.app)
<!-- DOWNLOAD_LINKS_END -->

> **macOS 首次打开提示“无法验证开发者”解决办法**：  
> 1. 先把 `DeskGrid.app` 拖入「应用程序」文件夹；  
> 2. 按住 `Control` 点击应用图标 → 选择 **「打开」** → 弹窗再点一次 **「打开」**；  
> 3. 若仍被系统拦截，在终端执行：`xattr -cr /Applications/DeskGrid.app`

---

## 本地运行 / 自己打包

```bash
# 1. 启动网页开发版（含去跨域代理接口 /api/proxy）
npm install
npm run dev

# 2. 打包桌面安装包（详见 desktop/README.md）
cd desktop
npm install
npm run dist:mac   # macOS 生成 .dmg / .zip
npm run dist:win   # Windows 生成 .exe（安装版 + 便携版）
```

## 核心功能

- **总览与全部数据**：支持分页（20 / 50 / 100 / 全部）、防抖搜索、批量勾选导出与删除、Excel / CSV / Markdown 表格直接导入。
- **对比图表（最多 10 张表）**：纵轴为分数、横轴为时间，内置 **15 种**浅色/深色适配颜色；支持**图例多选对比**、趋势连线、Bar 柱状图切换、CSV/Excel 导入与 **2× 高清 PNG / SVG 导出**。
- **2 分钟临时数据与撤回**：删除、修改、批量导入、合并或重置前均自动保存快照，支持弹窗内撤回、`⌘Z` / `Ctrl+Z` 及右上角倒计时抽屉。
- **存储保护与跨端互通**：实时监控 5MB 本地空间并自动镜像至 IndexedDB 安全区；支持绑定本地同步文件（如 iCloud Drive / OneDrive）及基于时间戳的 **JSON 智能合并**。
- **API 接口对接**：自带安全服务端代理（绕过 CORS 跨域）、定时自动刷新与失败重试。
- **其他（侧边栏可折叠收纳）**：文档笔记（TXT / Markdown + 从 API 拉取）、组类别、API 接口对接与数据洞察。
