# Antigravity · 结城理独立动效版

适用于 Windows 版 Antigravity 2.34.0 至 2.40.0。支持官方英文版、已汉化的客户端，以及本机的 `AntigravityChineseAuto` 自动维护模式。

![2.40 浅色首页预览，使用示例项目和昵称](./首页预览.png)

[深色首页](./深色首页预览.png) · [水花转场](./P3R水花60fps预览.gif) · [会话立绘](./会话立绘动作预览.gif) · [头像眨眼](./头像眨眼预览.gif) · [自动化与插件](./自动化与定制立绘动效预览.gif)

## 2.40 界面

- **首页**采用钴蓝斜切背景、结城理名牌和双行中文问候。日期与时间按本机时钟更新，窗口较小时自动收起。英文界面保留英文问候。
- **聊天**保留半透明动态立绘。五种头像随回复轮换，最新回复和鼠标指向的头像会眨眼。长回复的代码、表格和列表使用完整正文宽度。
- **导航和功能页**保留侧栏蓝蝶、切换时的水花、自动化水下立绘、插件塔罗立绘和设置页的 `SYSTEM` 画面。右侧浏览器与聊天画布分开着色。
- **减少动态效果**时显示静态立绘。窗口隐藏后暂停视频与时钟，重新显示时同步时间。

## 安装

需要 Windows 版 Antigravity 和 Node.js 18 或更高版本。可用 `winget install OpenJS.NodeJS.LTS` 安装 Node.js。

1. 完整解压主题包，保留 `theme` 目录。也可从[项目仓库](https://github.com/970316ml-cloud/antigravity-makoto-motion)获取源码。
2. 保存正在编辑的内容，等智能体任务结束。双击 **安装结城理动效版.cmd**。已装旧版时可以直接重装。
3. 安装器会尝试正常关闭并重新打开客户端。如果仍驻留在托盘，先从托盘退出，再运行安装器。

有多个安装目录时，用 PowerShell 指定目标。卸载时在命令末尾加 `-Restore`。

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Install-Theme.ps1 -InstallDir "D:\Apps\Antigravity"
```

## 更新与还原

| 客户端 | 更新后 | 恢复安装前界面 |
| --- | --- | --- |
| 官方英文版 | 官方更新替换程序文件后重新安装主题 | 双击 **卸载并恢复原版界面.cmd** |
| 第三方社区汉化版 | 先卸载主题，再更新汉化，最后重装主题 | 双击 **卸载并恢复原版界面.cmd**，还原原来的汉化包 |
| 个人自动汉化版 | 兼容的版本由现有维护流程依次应用汉化和主题 | 双击 **恢复纯汉化界面.cmd**，保留汉化并关闭主题补装 |

自动维护模式要求客户端位于 `%LOCALAPPDATA%\Programs\antigravity`，并已安装 `AntigravityChineseAuto`。它沿用原来的快捷方式、更新回调与维护任务。主题包本身不创建定时任务。

已在自动维护模式下安装主题时，可在解压目录运行下面的命令，保留当前窗口和会话。新版会在完全退出后的下一次维护时生效。只收进托盘会继续使用当前版本。若在等待期间卸载主题，更新会一并取消。

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Install-Theme.ps1 -OnNextStart
```

如果主题仍启用、汉化与更新接入完整、当前文件与登记的纯汉化备份逐字节一致，下一次维护会补回缺失的主题。客户端运行时会等待。主动卸载后保持纯汉化。检测到外部改动时，先确认所用补丁和版本，保留已有备份。

## 兼容验证

2.40.0 的本地窗口使用 HTTP，2.39.0 使用 HTTPS。主题在两种协议下都只加载到本机主界面。2.40.0 的回复新增了一层容器，头像随实际正文框定位。

- 2.39.0、2.40.0 的官方包副本均验证了独立版安装、还原和自动汉化更新衔接。
- 运行 `node --test tests/hub.test.cjs` 可检查两种本地地址、远程窗口和嵌入框架的加载条件。
- 第三方汉化的兼容性取决于其对 `app.asar` 的改动。安装器按安装目录、版本和归档内容绑定备份，遇到不匹配会停止。

---

## 随附小工具说明（`WindowTransitions.exe`）

为了消除 Windows 窗口最小化/还原时的系统残影，主题内置了一个可选的 23 行 C# 辅助小工具（源码位于 [theme/WindowTransitions.cs](./theme/WindowTransitions.cs)，仅调用 Windows 原生 DWM 接口关闭窗口过渡动画，无任何联网或第三方依赖）：

- **重编译脚本**：双击或在 PowerShell 运行 [build-helper.ps1](./build-helper.ps1) 即可用 Windows 自带的 C# 编译器从源码重新生成。
- **编译命令**：
  ```powershell
  C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe /nologo /target:winexe /optimize+ /out:theme\WindowTransitions.exe theme\WindowTransitions.cs
  ```
- **当前版本文件校验（SHA-256，记录于 [theme/WindowTransitions.sha256](./theme/WindowTransitions.sha256)）**：
  `9ed843c4940528844de2a8d81f43bb49fc733f9d60dc8d5fce13447731f893f5`
- **可随时删掉**：客户端启动前会核对该文件的 SHA-256；如果你不需要它或直接删掉 `WindowTransitions.exe`，主题只会跳过“关闭系统窗口缩放动画”这一步，**所有界面主题与结城理动效均照常工作**。

---

## 文件夹里有什么

```text
antigravity-makoto-motion/
├── 安装结城理动效版.cmd           # 双击一键安装主题
├── 卸载并恢复原版界面.cmd         # 双击卸载主题、还原安装前状态（原版/社区汉化适用）
├── 恢复纯汉化界面.cmd             # 双击恢复纯中文界面（AntigravityChineseAuto 适用）
├── 使用说明.txt                   # 简明文本版使用说明
├── Install-Theme.ps1              # 安装、备份、回滚与卸载主脚本
├── prepare.cjs                    # 主题打包、备份校验与文件完整性检查脚本
├── chinese-auto-compat.cjs        # AntigravityChineseAuto 2.39.0+ 托盘锚点兼容修补模块
├── build-helper.ps1               # 从源码重新编译 WindowTransitions.exe 的脚本
├── window-hook.cjs                # 自动汉化模式下的窗口事件挂载辅助
├── update-extension.txt           # 自动汉化模式下的更新衔接模板
├── tests/hub.test.cjs             # 本机主窗口加载条件测试
└── theme/
    ├── makoto.css                 # 主界面、侧边栏、聊天气泡与设置面板配色样式
    ├── motion.css                 # 立绘呼吸、蓝蝶振翅、水波浮动与 5 种头像眨眼动画
    ├── pages.css                  # 自动化、个性化定制、右键菜单与右侧分栏样式
    ├── renderer.js                # 页面切换转场、Canvas 实时水花与头像轮换逻辑
    ├── asar.cjs                   # 零依赖 ASAR 归档读写工具
    ├── patch.cjs                  # 主题注入脚本
    ├── window-events.cjs          # 窗口还原防白屏与辅助工具校验脚本
    ├── WindowTransitions.cs       # 窗口过渡动画关闭工具 C# 源码
    ├── WindowTransitions.exe      # 上述源码编译出的可选辅助程序
    ├── WindowTransitions.sha256   # 辅助程序的 SHA-256 校验值
    └── art/                       # 结城理动态立绘视频、5 种眨眼头像与 UI 贴图素材
```

---

## 代码与美术素材声明

- **代码部分**：本仓库中的安装与卸载脚本（`*.ps1`、`*.cmd`）、构建脚本（`*.cjs`）、前端动效与样式代码（`renderer.js`、`*.css`）以及 `WindowTransitions.cs` 均为本项目编写的实现代码。
- **美术素材（`theme/art/`）**：`theme/art/` 中的角色立绘、Spine 动作视频（`portrait-idle.webm`）、5 种眨眼头像、名牌/阿卡纳/蓝蝶/命令牌等贴图提取自《女神异闻录 3 Reload》社区模组 `P3Makoto`（结城理-储君）及原作相关美术资源。**列出素材来源仅作致谢，不代表拥有这些第三方美术资源的公开再分发授权**；本仓库素材仅供个人非商业学习与本地主题体验，若需公开二次分发打包文件，请先取得原作者/权利人授权或替换为自制素材。
