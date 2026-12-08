<p align="center">
  <img src="assets/icon-256.png" width="104" alt="纸读 PaperPet" />
</p>

<h1 align="center">纸读 PaperPet</h1>

<p align="center">
  <b>陪你精读论文的 Windows 桌宠。</b><br />
  知道你在 Zotero 里读哪一篇，也看得懂公式、假设和推导。
</p>

<p align="center">
  <a href="https://github.com/yj-xie/PaperPet/releases/latest"><b>⬇ 下载安装包</b></a>
  &nbsp;·&nbsp;
  <a href="#功能一览">功能一览</a>
  &nbsp;·&nbsp;
  <a href="#快速开始">快速开始</a>
  &nbsp;·&nbsp;
  <a href="#模型接入">模型接入</a>
  &nbsp;·&nbsp;
  <a href="#工作原理">工作原理</a>
  &nbsp;·&nbsp;
  <a href="README.md">English</a>
</p>

<p align="center">
  <a href="https://github.com/yj-xie/PaperPet/releases/latest"><img src="https://img.shields.io/github/v/release/yj-xie/PaperPet?style=flat-square&color=2f5f8a&label=release" alt="Release" /></a>
  <img src="https://img.shields.io/badge/platform-Windows%2010%2F11-2f5f8a?style=flat-square" alt="Platform" />
  <img src="https://img.shields.io/badge/Zotero-7%20%7C%208%20%7C%2010-6f9d8b?style=flat-square" alt="Zotero" />
  <img src="https://img.shields.io/badge/Electron-37-22303a?style=flat-square" alt="Electron" />
  <img src="https://img.shields.io/badge/license-MIT-c59b4a?style=flat-square" alt="MIT" />
</p>

<p align="center">
  <img src="docs/hero-carbon-question.png" width="400" alt="纸读在真实论文上回答研究问题" />
  <br />
  <sub><b>真实运行截图</b>：《Predictability and causal identification of carbon prices using interpretable machine learning》<br />右侧鱼眼提问刻度条正悬停第 5 问，局部展开并显示问题摘要</sub>
</p>

---

> 纸读平时是一只趴在屏幕角落的小纸宠，点开就是一个论文研读面板。它不接管你的 PDF，也不要求把论文传到别处——Zotero 照旧用，纸读只在旁边陪读。

## 它是什么

纸读是一只 **Windows 桌面悬浮窗**，面向统计学、概率论、机器学习理论和应用数学方向的英文论文。

在 Zotero 里打开一篇 PDF，本地桥接插件会把阅读现场告诉纸读：

- 正在读哪一篇：标题、作者、年份、期刊、PDF 页数
- 当前页码与当前页正文
- 你在 PDF 里的精确选段，以及它前后的上下文
- 你的高亮与批注
- Zotero 抽取出的分页全文

纸读把这些整理成一个受控的上下文窗口，交给 **DeepSeek / 任意 OpenAI 兼容接口**，或交给发布在 **火山引擎 HiAgent** 上的智能体。回答会标注页码与章节，区分 definition / assumption / theorem / lemma，逐步展开推导，并用 KaTeX 渲染公式。

## 功能一览

### 跟着论文走

- 📄 **当前论文同步** —— 在 Zotero 里切换 PDF，桌宠跟着切换；论文卡显示标题、作者、年份、期刊、页数与高亮数。
- 🎯 **选段就是问题** —— 双击或拖选一段文字，底部出现 `p.X 选段` 胶囊。精确选区以 `<selected_text exact="true">` 单独发送，前后 ±2500 字符窗口另放 `<selection_context>`，模型不会把上下文误当成选段。跨附件或超时离开原页的旧选区会被丢弃。
- 🧭 **页码与章节感知** —— 全文按页切分，识别 Roman、数字、字母编号的章节标题；回答能落到 `§3.1, p.6` 这样的具体位置，而不是泛泛复述摘要。
- 🔎 **整篇检索** —— BM25 从全文中找出最相关的 5 段原文；中文问题会自动补英文术语（约束 → constraint，残差 → residual）。

### 读懂公式

- 🖼️ **截图转 LaTeX** —— `Win+Shift+S` 截住公式，回纸读 `Ctrl+V`（或点图片按钮 / “解读截图”）。视觉模型先逐字转写成 LaTeX，再解释含义。专治 PDF 文本层抽丢公式字形。
- 💡 **先直觉，再推导** —— 遇到多重求和、积分、期望、范数、约束优化等复杂式子，先给一个生活化类比或低维例子，再进入形式化推导，不必每次都说“举个例子”。
- ∑ **流式公式渲染** —— Markdown + KaTeX 边生成边渲染，公式不会在流式输出中被拆坏；思考过程可折叠。解释选段、展开推导、查记号、给直觉、考考我、本节总结，一键切换研读动作。

### 读得顺手

- 🐟 **鱼眼提问刻度条** —— 从第 2 个问题开始，对话右缘出现一列刻度：悬停会拉长并显示“第 N 问”和问题摘要，点击平滑回跳，当前视口所在的刻度保持高亮。布局以被悬停的刻度为静态锚点，鼠标在同一刻度内移动不会让刻度漂来漂去。
- 🌗 **一键昼夜** —— 标题栏的日 / 月按钮在“纸感浅色”和“夜读深色”之间即时切换，选择会被记住；设置里仍保留跟随系统 / 浅色 / 深色。
- 🪟 **窗口与字号一起缩放** —— 拖任一边或任一角，范围 360×520 到 760×1000；字号随窗口按比例变化，尺寸下次启动沿用。
- 🗂️ **按论文记忆与导出** —— 对话按论文分别保存；标题栏导出 Markdown / JSON 或复制 Markdown（`Ctrl+Shift+E`），文件带论文元信息与轮次编号，适合整理读书笔记或交给别的工具继续分析。

### 可控与安全

- 🔐 **密钥本地加密** —— OpenAI Key 与 HiAgent Apikey 分开保存，Windows 下用 DPAPI 加密；也支持环境变量。
- 🔌 **双模型通道** —— OpenAI 兼容接口与 HiAgent 智能体各有一套独立配置，随时切回，互不覆盖。
- 🧾 **桥接不联网** —— Zotero 插件只往本机写 JSON 和文本，不发起任何网络请求；论文内容只在你点击发送时离开本机。
- 🐾 **桌宠形态** —— 透明、无边框、始终置顶、可拖拽；托盘常驻，`Ctrl+Alt+P` 全局显示 / 隐藏，一键收成小纸宠。

## 界面速览

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshot-workspace.png" width="350" alt="展开后的研读面板" /><br />
      <sub><b>展开研读</b>：论文卡、当前页、选段、公式与快捷研读同屏</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshot-settings.png" width="290" alt="设置与双模型接入" /><br />
      <sub><b>模型连接</b>：OpenAI 兼容与 HiAgent 两套配置独立保存</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshot-question-rail.png" width="290" alt="鱼眼提问刻度条" /><br />
      <sub><b>提问刻度条</b>：悬停拉长并预览问题，点击回跳</sub>
    </td>
    <td width="50%" align="center" valign="middle">
      <img src="docs/screenshot-collapsed-pet.png" width="196" alt="收起后的桌宠" /><br />
      <sub><b>收起桌宠</b>：保留气泡、页码与 Zotero 连接状态</sub>
    </td>
  </tr>
</table>

## 快速开始

### 一键安装（推荐）

1. **下载安装包。** 打开 [Releases](https://github.com/yj-xie/PaperPet/releases/latest)，下载 `PaperPet-1.0.2-Setup.exe`（约 98 MB）。
2. **先完全退出 Zotero。** 不只是关窗口，还要在系统托盘里退出——安装器需要写 Zotero 的插件目录。
3. **双击安装。** 默认装到 `%LOCALAPPDATA%\Programs\PaperPet`（可在安装界面自定义位置），创建桌面和开始菜单快捷方式，并自动为 Zotero 装上 PaperPet Bridge。
4. **填入模型。** 打开纸读 → **设置 → 模型连接** → 填 Base URL、API Key、模型 → 点 **测试连接**。
5. **开始读。** 重新打开 Zotero，打开一篇 PDF，在文里选中一句话，在纸读里提问。

> 安装包没有代码签名，Windows 可能提示“未知发布者”。点 **更多信息 → 仍要运行** 即可。个别安全软件会对打包安装器误报，可加入信任后重试。

> 如果安装时 Zotero 仍开着，安装器会先提示。也可以只装应用，之后在纸读 **设置 → Zotero 桥接 → 打开插件文件**，再到 Zotero 的 **工具 → 插件** 里手动安装。

### 手动安装桥接插件

- **Zotero 正在运行**：纸读 **设置 → Zotero 桥接 → 打开插件文件**；再在 Zotero 里 **工具 → 插件 → 右上角齿轮 → 从文件安装插件**，选择 `paperpet-bridge.xpi`。
- **Zotero 已退出**：纸读 **设置 → Zotero 桥接 → 一键安装 / 更新**，然后重新打开 Zotero。
- **直接下载**：仓库里的 [`prebuilt/paperpet-bridge.xpi`](prebuilt/paperpet-bridge.xpi)，或 Release 附件中的 `paperpet-bridge.xpi`。

桥接插件兼容 Zotero 7、8、10，只写本地文件，不联网。

### 从源码运行

```bash
pnpm install
node node_modules/electron/install.js   # 如果 pnpm 跳过了 Electron postinstall
pnpm start      # 开发启动，已带 --no-sandbox
pnpm demo       # 演示数据，不需要 Key / Zotero
```

打包便携版：

```bash
node scripts/sync-vendor.mjs   # marked / DOMPurify / KaTeX
pnpm build:plugin              # 构建 Zotero 桥接 .xpi
node scripts/package.mjs       # 生成 dist/release/PaperPet-win32-x64/
```

> 在 Windows Server 或远程桌面会话里，请用 **`启动纸读.vbs`** 或带 `--no-sandbox` 的快捷方式启动，不要直接双击 `PaperPet.exe`——某些环境没有可用的 Chromium GPU 沙箱。渲染进程仍启用 `contextIsolation`、关闭 `nodeIntegration`。

## 常用操作

| 我想…… | 这样做 |
|---|---|
| 理解一句话 | 选中它，点 **解释选段** |
| 看懂一步推导 | 选中那一步，点 **展开推导** |
| 查一个符号 | 选中含符号的式子，点 **查记号**；或直接问“λ 是什么” |
| 读丢了的公式 | `Win+Shift+S` 截公式 → 回纸读 `Ctrl+V` → 发送 |
| 先要一个直觉 | 点 **给直觉**；复杂公式也会主动举例 |
| 检验自己 | 点 **考考我**，先看问题，再看参考答案 |
| 看懂一整节 | 点 **本节总结**，或问“这一节的证明路线是什么” |
| 回到之前的问题 | 鼠标移到对话右侧刻度条，悬停看原文，点一下回跳 |
| 白天 / 夜里读 | 点标题栏的日 / 月按钮 |
| 导出当前对话 | 点标题栏导出图标 → Markdown / JSON / 复制 Markdown（`Ctrl+Shift+E`） |
| 换一篇论文 | 在 Zotero 打开另一个 PDF，对话自动切换 |
| 字太小 / 想多看几行 | 拖动窗口边缘或角落，字号跟着缩放 |
| 只留桌宠 | 点标题栏收起按钮；点小纸宠的气泡再展开 |
| 临时隐藏 | 点 `×`、用托盘图标，或按 `Ctrl+Alt+P` |

## 模型接入

「设置 → 模型连接」顶部是 **模型来源** 开关，两套配置各自独立保存。

| | OpenAI 兼容（默认） | HiAgent 智能体 |
|---|---|---|
| 适合 | DeepSeek、OpenAI、学校网关、Ollama / vLLM | 已在火山引擎 HiAgent 上发布的智能体 |
| 需要填写 | Base URL、API Key、模型 | API 地址、Apikey、UserID |
| 提示词 | 纸读本地系统提示词 + 论文 dossier | 使用平台提示词；论文 dossier 随本轮 Query 发送，不传本地 system |
| 会话 | 每次请求携带对话历史 | 每篇论文复用一个平台会话 |
| 截图提问 | 支持，需配置视觉模型 | 暂不支持 |
| 拉取模型列表 | 支持 | 不支持 |

**OpenAI 兼容模式**

- Base URL 默认 `https://api.deepseek.com`，任何兼容 `/v1` 的端点都行。
- Key 用 Windows DPAPI 加密保存，也可用环境变量 `DEEPSEEK_API_KEY`。
- 默认模型 `deepseek-chat`；点“拉取”可读取接口的模型列表。
- 截图解读需要支持图片输入的模型，填在 **截图 / 图片理解模型**；留空则复用主模型。
- 404 / 模型不存在时，先检查 Base URL 是否多了或少了 `/v1`。

**HiAgent 智能体模式**

- **API 地址**填智能体预览页给出的 `apiurl`；缺少 `/api/proxy/api/v1` 时纸读会自动补全。
- **Apikey** 在智能体的“API 访问”里获取，与 OpenAI Key 分开加密，也可用 `HIAGENT_API_KEY`。
- **UserID** 为 1–20 个字符，作为调用方的用户标识。
- **响应模式**可选流式（默认）或阻塞；点“停止”会取消平台侧任务。
- 智能体的提示词、模型和知识库在 HiAgent 平台内配置。建议使用 [`hiagentdoc/hiagent纸读paperpet提示词.md`](hiagentdoc/hiagent纸读paperpet提示词.md)：其中说明了论文上下文已随 Query 传入，智能体不要等待 PDF 附件，也不要调用文件转换工具。

## 阅读上下文如何装配

<p align="center">
  <img src="docs/fig-pipeline.png" width="860" alt="上下文装配管线" />
</p>

从 PDF 文本到一次请求，纸读做四件事：

1. **清洗与分页** —— 修连字、软连字符、断词连字符和乱码，按页切分。
2. **章节识别** —— 识别 Roman / 数字 / 字母编号的节标题，定位定理、定义、假设。
3. **分块与检索** —— 按句切块并建 BM25 索引；中文问题先扩英文术语，再按页去重取前 5 段。
4. **选段定位** —— 在全文里精确定位选段，附带 ±2500 字符窗口，并优先带上当前页。

装配结果分成两半：

- `system: PAPER DOSSIER` —— 标题、作者、年份、期刊、DOI、标签、页数、摘要、章节图、全文（全文模式下）。同一篇论文内保持稳定，便于复用接口的前缀缓存。
- `user: 问题现场` —— `selected_text`、`current_page`、`retrieved_passages`、`reader_annotations` 和本轮问题。每次提问变化。

**三种上下文模式**

| 模式 | 发送内容 | 适合 |
|---|---|---|
| **智能**（默认） | 元数据 + 摘要 + 章节图 + 当前页 + 选段 + 5 段检索 | 日常精读，约 15–25k 字符 |
| **全文** | 整篇 PDF 分页文本放进 dossier | 需要全局视角的长论文 |
| **仅选段** | 只发选段 + 当前页 | 最省、最私密 |

上下文预算可选 24k / 60k / 120k / 240k 字符（约 8k / 20k / 40k / 80k tokens）。选段跨附件、或超过 30 分钟且已离开原页，会被丢弃，避免旧选区串到新论文。

## 工作原理

<p align="center">
  <img src="docs/fig-architecture.png" width="880" alt="纸读总体架构" />
</p>

```text
Zotero 7/8/10 + PaperPet Bridge（bootstrap 插件）
        │  context.json + papers/<key>.txt（本地文件）
        ▼
Electron 主进程
  ├─ ZoteroBridge  监听当前论文、页码和选段
  ├─ paper-context 分页、章节、BM25 与提示词装配
  ├─ llm           OpenAI 兼容 SSE 流式（含 image_url）
  ├─ hiagent       HiAgent chat_query_v2 流式 / 阻塞、停止
  └─ history       按论文保存对话
        │
        ▼
透明置顶 BrowserWindow
  └─ HTML / CSS / JS + marked + DOMPurify + KaTeX
```

几个关键取舍：

- **不用向量库。** 单篇论文通常 5–50k 词，BM25 加章节标题已经够用，零额外依赖、毫秒级。
- **固定系统前缀。** 论文 dossier 放 system，问题相关的选段与检索结果放 user，同一篇论文反复提问更容易命中接口前缀缓存。
- **插件写文件而不是开 HTTP 端口。** 不占端口、不受 Zotero 本地 API 开关影响、不用处理 CORS；桌面端只读。
- **自绘缩放而不是原生透明窗缩放。** 四边四角自定义拖动，配合浏览器缩放让字号与窗口同比变化。
- **动效以静态锚点为准。** 刻度条只把被悬停的刻度作为锚点做离散布局，鼠标在同一刻度内移动不重排，避免元素漂移。

### 项目结构

```text
paperpet/
├─ electron/
│  ├─ main.js              # 窗口、托盘、IPC、截图、插件安装
│  ├─ preload.js           # 安全 IPC 白名单
│  ├─ config.js            # 配置 + DPAPI 密钥存储
│  ├─ zotero-bridge.js     # 读 context.json，跟随论文切换
│  ├─ paper-context.js     # 清洗、分页、章节、BM25、提示词装配
│  ├─ llm.js               # OpenAI 兼容 SSE 流式
│  ├─ hiagent.js           # HiAgent API（会话、SSE、停止）
│  ├─ hiagent-sessions.js  # 按论文保存 HiAgent 会话 ID
│  ├─ exporter.js          # Markdown / JSON 导出
│  └─ history.js           # 按论文分的对话存储
├─ src/                    # 桌宠 UI（原生 HTML / CSS / JS + KaTeX）
├─ zotero-plugin/          # manifest.json + bootstrap.js
├─ installer/              # Windows 一键安装器
├─ scripts/                # 构建、图标、打包、mock LLM
├─ test/                   # node:test 单元测试
└─ docs/                   # 截图与架构图
```

## 隐私与本地数据

- Zotero 插件只写 `%APPDATA%\PaperPet\bridge\`，不联网。
- 论文正文和截图只在你点击发送时进入请求。
- API Key 用 Electron `safeStorage`（Windows DPAPI）加密；HiAgent Apikey 单独加密。
- 对话按论文保存在 `%APPDATA%\PaperPet\desktop\conversations\`，不上传。
- **仅选段** 模式只发送选中文字和当前页，不发整篇全文。
- 截图只发给你配置的视觉模型，本地历史只保留缩略图。

```text
%APPDATA%\PaperPet\
├─ bridge\                  # Zotero 桥接插件写入
│  ├─ context.json          # 当前论文 + 页码 + 选段 + 高亮
│  ├─ plugin.log            # 插件日志（排查用）
│  ├─ papers\<key>.txt      # PDF 分页全文
│  └─ papers\<key>.json     # 全文缓存元数据
└─ desktop\                 # 纸读本体
   ├─ config.json           # 配置（密钥加密）
   ├─ hiagent-sessions.json # 按论文保存的 HiAgent 会话 ID
   └─ conversations\        # 按论文分的对话
```

## 开发与测试

```bash
pnpm test        # 37 个 node:test 单元测试
```

- 上下文处理：清洗、乱码修复、分页、章节识别、BM25、精确选段定位、定位失败回退、提示词装配、选区新鲜度与附件归属。
- 导出：Markdown 轮次、JSON 结构、文件名清洗，并确认不嵌入截图 base64。
- HiAgent：API 地址规范化、Query 拼装与截断、会话创建、SSE 增量合并、阻塞模式、错误映射、连接测试、按论文的会话持久化。

端到端用本地 mock OpenAI SSE 服务验证流式、KaTeX、上下文元信息和历史写入；截图链路用 mock vision 请求验证剪贴板读图、缩略图、`image_url` 消息和视觉模型选择。真实环境在 Zotero 10.0.6 + 真实 PDF 上验证过当前论文、页码、全文缓存、拖选 / 双击选段和高亮读取。

## 最近更新

| 版本 | 主要内容 |
|---|---|
| **v1.0.2** | 修复 Zotero 10.x 下单独安装桥接插件被判“不兼容”；桥接与应用同步 1.0.2 |
| **v1.0.1** | 当前页优先与章节感知，修复长上下文里当前页被截断；中文问题术语扩展；安装器处理运行中的纸读 |
| **v1.0.0** | 鱼眼提问刻度条、一键昼夜、HiAgent 双通道、对话导出、Windows 一键安装器 |

## 已知限制

1. **PDF 公式字形可能缺失。** 很多数学 PDF 使用 Type3 或没有 ToUnicode 映射的字体，Zotero 文本层会丢掉 `ω_k` 和上下标。用截图解读兜底，需要接口支持图片输入。
2. **一键安装桥接要求 Zotero 已退出。** Zotero 运行时会重写 `extensions.json`；运行中请走“打开插件文件”与官方插件管理器。
3. **暂不自动写 Zotero 笔记。** 回答可以一键复制，笔记功能不在当前版本范围。
4. **只在 Windows 上打包和实测。** 核心代码跨平台，但托盘、开机启动和安装器面向 Windows。
5. **回答质量取决于模型与预算。** 复杂推导建议换更强的文本模型；上下文越长，接口费用越高。
6. **HiAgent 模式有限制。** 暂不支持截图输入和拉取模型列表；提示词、模型、知识库在平台内配置。

## 排错

| 症状 | 检查 |
|---|---|
| 一直显示“等待 Zotero…” | Zotero 是否在运行？PaperPet Bridge 是否启用？看 `%APPDATA%\PaperPet\bridge\plugin.log` 里有没有 `started` |
| 论文卡空白 | 在 Zotero 里双击 PDF，让 reader 标签页成为当前标签；等 2 秒 |
| 选段胶囊不出现 | 在 PDF 文本层上双击或拖选；扫描版 PDF 没有文本层，无法选段 |
| 回答偏离选段 | 确认已用 v1.0.1+；精确选段与上下文窗口已分开，跨论文或过期选区会被丢弃。仍出现时，检查选区是否跨页 |
| 插件装不上 / 更新后消失 | 完全退出 Zotero 再打开；在“工具 → 插件”里确认 PaperPet Bridge 已启用。Zotero 更新可能清掉侧载插件，重新执行“一键安装 / 更新”或重装 `.xpi` |
| 401 / 402 | Key 无效或余额不足；点“测试连接” |
| 404 / 模型不存在 | 检查 Base URL 的 `/v1`；点“拉取”确认模型名 |
| 截图提问失败 | 配置一个支持图片输入的“截图 / 图片理解模型” |
| 双击 `PaperPet.exe` 崩溃 | 用 `启动纸读.vbs` 或桌面快捷方式（带 `--no-sandbox`） |
| 改了源码但界面没变 | 日常运行的是安装版；把改动同步到 `resources\app\src` 或重新打包，并先结束所有 `PaperPet.exe` 进程 |

## 许可证

MIT。请遵守所读论文及模型服务的版权与使用条款。

---

<p align="center">
  <sub>Made by <a href="https://github.com/21aQ">21aQ</a> · 维护于 <a href="https://github.com/yj-xie/PaperPet">github.com/yj-xie/PaperPet</a> · MIT License</sub>
</p>