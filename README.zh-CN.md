# 纸读 PaperPet

[English](README.md) | **简体中文**

> 会陪你读论文的桌宠。知道你在 Zotero 里读哪一篇，能就正文、公式、假设和推导回答你的疑惑。

纸读是一个 **Windows 桌面悬浮窗**：平时是一只趴在屏幕角落的小纸宠，点开就是一个论文研读面板。它通过一个轻量 Zotero 插件读取当前打开的 PDF、所在页码、选中文字、高亮和全文，再把这些上下文交给 DeepSeek（或任意 OpenAI 兼容接口），也可以交给在火山引擎 HiAgent 上发布的智能体，做精读问答。

针对 **统计学、概率论、机器学习理论、应用数学** 的英文论文设计：回答会标注页码/章节、区分 definition / assumption / theorem、逐步展开推导、用 LaTeX 渲染公式，并在上下文不足时明确说“论文这里没有写”。

## 功能

- **当前论文同步**：Zotero 里切换 PDF，桌宠同步切换论文；显示标题、作者、年份、期刊、PDF 页数。
- **选中即问**：在 PDF 里双击/拖选一段文字，面板底部出现“p.X 选段”胶囊。真实选区以 `<selected_text exact="true">` 精确发送，前后 ±2500 字符窗口单独放在 `<selection_context>`，模型不会再把窗口误当成选段；跨附件或离开原页超过 30 分钟的旧选区会被丢弃。
- **整篇精读**：读取 Zotero 的 PDF 全文缓存，按页切分，自动识别章节（Roman / 数字 / 字母小节）和定理、定义、假设。
- **相关段落检索**：对中文问题做术语扩展（“约束 → constraint”“残差 → residual”…），用 BM25 找出最相关的 5 段原文，连同当前页、选段、Zotero 高亮一起送给模型。
- **公式渲染**：行内 `$...$`、独立公式 `$$...$$` 都用 KaTeX 渲染，流式输出时也不会把公式拆坏。
- **截图解读**：按 `Win+Shift+S` 截公式 → 回到纸读按 `Ctrl+V`（或点输入框左侧的图片按钮 / “解读截图”），图片会先显示缩略图；发送后模型**先逐字转写成 LaTeX，再解释**。适合 PDF 文本层把公式抽丢的情况。
- **复杂公式主动举例**：遇到多重求和、积分、期望、范数、约束优化等复杂公式，纸读会先给出直观例子，再逐步推导，不需要你每次说“举个例子”。
- **双模型接入**：设置里可在 OpenAI 兼容接口与 **HiAgent 智能体**之间一键切换。HiAgent 模式会为每篇论文保留一个平台侧会话、流式返回（含思考过程）、支持停止，并把智能体 Apikey 与 OpenAI Key 分开加密保存。
- **可调整的窗口**：拖动窗口四边/四角改变大小；字号会随窗口按比例缩放（约 0.9×–1.35×），不会出现窗口变大字还是很小的情况。
- **六种快捷研读**：解释选段、展开推导、查记号、给直觉、考考我、本节总结。
- **对话记忆**：按论文分别保存历史；切换论文自动切换对话；重启后还在。
- **导出对话**：标题栏的导出按钮可以把当前论文的问答保存为 Markdown / JSON，或直接复制 Markdown。导出文件带论文元信息和轮次编号，便于整理读书笔记、复核回答或继续分析；截图图片数据不会嵌入，只标记该轮有图。
- **问题导航条**：同一篇论文问到第 2 个问题时，对话右侧会出现一条细刻度条，每次提问对应一个刻度。鼠标悬停显示问题原文，点击平滑滚回那一轮；当前视口所在的刻度会高亮。
- **一键昼夜切换**：标题栏的日 / 月按钮在“纸感浅色”和“夜读深色”之间一键切换，选择会被记住；设置里仍保留“跟随系统 / 浅色 / 深色”。
- **桌宠形态**：透明、无边框、始终置顶、可拖动；收起后只剩一只小纸宠和一句话；托盘图标可唤回；`Ctrl+Alt+P` 全局显示/隐藏。
- **隐私可控**：API Key 用 Windows DPAPI 加密；只有你主动提问时才发送当前论文的相关片段；插件只在本机写 JSON，不联网。

![面板](docs/screenshot.png)

![公式与推导](docs/screenshot-formula.png)

![截图解读](docs/screenshot-image.png)

## 快速开始（打包版）

### 1. 启动

双击解压目录里的 **`启动纸读.vbs`**（无控制台窗口）。

> 为什么不直接双击 `PaperPet.exe`？
> 某些 Windows Server / 远程桌面会话没有可用的 Chromium GPU 沙箱，Electron 会在启动时崩溃。`启动纸读.vbs` 会带 `--no-sandbox` 启动；渲染进程仍然启用了 `contextIsolation`、关闭了 `nodeIntegration`。
> 也可以双击 `创建桌面快捷方式.ps1` 生成带同样参数的桌面快捷方式。

### 2. 填入模型 API Key

点桌宠右上角 **设置 → 模型连接**：

- Base URL：默认 `https://api.deepseek.com`，也可填 OpenAI、硅基流动、学校网关、Ollama 等兼容地址。
- API Key：只保存在本机（Windows DPAPI 加密）。
- 模型：默认 `deepseek-chat`；点“拉取”可以读取接口返回的模型列表。
- 截图模型：如果用于截图解读，需要填写支持图片输入的模型，例如 `gpt-4o`，或你所用接口提供的视觉模型；留空则复用上面的模型。
- 点“测试连接”，看到“连接正常”即可。

> 也支持环境变量 `DEEPSEEK_API_KEY`（设置里的 `keySource` 会显示“环境变量”）。

> 想用火山引擎 **HiAgent 智能体**？在“模型连接”里把 **模型来源** 切到“HiAgent 智能体”，填 API 地址、Apikey 和 UserID 即可，详见下文“模型接入”。

### 3. 安装 Zotero 桥接

**方式 A（推荐，Zotero 运行时）**

1. 在纸读里点 **设置 → Zotero 桥接 → 打开插件文件**；
2. Zotero → **工具 → 插件 → 右上角齿轮 → Install Plugin From File…**；
3. 选择 `paperpet-bridge.xpi`；
4. 不需要重启，Zotero 7/8/10 支持运行时安装 bootstrapped 插件。

**方式 B（Zotero 已退出）**

1. 完全退出 Zotero（包括托盘图标）；
2. 纸读 **设置 → 一键安装 / 更新**；
3. 重新打开 Zotero。

预编译的插件也放在：[`prebuilt/paperpet-bridge.xpi`](prebuilt/paperpet-bridge.xpi)。

桥接插件只负责把当前 PDF 的元数据、全文缓存、页码、选段和批注写入本地文件：

```
%APPDATA%\PaperPet\bridge\context.json
%APPDATA%\PaperPet\bridge\papers\<attachment-key>.txt
```

纸读读取这些本地文件。插件没有任何网络请求。

### 4. 开始读

1. 在 Zotero 里打开一篇 PDF；
2. 纸读的论文卡会自动出现标题；
3. 在 PDF 里选中一句话 / 双击一个词；
4. 在纸读里点“解释选段”，或直接输入问题；
5. 公式抽取不全时：`Win+Shift+S` 截图 → 回到纸读按 `Ctrl+V` → 点发送。

## 常用操作

| 场景 | 怎么做 |
|---|---|
| 这一步为什么成立 | 选中那一步，点 **展开推导** |
| 这个 λ 是什么 | 选中含 λ 的式子，点 **查记号**；或直接问“λ 是什么” |
| 公式抽取乱码 | 按 `Win+Shift+S` 截公式，回纸读按 `Ctrl+V`，点发送；模型会先转写 LaTeX 再解释 |
| 没读懂整节 | 点 **本节总结**，或问“这一节的证明路线是什么” |
| 检验自己 | 点 **考考我**，先只看问题，再看参考答案 |
| 换一篇论文 | 在 Zotero 里打开另一个 PDF；对话自动切换 |
| 字太小 / 想多看几行 | 拖动窗口四边或四角；字号会跟着缩放 |
| 只想要桌宠 | 点标题栏的“—”；点小纸宠的对话气泡展开 |
| 临时隐藏 | 点“×”或托盘图标；`Ctrl+Alt+P` 全局切换 |
| 导出当前对话 | 点标题栏导出图标 → Markdown / JSON / 复制 Markdown（`Ctrl+Shift+E`） |
| 回到之前的某个问题 | 鼠标移到对话右侧的刻度条上，悬停看问题原文，点一下滚回去 |
| 白天 / 夜里读 | 点标题栏的日 / 月按钮，一键切换深浅色 |

### 导出对话

点标题栏的下载图标（或 `Ctrl+Shift+E`）：

- **Markdown 文件**：带论文标题/作者/年份/DOI 的 front matter，然后是编号的 `User` / `PaperPet` 轮次，便于整理读书笔记、复核回答或继续分析。
- **JSON 文件**：`paperpet.conversation/v1` 结构，含消息角色、时间、上下文元信息，以及模型返回的 reasoning（如果有）。
- **复制 Markdown**：同样的内容直接进剪贴板。

截图图片数据不会导出，只在对应轮次标注“有截图”，以控制文件体积。导出的是当前论文的对话。

![导出菜单](docs/screenshot-export.png)

## 配置项

- **阅读上下文**
  - `智能`（默认）：标题/摘要/章节图 + 当前页 + 选段 + 5 段 BM25 检索；约 15–25k 字符。
  - `全文`：整篇 PDF 放入 system prompt，上下文完整，请求字符数较多。
  - `仅选段`：只发选段 + 当前页，不发送全文。
- **上下文预算**：24k / 60k / 120k / 240k 字符。
- **选区实时性**：跨 PDF 附件、或超过 30 分钟且已离开原页的选区会被丢弃，避免旧选段串到新论文或新页面。
- **显示思考过程**：如果模型返回 `reasoning_content`，默认折叠。
- **始终置顶 / 开机启动**。
- **主题**：跟随系统、纸感浅色、夜读深色；标题栏的日 / 月按钮可以直接在浅色和深色之间切换。
- **截图 / 图片理解模型**：与主模型分开配置；只影响带图片的提问。
- **模型来源**：OpenAI 兼容接口（默认）或 HiAgent 智能体，两套配置独立保存，详见下文“模型接入”。
- **窗口大小**：拖动边缘即可；尺寸会记住，下次启动沿用，字号按尺寸自动缩放。

## 模型接入（OpenAI / HiAgent）

「设置 → 模型连接」顶部有 **模型来源** 开关，两套配置各自独立保存，可随时切回。

- **OpenAI 兼容接口**（默认）：填 Base URL、API Key、模型；DeepSeek、学校网关、Ollama 等兼容地址都行。Key 用 Windows DPAPI 加密，也可用环境变量 `DEEPSEEK_API_KEY`。
- **HiAgent 智能体**（火山引擎 HiAgent 上发布的应用）：
  - **API 地址**：填智能体预览页给出的 `apiurl`；如果缺少 `/api/proxy/api/v1`，纸读会自动补全。
  - **Apikey**：在智能体预览页打开“API 访问”后获取，与 OpenAI Key 分开加密保存，也可用环境变量 `HIAGENT_API_KEY`。
  - **UserID**：1–20 个字符，作为调用 API 的用户标识。
  - **响应模式**：流式（默认）或阻塞。

智能体的提示词、模型和知识库都在 HiAgent 平台内配置，纸读只负责把论文上下文拼进本轮 Query。每篇论文会复用一个平台侧会话，清空对话时一并清除；点“停止”会取消平台侧任务。HiAgent 模式暂不支持截图输入，也不能拉取模型列表。

HiAgent 模式下，纸读还会发送 `selected_text` / `selection_context` / `current_page` 的输入协议。平台提示词请使用 [`hiagentdoc/hiagent纸读paperpet提示词.md`](hiagentdoc/hiagent纸读paperpet提示词.md) 的新版（已覆盖旧版）：其中明确要求智能体不要等待 PDF 附件、不要调用文件转换工具，解释选段只针对 `selected_text`。

## 隐私

- 论文内容只在**你点击发送**时进入请求；插件同步本身不联网。
- 截图会发送到你配置的“截图 / 图片理解模型”接口；本地对话仅保留缩略图，不写入 Zotero。
- API Key 使用 Electron `safeStorage`（Windows DPAPI）加密后写入 `config.json`；也支持只放在环境变量里。
- HiAgent 的 Apikey 与 OpenAI Key 分开加密保存，也可用环境变量 `HIAGENT_API_KEY`；HiAgent 模式下拼好的论文上下文会发往你配置的智能体接口。
- 对话按论文保存在 `%APPDATA%\PaperPet\desktop\conversations\`，不上传。
- 模型接口由你自己配置；如果你填的是第三方中转，请自行确认其隐私政策。
- “仅选段”模式下只发送选中文字和当前页，不发送整篇全文。

## 目录与数据

```
%APPDATA%\PaperPet\
├─ bridge\                 # Zotero 桥接插件写入
│  ├─ context.json         # 当前论文 + 页码 + 选段 + 高亮
│  ├─ plugin.log           # 插件日志（排查用）
│  └─ papers\<key>.txt     # PDF 全文缓存
└─ desktop\                # 纸读本体
   ├─ config.json          # 配置（Key 加密）
   ├─ hiagent-sessions.json # 按论文保存的 HiAgent 会话 ID
   └─ conversations\       # 按论文分的对话
```

## 实现方式

```text
Zotero 7/8/10 + PaperPet Bridge（bootstrap 插件）
        │  context.json + papers/<key>.txt（本地文件）
        ▼
Electron 主进程
  ├─ ZoteroBridge：监听当前论文、页码和选段
  ├─ paper-context：分页、章节识别、BM25 检索和提示词组装
  ├─ llm：OpenAI 兼容 SSE 流式请求（含 image_url 消息）
  ├─ hiagent：HiAgent chat_query_v2 流式 / 阻塞、停止、思考过程
  └─ history：按论文保存对话
        │
        ▼
透明置顶 BrowserWindow
  └─ HTML/CSS/JS 桌宠界面 + marked + DOMPurify + KaTeX
```

主要设计取舍：

- **不用向量库**：单篇论文 5–50k 词，BM25 + 章节标题足够；零额外依赖、毫秒级。
- **固定系统提示词**：论文固定信息（标题/摘要/章节图/全文）放在 system，问题相关的选段和检索结果放在 user；同一篇论文反复提问时更容易复用接口的前缀缓存。
- **插件写文件而不是开 HTTP 端口**：不占端口、不受 Zotero 本地 API 开关影响、不需要处理 CORS；桌面端只读。
- **本地加密而不是明文 Key**：`safeStorage` 不可用时退回 base64 并提示（`config.js` 有注释）。

## 开发

```bash
# 依赖
pnpm install
node node_modules/electron/install.js   # 如 pnpm 跳过了 Electron postinstall

# 同步前端 vendor（marked / DOMPurify / KaTeX）
node scripts/sync-vendor.mjs

# 构建 Zotero 插件 .xpi
pnpm build:plugin

# 启动（开发）
pnpm start                # 已带 --no-sandbox
pnpm demo                 # 演示数据，不需要 Key / Zotero

# 单元测试
pnpm test

# 打包 Windows 便携目录
pnpm package
```

### 项目结构

```
paperpet/
├─ electron/
│  ├─ main.js              # 窗口 / 托盘 / IPC / 截图 / 插件安装
│  ├─ preload.js           # 安全 IPC 暴露
│  ├─ config.js            # 配置 + DPAPI
│  ├─ zotero-bridge.js     # 读 context.json，监听论文切换
│  ├─ paper-context.js     # 全文清洗、章节、BM25、提示词组装
│  ├─ llm.js               # OpenAI 兼容 SSE 流式
│  ├─ hiagent.js           # HiAgent 智能体 API（会话 / 流式 / 停止）
│  ├─ hiagent-sessions.js  # 按论文保存 HiAgent 会话 ID
│  └─ history.js           # 按论文分文件的历史
├─ src/                    # 桌宠 UI（原生 HTML/CSS/JS + KaTeX）
├─ zotero-plugin/          # manifest.json + bootstrap.js
├─ scripts/                # 构建 / 图标 / 打包 / mock LLM
└─ test/                   # node:test 单元测试
```

## 已知限制

1. **PDF 公式字形可能缺失**。很多数学 PDF 的公式使用 Type3 / 无 ToUnicode 的字体，Zotero 的文本层会丢掉 `ω_k`、上下标等。纸读提供**截图解读**作为兜底：按 `Win+Shift+S` 截公式，回纸读按 `Ctrl+V`，视觉模型会先转写 LaTeX 再解释。这需要你的接口支持图片输入；如果当前模型不支持，设置里单独填一个视觉模型。
2. **一键安装要求 Zotero 已退出**。Zotero 运行时会重写 `extensions.json`，因此一键安装需要先退出 Zotero。运行中请使用“打开插件文件”，按官方插件管理器安装。
3. **没有自动写 Zotero 笔记**。回答可以一键复制；笔记功能不在本版范围。
4. **只在 Windows 上打包/实测**。核心代码是跨平台的，但托盘、开机启动和安装脚本针对 Windows。
5. **回答质量取决于所选模型**。默认 `deepseek-chat`；复杂推导可换用更强的文本模型；截图解读必须使用支持图片输入的模型。较长上下文会增加接口调用成本。
6. **HiAgent 模式有限制**。暂不支持截图输入，也不能拉取模型列表；智能体的提示词、模型和知识库在 HiAgent 平台内配置，不在纸读里。

## 排错

| 症状 | 检查 |
|---|---|
| 面板一直“等待 Zotero…” | Zotero 是否运行？桥接插件是否启用？`%APPDATA%\PaperPet\bridge\plugin.log` 有没有 `started` |
| 论文卡空白 / “还没打开论文” | 在 Zotero 里双击 PDF，让 reader 标签页成为当前标签；等 2 秒 |
| 选段不出现 | 在 PDF 文本上双击或拖选；扫描版 PDF 没有文本层，无法选段 |
| 回答超出选段范围 | 升级到 1.0.1+：精确选段与前后窗口已分开，跨论文 / 过期选区会被丢弃；若仍出现，检查选区是否跨页 |
| 安装后 Zotero 没反应 | 完全退出 Zotero 再打开；工具 → 插件 里确认 PaperPet Bridge 已启用 |
| Zotero 更新后桥接消失 | Zotero 更新可能清掉侧载插件。退出 Zotero，在纸读设置里点“一键安装 / 更新”，再打开 Zotero；或在“工具 → 插件”里重装 `prebuilt/paperpet-bridge.xpi` |
| 401 / 402 | Key 无效或余额不足；设置里点“测试连接” |
| 404 / 模型不存在 | Base URL 是否多了/少了 `/v1`；点“拉取”看模型名 |
| 发送后没反应 | 看设置里 Base URL 是否可达；代理/防火墙；换 `deepseek-chat` |
| 双击 `PaperPet.exe` 崩溃 | 用 `启动纸读.vbs`（带 `--no-sandbox`），或创建桌面快捷方式 |

## 测试

- 12 个上下文处理单元测试：文本清洗、乱码修复、分页、章节识别、BM25、精确选段定位、定位失败回退、提示词组装、选区新鲜度 / 附件归属校验、摘要回退。
- 3 个导出单元测试：Markdown 轮次、JSON 结构、文件名清洗；确认不嵌入截图 base64。
- 13 个 HiAgent 单元测试：API 地址规范化、Query 拼装与截断、会话创建、SSE 增量合并（含旧版双层 `data:` 前缀）、阻塞模式、错误映射、连接测试、按论文的会话持久化。
- 端到端用本地 mock OpenAI SSE 服务验证：流式、KaTeX、上下文元信息、历史写入。
- 截图链路用 mock vision 请求验证：剪贴板读图、缩略图、`image_url` 消息、视觉模型选择。
- 与 Zotero 10.0.6 + 真实 PDF（Variational Mode Decomposition）实测：当前论文、页码、全文缓存、拖选/双击选段、高亮读取。
- 自定义边缘缩放实测：从 410×650 拖到约 514×654，窗口与字号同步变化。

```bash
pnpm test
```

## 许可证

MIT。请遵守所读论文及模型服务的版权和使用条款。

作者：[21aQ](https://github.com/21aQ) · 项目主页：[github.com/21aQ/PaperPet](https://github.com/21aQ/PaperPet)
