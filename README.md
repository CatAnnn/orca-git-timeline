# Git Timeline for Orca

![Git Timeline in Orca with three local changes above a color-coded graph of branches, merges and tags.](images/cover.png)

在 Orca **右侧栏 → Git Timeline** 查看本地工作区的更改、分支和提交图。单击提交查看说明、父提交和变更文件。默认中文，面板跟随 Orca 的明暗主题。

A read-only Git graph for local workspaces. Open **Git Timeline** in the right sidebar and select **EN** to switch to English. Browse branches, inspect merges and copy commit hashes without leaving Orca.

Orca 1.4.326 的公开插件 API 只能新增右栏标签，`sidebarCards` 尚未开放，无法在原生源代码管理的更改列表下嵌入视图。本插件在独立标签内把分支和可折叠更改列表放在上方，时间线紧贴下方。不会修改原生界面。暂存、提交及远端同步请使用 Orca 的源代码管理。

## Screenshots · 界面预览

Each pair shows two states of the same panel using a fictional repository. 每组图片展示同一面板的两种状态，演示仓库及作者均为虚构。

**Light · 工作区更改与分支筛选**

Review staged and unstaged changes, then select a branch to inspect its history.

![Light theme showing modified, staged and untracked files alongside a commit selected on the routes branch.](images/light.png)

**Dark · 合并提交详情**

Follow the graph across branches and tags. Select a merge to see both parents and the files changed relative to the first parent.

![Dark theme showing all refs alongside a selected merge with two parents and two added files.](images/dark.png)

## v1.0.2

This patch adds the cover and screenshots to the Orca listing, README and ZIP. Runtime code and permissions are unchanged. 本版仅更新展示素材、说明和打包配置，插件功能和权限与 v1.0.1 一致。

## 安装与验证

需要 Orca 桌面版 **1.4.326 或更新版本**，以及 Orca 主机 PATH 中支持 `git --no-lazy-fetch --version` 的 Git。开发环境为 Windows、Orca 1.4.326 和 Git 2.56.0.windows.4。插件无需 npm、额外服务或运行时依赖包。

### 下载 ZIP

1. 从 [GitHub Releases](https://github.com/CatAnnn/orca-git-timeline/releases/tag/v1.0.2) 下载 `git-timeline-1.0.2.zip` 和 `SHA256SUMS`。在下载目录用 PowerShell 运行 `Get-FileHash .\git-timeline-1.0.2.zip -Algorithm SHA256` 比对摘要，或使用 `sha256sum -c SHA256SUMS`。解压并进入包含 `orca-plugin.json` 的目录。
2. 先检查清单、代码和授权，再从该目录执行下列命令。

```sh
orca plugin validate . --json
orca plugin inspect . --json
orca plugin install . --json
```

### 从版本标签安装

也可以从发布者 CatAnnn 的 GitHub 仓库直接安装。两种安装方式任选一种即可。

```sh
orca plugin install CatAnnn/orca-git-timeline@v1.0.2 --json
```

### 授权与核对

如果出现 `approval_required`，确认来源、内容和权限可信后，由本人执行该次输出的 `error.data.command`。文件发生变化后请重新核对授权。若插件系统关闭，请自行决定是否在 Settings → Plugins 启用。

用 `orca plugin list --json` 确认版本为 1.0.2。打开本机 Git 工作区，点击右侧栏 Git Timeline 图标。用 `git log -1 --oneline` 核对当前提交。普通父目录不会自动扫描子仓库，请选择目标仓库或其内部目录。

## 操作

- 更改列表显示 Git 的 XY 状态码。两列分别表示暂存区和工作树，`??` 为未跟踪项。列表限高并单独滚动。数字按 `git status --porcelain=v1 -unormal --no-renames --ignore-submodules=all` 返回的记录数统计。**整个未跟踪目录计为 1 项**，即使包含多个文件，总数也可能小于逐文件统计的工具。忽略子模块，重命名按删除和新增显示。为避免执行外部过滤器，会禁用检测到的 clean/process 驱动，因此带 LFS 或其他过滤器的工作区状态可能与命令行不同。
- 范围默认「自动」，显示 HEAD 和已配置的上游引用。也可选当前分支、全部本地已知引用或单独分支、远端跟踪分支和标签。所有远端信息均为本地记录。定位按钮会选中 HEAD，如当前范围没有加载它，把查看范围切回当前分支，不会执行检出。分离 HEAD 仍能查看历史。
- 每页 60 条，按 Git 拓扑顺序排列。实心为普通提交，空心大圆为 HEAD，带中心点的圆为合并。不同颜色标出轨道。悬停查看完整哈希、作者、时间和引用，单击打开详情，再单击或按 Esc 关闭。合并的变更文件相对第一父提交。复制按钮写入完整哈希，若剪贴板受限，会选中文本供手动复制。
- 打开面板、切换工作区时读取。外部操作后点刷新，翻页时若引用有变化请重新刷新。语言和折叠选择只在当前面板会话中保留。
- 变更文件显示前 300 项，引用选择器最多 500 项，超长文本截断。极宽的图会压缩轨道，深度分页需要 Git 跳过前面已读的提交。单个 Git 进程限时 10 秒，输出上限 12 MiB，响应接近 Orca 1 MiB 限制时会提示。仅支持本机工作树及 linked worktree，排除 SSH、远程运行时和 UNC 路径。裸仓库、没有 Git、缺失对象或访问被拒绝时请检查本地环境。

## 权限与数据

- `trusted-worker` 允许插件在 Orca 主机上以当前用户权限运行独立 Node.js 进程，**具有该账户的系统访问能力**。只安装审阅过的代码。这里的只读是插件自身行为约束。
- 唯一声明的能力 `workspace:read` 允许读取项目、工作区、路径、分支、代理状态和终端等上下文并接收变化。面板订阅 `workspace.changed`。后台用 `workspace.readContext` 和 `workspace.list` 按 ID 确定当前本地路径，不接受面板指定的目录、程序或任意 Git 参数。
- 通过固定 Git 子命令和参数数组读取，禁用 shell、可选锁、懒加载、凭据交互、Git 传输和外部差异工具。不调用 fetch、pull、push 或仓库写入命令。没有遥测、远程资源、额外存储或终端授权。历史、作者姓名、提交正文和文件名会显示在本地面板中，请注意这些内容本身可能含敏感信息。面板使用文本节点渲染，不把 Git 输出当作 HTML。

## 源码开发与验证

在源码根目录使用近期 Node.js（本地使用 26）、npm、Git、Orca CLI。预览默认使用已安装的 Chrome，设置 `BROWSER_CHANNEL=msedge` 可选择 Edge。打包使用支持 ZIP 的 bsdtar（Windows 自带的 tar.exe）。Windows PowerShell 若禁止 npm.ps1，可使用 npm.cmd。

```sh
orca plugin types . --json
npm ci --ignore-scripts
npm run typecheck
npm test
npm run preview
npm run package
orca plugin validate dist/git-timeline-1.0.2 --json
orca plugin check dist/git-timeline-1.0.2 --json
orca plugin inspect dist/git-timeline-1.0.2 --json
```

测试仅在临时合成仓库中构造提交和工作树。离线预览以模拟的 Orca 上下文连接真实 worker 和 HTML 面板，在 `preview/` 生成截图。Orca 的 `plugin check` 不实际渲染 HTML 面板，预览不能替代授权后在 Orca 内的验证。安装目录和压缩包位于 `dist/`，按白名单只包含清单、说明、展示图片、许可证和运行所需源码。

## 许可证

本项目采用 [MIT 许可证](LICENSE)。Copyright (c) 2026 CatAnnn。
