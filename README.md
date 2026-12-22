# DeskGrid · 个人数据工作台

具有 macOS 玻璃质感的个人数据、文档与多产品对比工作台，支持手动录入、外部 API 对接、Markdown 表格实时转 2D Spot 散点图（纵轴分数 · 横轴时间 · 15 色区分产品），以及最多 **10 个**对比表格的创建与管理。

---

## 下载桌面版（macOS `.dmg` & Windows `.exe`）

<!-- DOWNLOAD_LINKS_START -->
最新版本已自动打包完成（[查看 Release 页面](https://github.com/LG-leo/My-APP-stats/releases/tag/latest)）：

| 平台 | 安装包 | 直接下载 |
| --- | --- | --- |
| macOS (.dmg) | 构建排队中 / 暂未生成 | [查看 Actions](https://github.com/LG-leo/My-APP-stats/actions) |
| Windows 便携版 (.exe) | `DeskGrid-Portable-1.0.0-x64.exe` | [点击下载](https://github.com/LG-leo/My-APP-stats/releases/download/latest/DeskGrid-Portable-1.0.0-x64.exe) |
| Windows 安装版 (.exe) | `DeskGrid-Setup-1.0.0-x64.exe` | [点击下载](https://github.com/LG-leo/My-APP-stats/releases/download/latest/DeskGrid-Setup-1.0.0-x64.exe) |

- **在线直接打开（免安装）**：[打开共享链接](https://ais-pre-avvz7sxkruqxtwjn7et2wd-516446706518.europe-west2.run.app)
<!-- DOWNLOAD_LINKS_END -->

> **提示**：未签名的个人打包 `.dmg` 首次在 macOS 上打开时若提示无法验证，按住 `Control` 点击应用图标 → 选择 **「打开」** 即可。

---

## 本地运行 / 自己打包

```bash
# 1. 启动网页开发版
npm install
npm run dev

# 2. 打包桌面安装包（详见 desktop/README.md）
cd desktop
npm install
npm run dist:mac   # macOS 生成 .dmg / .zip
npm run dist:win   # Windows 生成 .exe（安装版 + 便携版）
```

## 核心功能

- **总览与全部数据**：表格优先展示具体数据，支持快速新增行、筛选排序、粘贴 Markdown 表格导入与 CSV 导出。
- **对比图表（最多 10 张表）**：纵轴为分数、横轴为时间，内置 **15 种**浅色/深色适配的产品颜色，支持点击图例单独聚焦、趋势连线、Bar 柱状图切换、15 产品示例与 `.md` 导出。
- **其他（侧边栏可折叠收纳）**：文档笔记（TXT / Markdown + 从 API 拉取）、组类别、API 接口对接与数据洞察。
- **本地持久化**：所有内容自动保存在本地，可在「偏好设置」中调整玻璃通透度、深浅模式并导出 / 导入完整 JSON 备份。
