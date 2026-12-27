# Antigravity · 结城理独立动效版

适用于 Windows 版 Antigravity，已在 2.43.1 的官方程序副本上验证安装与还原。主题保留官方菜单和更新流程。要换语言，请在 Antigravity 设置中选择 **简体中文、繁體中文或 English**，无需重装主题。

![结城理浅色首页，使用示例项目和昵称](./首页预览.png)

[深色首页](./深色首页预览.png) · [侧栏蓝蝶](./侧栏蓝蝶实机.gif) · [水花转场](./P3R水花60fps预览.gif) · [会话立绘](./会话立绘动作预览.gif) · [头像眨眼](./头像眨眼预览.gif) · [自动化与插件](./自动化与定制立绘动效预览.gif)

预览沿用 2.40 版截图与动图。问候语、工具栏和菜单文字以当前客户端为准。

## 界面

- **首页**保留钴蓝斜切背景、结城理名牌和蓝蝶。日期与时间取自本机，星期跟随界面语言切换。窗口较小时自动收起时钟。
- **聊天**使用半透明动态立绘。五种头像随回复轮换，最新回复和鼠标指向的头像会眨眼。长回复中的代码、表格与列表保留正文宽度。
- **导航和功能页**保留水花转场、自动化水下立绘、插件塔罗立绘和设置页的 `SYSTEM` 画面。
- 系统开启**减少动态效果**后改用静态立绘。窗口隐藏时暂停视频与时钟，重新显示时同步时间。

## 安装

需要 Node.js 18 或更高版本，可用 `winget install OpenJS.NodeJS.LTS` 安装。请在有权限修改客户端安装目录的账户下操作。

1. 将整个主题包解压到新目录，保留脚本和 `theme` 目录的相对位置。
2. 保存工作，等任务与官方更新结束，从托盘完全退出 Antigravity。
3. 双击 **安装结城理动效版.cmd**。看到 `standalone / install` 后，用原来的官方快捷方式启动客户端。

如果有多套客户端或使用自定义目录，请在解压目录打开 PowerShell，指定含 `Antigravity.exe` 的目录。卸载时对同一目录使用 `-Restore`。

```powershell
$client = Read-Host 'Antigravity 安装目录'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Install-Theme.ps1 -InstallDir $client
```

## 旧版迁移与更新

- **已安装独立版**且安装记录和原版备份完整时，退出客户端后直接运行新版安装脚本。脚本从原版备份重新生成主题。
- **旧版由其他工具维护**时，请按原工具说明停用定时维护和启动挂钩，卸下旧补丁。必要时用同版官方安装程序修复。确认官方客户端能正常启动、切换语言，再退出并安装主题。请勿把旧包文件混入新目录。
- **官方更新后**，若主题被替换，等更新结束后按安装步骤重装。新安装使用更新后的程序作为还原起点。若新版的程序结构发生变化导致安装被拒绝，请保留官方版本，等待主题适配。

## 卸载与还原

完全退出 Antigravity，双击 **卸载并恢复原版界面.cmd**，或对上面选定的目录运行下面的命令。

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Install-Theme.ps1 -InstallDir $client -Restore
```

安装器将原始 `resources/app.asar` 保存在 `%LOCALAPPDATA%\Programs\AntigravityMakotoMotion\backups`，按安装目录、版本和原始文件内容区分。还原会核对安装记录、当前文件和备份，保留原版备份。若官方更新已恢复原版，无需再次卸载。

遇到备份缺失、文件已被修改或版本不匹配时，请保留现有文件，使用对应版本的官方安装程序修复，勿跨版本复制 `app.asar`。若安装意外中断并留下 `transaction.json`，请先保留其中列出的备份和暂存目录，核对恢复路径后再处理。

## 验证

安装器只在 `dist/main.js` 注册主题窗口事件，并在 `dist/preload.js` 末尾加载外观和动效。官方问候语、工具栏文字与语言选择由客户端管理。

在项目根目录运行 `node --test tests/hub.test.cjs`，可检查本机主窗口、远程工作区和嵌入框架的加载条件。

Windows 上可用同版干净的 `Antigravity.exe` 与 `resources/app.asar` 测试真实安装入口。脚本复制这两个文件到一个新目录，隔离主题状态，依次执行安装、重装与还原。测试保留副本，便于核对结果。

```powershell
$stock = Read-Host '未安装主题的官方程序目录'
$testDir = Join-Path $env:TEMP ("makoto-test-" + [guid]::NewGuid())
node .\tests\verify-install.cjs $stock $testDir
```

测试会逐项比较归档内容，检查主进程、预加载、菜单、更新器和协议处理脚本的语法，并核对还原后的归档与原文件逐字节一致。

## 可选窗口工具

[WindowTransitions.exe](./theme/WindowTransitions.exe) 通过 Windows DWM 接口关闭窗口最小化和还原时的过渡动画，以减少残影。安装包提供 [C# 源码](./theme/WindowTransitions.cs)、[重编译脚本](./build-helper.ps1) 和 [SHA-256 校验值](./theme/WindowTransitions.sha256)。工具缺失或校验失败时，主题跳过这一步，界面与立绘动效仍可使用。

## 代码与美术素材声明

安装脚本、构建工具、前端动效与样式、窗口工具源码由本项目编写。`theme/art/` 中的角色立绘、动作视频、五种头像及名牌、阿卡纳、蓝蝶等贴图来自《女神异闻录 3 Reload》社区模组 `P3Makoto`（结城理-储君）及原作相关美术资源。素材仅供个人非商业学习与本地主题体验。公开二次分发前请取得作者或权利人授权，或换用自制素材。
