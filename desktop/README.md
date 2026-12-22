# 打包为 macOS `.dmg` 与 Windows `.exe`

本目录是一个独立的 **Electron + electron-builder** 桌面打包工程，不会影响网页端开发和构建。所有数据（`localStorage`）都会自动持久化保存在桌面客户端本地的用户数据目录中。

## 方式一：在本机打包（需要 Node.js 18+）

1. 先在项目根目录安装一次依赖：
   ```bash
   npm install
   ```
2. 进入 `desktop/` 目录安装桌面打包依赖：
   ```bash
   cd desktop
   npm install
   ```
3. 执行对应平台的打包命令：
   - **打包 macOS（`.dmg` 与 `.zip`，在 Mac 上运行）**：
     ```bash
     npm run dist:mac
     ```
   - **打包 Windows（NSIS 安装包 `.exe` + 免安装便携版 `.exe`，在 Windows 上运行）**：
     ```bash
     npm run dist:win
     ```
   - **本地直接预览桌面窗口**：
     ```bash
     npm start
     ```

打包完成后，安装包会生成在 `desktop/release/` 目录中。

> **提示（未签名安装包）**：自己打包的 `.dmg` 没有 Apple 开发者公证签名。在 macOS 上首次打开时如果提示无法验证，可以 **按住 Control 点击应用图标 → 选择「打开」** 即可正常运行。

---

## 方式二：用 GitHub Actions 云端自动同时打包 `.dmg` 和 `.exe`

如果手头只有一台电脑（比如只有 Mac 或只有 Windows），可以把项目同步到 GitHub 后：

1. 打开你的 GitHub 仓库 → 顶部点击 **Actions**。
2. 在左侧选择 **Build Desktop Installers (DMG & EXE)**。
3. 点击右侧 **Run workflow** 运行。
4. 等待几分钟构建完成，在本次运行页面的 **Artifacts** 区域即可直接下载：
   - `DeskGrid-macOS`（包含 `.dmg`）
   - `DeskGrid-Windows`（包含安装版和便携版 `.exe`）
