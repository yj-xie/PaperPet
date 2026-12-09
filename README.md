<p align="center">
  <img src="assets/icon-256.png" width="104" alt="PaperPet" />
</p>

<h1 align="center">PaperPet · 纸读</h1>

<p align="center">
  <b>A desktop pet that reads papers with you.</b><br />
  It knows which PDF you have open in Zotero — and can explain the text, formulas, assumptions and derivations.
</p>

<p align="center">
  <a href="https://github.com/yj-xie/PaperPet/releases/latest"><b>⬇ Download for Windows</b></a>
  &nbsp;·&nbsp;
  <a href="#features">Features</a>
  &nbsp;·&nbsp;
  <a href="#quick-start">Quick start</a>
  &nbsp;·&nbsp;
  <a href="#model-providers">Model providers</a>
  &nbsp;·&nbsp;
  <a href="#how-it-works">How it works</a>
  &nbsp;·&nbsp;
  <a href="README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <a href="https://github.com/yj-xie/PaperPet/releases/latest"><img src="https://img.shields.io/github/v/release/yj-xie/PaperPet?style=flat-square&color=2f5f8a&label=release" alt="Release" /></a>
  <img src="https://img.shields.io/badge/platform-Windows%2010%2F11-2f5f8a?style=flat-square" alt="Platform" />
  <img src="https://img.shields.io/badge/Zotero-7%20%7C%208%20%7C%2010-6f9d8b?style=flat-square" alt="Zotero" />
  <img src="https://img.shields.io/badge/Electron-37-22303a?style=flat-square" alt="Electron" />
  <img src="https://img.shields.io/badge/license-MIT-c59b4a?style=flat-square" alt="MIT" />
</p>

<p align="center">
  <img src="docs/hero-carbon-question.png" width="400" alt="PaperPet answering a question about a real paper" />
  <br />
  <sub><b>Real session</b> — “Predictability and causal identification of carbon prices using interpretable machine learning”.<br />The fisheye question rail is hovering question 5, expanding locally to preview it.</sub>
</p>

---

> PaperPet sits in a corner of your screen as a small paper spirit; click it and it opens a reading panel. It does not take over your PDF reader, and it does not require uploading the paper anywhere — Zotero stays as it is, and PaperPet reads alongside.

## What it is

PaperPet is a **floating Windows companion** for English research papers in statistics, probability, machine-learning theory and applied mathematics.

A lightweight Zotero bridge tells it:

- which paper you are reading — title, authors, year, venue, page count;
- the current page and its text;
- your exact selection and the ±2,500-character window around it;
- your highlights and annotations;
- the extracted, page-split full text.

PaperPet turns that into a bounded context window and sends it to **DeepSeek or any OpenAI-compatible API**, or to a **HiAgent agent published on Volcengine**. Answers cite pages and sections, distinguish definition / assumption / theorem / lemma, unfold derivations with justifications, and render math with KaTeX.

## Features

### Follows the paper

- 📄 **Current-paper sync.** Switch PDFs in Zotero and the pet follows. The paper card shows title, authors, year, venue, page count and highlight count.
- 🎯 **The selection is the question.** Double-click or drag-select text and a `p.X selection` chip appears. The exact selection is sent as `<selected_text exact="true">`; the surrounding ±2,500-character window travels separately as `<selection_context>`, so the model cannot mistake context for the selection. Selections from another PDF attachment, or stale ones after the reader has left their page, are dropped.
- 🧭 **Page and section awareness.** Text is split by page and Roman / numbered / lettered section headings are detected. Answers land on concrete anchors such as `§3.1, p.6` instead of paraphrasing the abstract.
- 🔎 **Whole-paper retrieval.** BM25 finds the five most relevant passages. Chinese questions are automatically expanded with English terminology (约束 → constraint, 残差 → residual).

### Understands the math

- 🖼️ **Screenshot to LaTeX.** Press `Win+Shift+S` around a formula, then `Ctrl+V` in PaperPet (or click the image button / **Explain screenshot**). A vision model first transcribes it to LaTeX, then explains it — the fallback for PDFs whose math glyphs have no usable Unicode mapping.
- 💡 **Intuition first.** For multi-sum, integral, expectation, norm and constrained-optimization formulas, PaperPet starts with an everyday analogy or a low-dimensional example before the formal derivation. You do not have to ask for an example every time.
- ∑ **Streaming LaTeX.** Markdown and KaTeX render while the answer streams, without breaking formulas mid-output. Reasoning can be expanded. Six one-click study actions — explain selection, unfold derivation, explain notation, intuition, quiz me, section summary — sit above the composer.

### Built for long sessions

- 🐟 **Fisheye question rail.** From the second question onward, a slim tick rail appears along the right edge of the chat. Hovering stretches a tick and previews “Question N” with a summary; clicking jumps back to that turn, and the tick for the turn in view stays highlighted. Layout is anchored to the hovered tick's static position, so moving the mouse within one tick never makes the rail drift.
- 🌗 **One-click day / night.** The sun / moon button in the title bar flips between the paper-light and dark-reading themes, and the choice is remembered. Settings still offers System / light / dark.
- 🪟 **Panel and type scale together.** Drag any edge or corner (360×520 to 760×1000). Font size scales with the window, and the size is remembered.
- 🗂️ **Per-paper memory and export.** Conversations are stored per paper. Export the current paper's Q&A as Markdown or JSON, or copy Markdown (`Ctrl+Shift+E`); exported files carry paper metadata and turn numbers for notes or further analysis.

### Control and privacy

- 🔐 **Keys encrypted locally.** The OpenAI key and the HiAgent Apikey are stored separately and encrypted with Windows DPAPI; environment variables are also supported.
- 🔌 **Two model providers.** OpenAI-compatible and HiAgent configurations are independent, so you can switch back at any time without losing either.
- 🧾 **Offline bridge.** The Zotero plugin only writes local JSON and text; it makes no network requests. Paper content leaves the machine only when you press Send.
- 🐾 **Desktop-pet behavior.** Transparent, frameless, always on top, draggable; tray icon, global `Ctrl+Alt+P` show/hide, and collapse into a small pet.

## At a glance

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshot-workspace.png" width="350" alt="Expanded reading panel" /><br />
      <sub><b>Reading panel</b>: paper card, current page, selection, formula and study actions in one view</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshot-settings.png" width="290" alt="Settings and model providers" /><br />
      <sub><b>Model connection</b>: OpenAI-compatible and HiAgent settings saved independently</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshot-question-rail.png" width="290" alt="Fisheye question rail" /><br />
      <sub><b>Question rail</b>: hover to stretch and preview, click to jump back</sub>
    </td>
    <td width="50%" align="center" valign="middle">
      <img src="docs/screenshot-collapsed-pet.png" width="196" alt="Collapsed desktop pet" /><br />
      <sub><b>Collapsed pet</b>: keeps its bubble, page number and Zotero connection</sub>
    </td>
  </tr>
</table>

The UI is in Chinese; all screenshots above come from a real session with a real paper and model.

## Quick start

### One-click install (recommended)

1. **Download.** Open [Releases](https://github.com/yj-xie/PaperPet/releases/latest) and download `PaperPet-1.0.2-Setup.exe` (~98 MB).
2. **Run the installer.** It installs to `%LOCALAPPDATA%\Programs\PaperPet` by default (changeable), creates desktop and Start-menu shortcuts, and installs the PaperPet Bridge into Zotero. Zotero is handled automatically — even if it is running, the installer/PaperPet closes and relaunches it to finish the install.
3. **Configure a model.** Open PaperPet → **Settings → Model connection** → fill in Base URL, API key and model → click **Test connection**.
4. **Start reading.** Open a PDF, select a sentence, and ask in PaperPet.

> The installer is not code-signed, so Windows may warn about an unknown publisher. Choose **More info → Run anyway**. Some security tools flag PyInstaller-packaged installers; add an exception if needed.

> Zotero is handled automatically: if it is running, the installer/PaperPet will close and relaunch it to complete the plugin install — no manual "install from file" needed.

### Bridge plugin notes

- **Auto install / update:** PaperPet **Settings → Zotero bridge → Install / update**; if Zotero is running it is closed and relaunched automatically to complete the install.
- **Manual install (fallback):** PaperPet **Settings → Zotero bridge → Open plugin file**, then in Zotero choose **Tools → Plugins → gear → Install Plugin From File…** and select `paperpet-bridge.xpi`.
- **Direct download:** [`prebuilt/paperpet-bridge.xpi`](prebuilt/paperpet-bridge.xpi), also attached to the latest release.

The bridge supports Zotero 7, 8 and 10, writes only local files, and never touches the network.

### Run from source

```bash
pnpm install
node node_modules/electron/install.js   # if pnpm skipped Electron's postinstall
pnpm start      # development launch, includes --no-sandbox
pnpm demo       # demo data; no API key or Zotero needed
```

Build a portable Windows directory:

```bash
node scripts/sync-vendor.mjs   # marked / DOMPurify / KaTeX
pnpm build:plugin              # build the Zotero .xpi
node scripts/package.mjs       # dist/release/PaperPet-win32-x64/
```

> On Windows Server or remote desktop sessions, launch with **`启动纸读.vbs`** or a shortcut that includes `--no-sandbox` — not `PaperPet.exe` directly — because Chromium's GPU sandbox may be unavailable there. Renderer isolation remains enabled (`contextIsolation: true`, `nodeIntegration: false`).

## Everyday actions

| I want to… | Do this |
|---|---|
| Understand a sentence | Select it, click **Explain selection** |
| See why a step holds | Select the step, click **Unfold derivation** |
| Look up a symbol | Select the formula, click **Explain notation**; or ask “what is λ?” |
| Read a formula the text layer lost | `Win+Shift+S` around it → `Ctrl+V` in PaperPet → send |
| Get intuition | Click **Intuition**; complex formulas get an example proactively |
| Test myself | Click **Quiz me**; questions first, answers below |
| Understand a whole section | Click **Section summary**, or ask for the proof route |
| Jump back to an earlier question | Hover the ticks on the right edge, then click one |
| Switch day / night | Click the sun / moon button in the title bar |
| Export the chat | Title-bar export → Markdown / JSON / Copy Markdown (`Ctrl+Shift+E`) |
| Read a different paper | Open another PDF in Zotero; the conversation switches automatically |
| Make the text larger | Drag any window edge or corner; type scales with the window |
| Keep only the pet | Click the collapse button; click the pet's bubble to expand |
| Hide the pet | Click `×`, use the tray icon, or press `Ctrl+Alt+P` |

## Model providers

**Settings → Model connection** starts with a **Provider** switch. The two configurations are stored independently.

| | OpenAI-compatible (default) | HiAgent agent |
|---|---|---|
| Best for | DeepSeek, OpenAI, a campus gateway, Ollama / vLLM | An agent already published on Volcengine HiAgent |
| Required fields | Base URL, API key, model | API URL, Apikey, UserID |
| Prompt | PaperPet's local system prompt + paper dossier | Platform prompt; the dossier travels in the query, no local system prompt |
| Conversation | Full history sent with each request | One platform conversation reused per paper |
| Screenshot input | Supported with a vision model | Supported via platform OCR/vision skill (needs the up upload service) |
| Model listing | Supported | Not supported |

**OpenAI-compatible**

- Base URL defaults to `https://api.deepseek.com`; any endpoint exposing a compatible `/v1` works.
- The key is encrypted with Windows DPAPI, or read from `DEEPSEEK_API_KEY`.
- The default model is `deepseek-chat`; **Fetch models** reads the endpoint's list.
- Screenshot OCR needs an image-capable model in the separate **Screenshot / vision model** field; leave it blank to reuse the main model.
- On 404 / model not found, check whether the Base URL has an extra or missing `/v1`.

**HiAgent agent**

- **API URL** is the `apiurl` shown on the agent preview page. PaperPet appends `/api/proxy/api/v1` when it is missing.
- **Apikey** comes from the agent's **API access** switch. It is encrypted separately from the OpenAI key, or read from `HIAGENT_API_KEY`.
- **UserID** is 1–20 characters and identifies the caller.
- **Response mode** is streaming (default) or blocking; **Stop** cancels the platform task.
- The agent's prompt, model and knowledge base live on HiAgent. Use the input-protocol prompt in [`hiagentdoc/hiagent纸读paperpet提示词.md`](hiagentdoc/hiagent纸读paperpet提示词.md): it tells the agent that the paper context already arrives in the query, so it must not wait for a PDF attachment or call a file-conversion tool.

## How context is assembled

<p align="center">
  <img src="docs/fig-pipeline.png" width="860" alt="Context assembly pipeline" />
</p>

From PDF text to a request, PaperPet does four things:

1. **Clean and split.** Repair ligatures, soft hyphens, word-break hyphens and mojibake; split the text by page.
2. **Detect sections.** Recognize Roman / numbered / lettered headings and locate theorems, definitions and assumptions.
3. **Chunk and retrieve.** Split into sentence-level chunks and build a BM25 index; Chinese questions are first expanded with English terminology, then the top five passages are de-duplicated by page.
4. **Locate the selection.** Find the exact selection in the full text, attach its ±2,500-character window, and prefer the current page.

The result is split into two parts:

- `system: PAPER DOSSIER` — title, authors, year, venue, DOI, tags, page count, abstract, section map and (in full-text mode) the whole paper. Stable within a paper, which helps API prefix caching.
- `user: question scene` — `selected_text`, `current_page`, `retrieved_passages`, `reader_annotations` and the question. Changes every turn.

**Three context modes**

| Mode | Sent content | Best for |
|---|---|---|
| **Smart** (default) | Metadata + abstract + section map + current page + selection + 5 retrieved passages | Everyday close reading, roughly 15–25k characters |
| **Full text** | The whole page-split paper in the dossier | Long papers that need a global view |
| **Selection only** | Selection + current page | Minimum data, maximum privacy |

Context budget options are 24k / 60k / 120k / 240k characters (about 8k / 20k / 40k / 80k tokens). A selection is dropped when it belongs to another attachment, or when it is older than 30 minutes and the reader has left its page.

## How it works

<p align="center">
  <img src="docs/fig-architecture.png" width="880" alt="PaperPet architecture" />
</p>

```text
Zotero 7/8/10 + PaperPet Bridge (bootstrap plugin)
        │  context.json + papers/<key>.txt (local files)
        ▼
Electron main process
  ├─ ZoteroBridge  watches current paper, page and selection
  ├─ paper-context cleaning, headings, BM25, prompt assembly
  ├─ llm           OpenAI-compatible SSE streaming (+ image_url)
  ├─ hiagent       HiAgent chat_query_v2 streaming / blocking, stop
  └─ history       one conversation per paper
        │
        ▼
Transparent always-on-top BrowserWindow
  └─ HTML / CSS / JS + marked + DOMPurify + KaTeX
```

Key design choices:

- **No vector database.** A single paper is usually 5–50k words; BM25 plus section headings is enough, with zero extra dependencies and millisecond lookup.
- **Stable system prefix.** The paper dossier stays in the system prompt while question-specific selections and retrieval go in the user message, improving prefix-cache hits across repeated questions.
- **File bridge instead of an HTTP server.** No port conflicts, no CORS, no dependency on Zotero's local API switch. The desktop side only reads.
- **Custom resize handles.** Edges and corners are drawn and tracked by the app, with browser zoom for proportional type.
- **Motion anchored to a static tick.** The question rail lays out around the hovered tick's static position, so moving the mouse inside one tick does not re-layout or drift.

### Project layout

```text
paperpet/
├─ electron/
│  ├─ main.js              # window, tray, IPC, screenshots, plugin install
│  ├─ preload.js           # allow-listed IPC bridge
│  ├─ config.js            # config + DPAPI key storage
│  ├─ zotero-bridge.js     # reads context.json, follows paper switches
│  ├─ paper-context.js     # cleaning, pages, headings, BM25, prompting
│  ├─ llm.js               # OpenAI-compatible SSE streaming
│  ├─ hiagent.js           # HiAgent API (conversations, SSE, stop)
│  ├─ hiagent-sessions.js  # per-paper HiAgent conversation ids
│  ├─ exporter.js          # Markdown / JSON export
│  └─ history.js           # per-paper conversation store
├─ src/                    # pet UI (HTML / CSS / JS + KaTeX)
├─ zotero-plugin/          # manifest.json + bootstrap.js
├─ installer/              # Windows one-click installer
├─ scripts/                # build, icons, package, mock LLM
├─ test/                   # node:test unit tests
└─ docs/                   # screenshots and architecture diagrams
```

## Privacy and local data

- The Zotero plugin writes only to `%APPDATA%\PaperPet\bridge\` and makes no network requests.
- Paper text and screenshots enter a request only when **you press Send**.
- API keys are encrypted with Electron `safeStorage` (Windows DPAPI); the HiAgent Apikey is encrypted separately.
- Conversations are stored per paper under `%APPDATA%\PaperPet\desktop\conversations\` and are never uploaded.
- **Selection only** mode sends just the selected text and current page, not the whole paper.
- Screenshots go only to your configured vision model; local history keeps a small preview.

```text
%APPDATA%\PaperPet\
├─ bridge\                  # written by the Zotero bridge plugin
│  ├─ context.json          # current paper + page + selection + highlights
│  ├─ plugin.log            # plugin log for troubleshooting
│  ├─ papers\<key>.txt      # page-split PDF text
│  └─ papers\<key>.json     # full-text cache metadata
└─ desktop\                 # PaperPet desktop app
   ├─ config.json           # settings with encrypted keys
   ├─ hiagent-sessions.json # per-paper HiAgent conversation ids
   └─ conversations\        # per-paper conversations
```

## Development and tests

```bash
pnpm test        # 37 node:test unit tests
```

- Context processing: cleaning, mojibake repair, page splitting, heading detection, BM25, exact selection lookup, failed-location fallback, prompt assembly, selection freshness and attachment ownership.
- Export: Markdown turns, JSON structure, filename sanitization, and a check that screenshot base64 is not embedded.
- HiAgent: API URL normalization, query assembly and truncation, conversation creation, SSE chunk merging, blocking mode, error mapping, connection test, and per-paper session persistence.

End-to-end checks use a local mock OpenAI SSE server for streaming, KaTeX, context metadata and history writes. The screenshot path is checked with mock vision requests: clipboard image loading, previews, `image_url` messages and vision-model selection. A real environment was verified with Zotero 10.0.6 and a real PDF: current paper, page number, full-text cache, drag / double-click selection, and highlight reading.

## What's new

| Version | Highlights |
|---|---|
| **v1.0.2** | Fixed the bridge being rejected as “incompatible” on Zotero 10.x; bridge and app are both 1.0.2 |
| **v1.0.1** | Current-page priority and section awareness; fixed current-page truncation in long contexts; Chinese terminology expansion; installer handles a running PaperPet |
| **v1.0.0** | Fisheye question rail, one-click day/night, dual HiAgent provider, conversation export, Windows one-click installer |

## Limitations

1. **PDF math glyphs can be missing.** Many math PDFs use Type3 fonts or lack a ToUnicode map, so Zotero's text layer drops `ω_k`, subscripts and the like. Use screenshot OCR as the fallback; it requires an image-capable endpoint.
2. **One-click bridge install requires Zotero to be closed.** Zotero rewrites `extensions.json` while running; use **Open plugin file** and the official plugin manager instead.
3. **No automatic writing to Zotero notes.** Answers can be copied with one click; note writing is out of scope for this version.
4. **Packaged and tested on Windows only.** The core is cross-platform, but the tray, login item and installer target Windows.
5. **Answer quality depends on the model and budget.** Use a stronger text model for hard derivations, and a vision model for screenshots. Longer contexts cost more.
6. **HiAgent mode has limits.** Model listing is unavailable; screenshots are uploaded through the platform's up service and handled by its OCR/vision skill, so that skill and the up service must be enabled/available. The prompt, model and knowledge base are configured on the platform.

## Troubleshooting

| Symptom | Check |
|---|---|
| “Waiting for Zotero…” | Is Zotero running? Is PaperPet Bridge enabled? Look for `started` in `%APPDATA%\PaperPet\bridge\plugin.log` |
| Empty paper card | Double-click a PDF in Zotero so its reader tab is active; wait 2 seconds |
| No selection chip | Select text in the PDF text layer; scanned PDFs without OCR have none |
| Answer drifts outside the selection | Use v1.0.1+: exact selection and context window are separated, and stale or cross-paper selections are dropped. If it persists, check whether the selection spans pages |
| Plugin will not install / disappears after an update | Quit and reopen Zotero; confirm PaperPet Bridge is enabled under Tools → Plugins. Zotero updates can remove sideloaded plugins — run **Install / update** again or reinstall the `.xpi` |
| 401 / 402 | Invalid key or insufficient balance; use **Test connection** |
| 404 / model not found | Check `/v1` in the Base URL; use **Fetch models** |
| Image request fails | Set an image-capable **Screenshot / vision model** |
| `PaperPet.exe` crashes on launch | Use `启动纸读.vbs` or the desktop shortcut, which include `--no-sandbox` |
| Source changes do not show up | The installed app is what runs day to day. Sync changes to `resources\app\src` or repackage, and end every `PaperPet.exe` process first |

## License

MIT. Respect the copyright and terms of the papers and model services you use.

---

<p align="center">
  <sub>Made by <a href="https://github.com/21aQ">21aQ</a> · Maintained at <a href="https://github.com/yj-xie/PaperPet">github.com/yj-xie/PaperPet</a> · MIT License</sub>
</p>