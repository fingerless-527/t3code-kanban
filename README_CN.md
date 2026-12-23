<p align="center">
  <img src="./assets/logo.svg" width="76" height="76" alt="T3 Code Kanban logo" />
</p>

<h1 align="center">T3 Code Kanban（活动项目看板）</h1>

<p align="center">长在 T3 Code 里的 4 列注意力流转看板，让多 Agent 并行工作清清爽爽。</p>

<p align="center">
  <a href="https://github.com/fingerless-527/t3code-kanban/releases/latest"><strong>直接下载</strong></a> ·
  <a href="#30-秒快速上手">快速上手</a> ·
  <a href="#让-ai-帮你装">让 AI 帮你装</a> ·
  <a href="#从源码构建">源码构建</a> ·
  <a href="./docs/ios.md">iPhone 与 iPad</a> ·
  <a href="./README.md">English</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/T3_Code-v0.1.17-111827?style=flat-square" alt="T3 Code v0.1.17" />
  <img src="https://img.shields.io/badge/Release-v0.1.17--kanban.1-2563EB?style=flat-square" alt="Release v0.1.17-kanban.1" />
  <img src="https://img.shields.io/badge/License-MIT-3B82F6?style=flat-square" alt="MIT License" />
  <img src="https://img.shields.io/badge/零侵入-不改本体-10B981?style=flat-square" alt="零侵入不改本体" />
</p>

<p align="center">
  <img src="./assets/hero-board.png" width="100%" alt="T3 Code Kanban 四列注意力看板实景：待处理、正在处理（实时耗时计时）、待我确认（原生绿勾与全标已看）、已看过与已归档" />
</p>

当你同时跑 5 到 15 个 AI 对话、跨好几个项目甚至多台机器时，原生的单列侧边栏很快就会失控——你一眼看不出谁还在跑、谁跑超 10 分钟可能卡住了、谁刚跑完等你拍板、谁已经看过了。

**T3 Code Kanban** 通过 [T3 Code](https://github.com/pingdotgg/t3code) 官方自带的 **使用自定义前端（Use Custom Frontend）** 机制，直接把一套安静、顺手的 4 列看板放进 T3 Code 侧边栏里：不用额外起服务，不修改软件本体，自动跟随中/英文界面语言，不习惯随时一键切回原版。

---

## 四列如何帮你省心

| 列名 | 会自动流进来的内容 | 你要做的事 |
| --- | --- | --- |
| **待处理** | 你的本地任务排队队列，支持按高优筛选 | 按 `N` 新建任务（支持语音输入与**新开 Worktree**），或拖进「正在处理」交给 AI |
| **正在处理** | 本地或远程机器上正在执行的对话，自带每秒实时计时与超 10 分钟慢任务提醒 | 一眼看清并发进度，点开随时查看、追问或停止 |
| **待我确认** | AI 刚跑完的新完成对话（原生绿勾 `✓`）、等你审批/回答的对话、方案就绪、异常中断 | 原地弹浮层极速清收件箱（`⌘⇧D` 已看下一条、`⌘⇧A` 归档下一条），或列头一键**全标已看** |
| **已看过 / 已归档** | 你已经看过的留存对话，**置顶优先，其余严格按最新时间倒序** | 继续推进、置顶、批量清理超 3 天沉睡线程，或切换近 7 天归档 |

想专心收尾时，点顶栏 **焦点** 一键切到只看「正在处理 + 待我确认」的宽敞双列模式；在 13 寸笔记本或半屏窗口下，每列自动保持最小宽度并支持平滑横向滚动，再也不挤卡片。

---

## 核心体验

- **留在看板里就能发任务。** 新建任务支持原生语音输入与 **新开 Worktree** 隔离分支，按 `Enter` 直接发出（`Shift+Enter` 换行），任务直接进「正在处理」列，不会把你拉离当前看板。
- **浮层内原生 Git Diff + PPT/PDF 右侧分屏。** 单击卡片或点击右上角完成通知即可直达居中原生浮层；点顶栏 `Diff` 按钮直接在右侧分屏看全部代码改动（带变更文件数）与 PPT/HTML/PDF 预览，中间分割线可自由拖拽（`35%–68%` 记住宽度）；同时原生支持命令审批、AI 多选题（`ask_question`）、方案就绪一键批准执行、图片灯箱与更早历史加载。
- **Superhuman 级待确认极速流。** 浮层顶栏实时显示 `待确认 N` 剩余计数，支持 `⌘⇧D` 标为已看并直跳下一条、`⌘⇧A` 归档并直跳下一条，列头支持一键「全标已看」。
- **思考中无锁连续追问。** AI 还在思考时可连续输入多句即时上屏，带可视化排队待发条（支持立刻插队/取消）、原生三列模型与思考强度选择器（含收藏 ★）、`Plan / 默认` 与 `全权限 / 审批` 运行模式切换、原生语音听写、空输入框按 `↑`/`↓` 回溯历史提问，以及按 `Esc` 后**文字和截图草稿双留存**。
- **更克制的高信噪比卡片。** 运行中卡片自带每秒计时与超 10 分钟黄色提醒；主状态胶囊互斥去噪、模型标签悬浮显示、待确认/报错带 1 行微摘要，全列统一按**置顶优先 + 最新活跃时间倒序**排列。
- **双语自适应 + 静默更新提醒。** 自动跟随 T3 界面语言切换中/英文；后台每 24 小时静默检查一次 GitHub 最新 Release，有新版时顶栏出现低调胶囊，一键复制升级命令，不弹窗不打扰。

<p align="center">
  <img src="./assets/hero-modal.png" width="100%" alt="居中原生对话浮层：支持右侧原生 Git Diff 分屏、可拖拽分割线、待确认计数、Plan/全权限切换、语音输入与快捷回复" />
</p>

---

## 30 秒快速上手

适配 **T3 Code v0.1.17** *（可在 T3 Code「关于」中查看版本号）*。无需安装 Node、Git 或任何开发环境。

| 系统 | 一行下载命令 |
| --- | --- |
| **macOS / Linux** | `curl -fsSL https://raw.githubusercontent.com/fingerless-527/t3code-kanban/main/scripts/install-release.sh \| bash` |
| **Windows (PowerShell)** | `irm https://raw.githubusercontent.com/fingerless-527/t3code-kanban/main/scripts/install-release.ps1 \| iex` |
| **手动下载** | 打开 [Releases](https://github.com/fingerless-527/t3code-kanban/releases/latest) 下载 `t3code-kanban-dist-v0.1.17.zip` 解压 |

下载解压后，在 T3 Code 里启用：

1. 顶部菜单栏点 **视图 → 使用自定义前端…**（英文版为 **View → Use Custom Frontend…**）。
2. 选中包含 `index.html` 的 `dist` 文件夹（一键脚本默认放在 `~/.t3code-kanban/dist`），点击 **信任并使用**。
3. 点击左侧栏的 **活动看板** 即可使用。

### 以后如何更新

已经装过的话，不需要重新选目录或重新信任：直接再跑一遍上面同一行安装命令即可（看板顶栏发现新版时也可以一键复制该命令）。脚本会自动拉取最新 Release、把旧版本备份到 `~/.t3code-kanban/dist.prev` 并原地替换 `dist`，然后在 T3 Code 里按一下 **`Cmd+R`**（Windows/Linux 按 `Ctrl+R`）刷新就立刻生效。

### 让 AI 帮你装

不想自己开终端？把下面这句话直接发给 T3 Code（或 Claude Code / Codex）：

```text
请运行 https://github.com/fingerless-527/t3code-kanban 的安装脚本，把最新版预构建包下载解压到 ~/.t3code-kanban/dist，确认 index.html 存在后，把目录路径告诉我，方便我在「视图 -> 使用自定义前端」里选中。不要改动 T3 Code 安装包本体和 desktop-settings.json。
```

---

## iPhone、iPad 与 iPhone Duo

<p align="center">
  <img src="./assets/ios-duo-board.png" width="100%" alt="展开的 iPhone Duo 上的看板：待处理、带实时计时的正在处理、待确认、已查看四列并排" />
</p>

看板也有原生 App，由你自己构建并安装。它专为 **iPhone Duo** 设计：展开时四列并排；半折时，待确认列表和实时对话分列折痕两侧；合上时外屏显示单列。折叠或展开时，正在看的对话会一直跟着你。

```bash
./scripts/build-ios.sh simulator   # 或 device
```

需要一台装有 Xcode 27.1 或更高版本的 Mac。安装步骤、各种布局和 Siri 操作见 **[docs/ios.md](./docs/ios.md)**（英文）。

---

## 常用快捷键

| 快捷键 | 作用 |
| --- | --- |
| `N` | 在看板页直接弹出新建任务 |
| `/` | 在看板页聚焦搜索框 |
| `Enter` / `Shift+Enter` | 新建任务直发或快捷回复发送 / 换行 |
| `Cmd+Shift+D` / `Ctrl+Shift+D` | 浮层内标为已看并自动切到下一条待确认 |
| `Cmd+Shift+A` / `Ctrl+Shift+A` | 浮层内一键验收归档并自动切到下一条待确认 |
| `Alt+←` / `Alt+→` | 在预览浮层里切换上一条 / 下一条对话 |
| `↑` / `↓`（空输入框） | 回溯当前对话发过的历史提问 |
| `Esc` | 取消就地改名、关闭分屏 Diff/文件预览，或关闭浮层（保留文字与截图草稿） |
| `Cmd+V` / `Ctrl+V` | 在新建任务或快捷回复里直接粘贴截图或文件 |
| 点击右上角完成通知 | 直接跳回看板并自动弹出该对话的居中浮层 |
| 双击卡片 | 直接跳进 T3 原生完整对话窗口 |
| 双击浮层标题 | 原地重命名当前对话 |

---

## 从源码构建

适合想看全部代码或自行适配新版本的开发者（需本机已有 `git`、`node`、`pnpm`、`vp`）：

```bash
git clone https://github.com/fingerless-527/t3code-kanban.git
cd t3code-kanban
./scripts/build-from-source.sh v0.1.17
```

脚本会浅克隆对应版本的 `pingdotgg/t3code`，应用 [`patches/`](./patches) 里的轻量侧边栏补丁和 [`overlay/`](./overlay) 看板源码，生成干净的 `dist/` 目录。

---

## 大家最关心的 4 个问题

- **会改我的 T3 Code 安装包吗？** 不会。完全走官方自带的 Custom Frontend 加载入口，原应用零修改。
- **会上传我的对话或代码吗？** 不会。纯本地静态页面，只连接你自己的 T3 Code 服务，本地待办、分屏宽度与偏好仅存在浏览器 `localStorage`。唯一可选外联是每 24 小时静默请求一次 GitHub Releases 接口检查有无新版前端，不附带任何个人或项目数据。
- **不习惯怎么切回原版？** 顶部菜单点 **视图 → 恢复默认前端**（或清除自定义前端）即可秒回原版，任何对话数据都不会丢。
- **T3 Code 官方升版了怎么办？** 等本仓库 Releases 更新对应版本包覆盖解压，或者自己跑一行 `./scripts/build-from-source.sh <新版本号>` 即可。

---

## 作者、免责声明与开源协议

由 **会飞的三十（[fingerless-527](https://github.com/fingerless-527)）** 维护——平时在传统行业带业务，不手写代码，但习惯用 AI 亲手造自己每天真要用的小工具。

> **非官方社区项目声明**：本项目为独立的非官方自定义前端扩展，与 T3 Tools, Inc. 无任何隶属、赞助或官方背书关系。“T3 Code” 为 T3 Tools, Inc. 的商标。

基于 [MIT License](LICENSE) 开源（详见 [NOTICE](NOTICE)），核心框架基于 [pingdotgg/t3code](https://github.com/pingdotgg/t3code)（MIT）。
