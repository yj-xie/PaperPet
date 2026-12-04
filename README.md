# 纸读 PaperPet

**English** | [简体中文](README.zh-CN.md)

> A desktop pet that reads papers with you. It knows which PDF you have open in Zotero, and answers questions about the text, formulas, assumptions, and derivations.

![Platform](https://img.shields.io/badge/platform-Windows-2f5f8a)
![Zotero](https://img.shields.io/badge/Zotero-7%20%7C%208%20%7C%2010-6f9d8b)
![Electron](https://img.shields.io/badge/Electron-37-22303a)
![License](https://img.shields.io/badge/license-MIT-c59b4a)

PaperPet is a **floating Windows desktop companion** for reading English research papers in statistics, probability, machine learning theory, and applied mathematics. It sits in the corner of your screen as a small paper spirit. Click it to open a study panel.

A lightweight Zotero plugin tells PaperPet:

- which paper you are reading,
- the current page and text selection,
- your highlights and annotations,
- the extracted full text.

PaperPet turns that into a compact context window and sends it to DeepSeek or any OpenAI-compatible API, or to a **HiAgent agent** you publish on Huawei Cloud. Answers cite pages/sections, separate **definition / assumption / theorem / lemma**, derive steps with justifications, and render math with KaTeX.

![PaperPet panel](docs/screenshot.png)

![Formula explanation](docs/screenshot-formula.png)

## Features

- **Knows your current paper.** Switch PDFs in Zotero and the pet follows. Title, authors, year, venue, page count, and highlights are shown on the paper card.
- **Selection-aware questions.** Double-click or drag-select text in the PDF; a `p.X selection` chip appears. The exact selection is sent as `<selected_text exact="true">`; the surrounding ±2500-character window is sent separately as `<selection_context>` so the model cannot mistake context for the selection. A selection from another PDF attachment, or a stale selection after the reader has left its page, is dropped.
- **Retrieval over the whole paper.** The extracted text is split by page, section headings are detected (Roman/numbered/lettered), and a BM25 index finds the most relevant passages. Chinese questions are expanded with English terminology (e.g. 约束 → constraint, 残差 → residual).
- **Screenshot OCR for formulas.** Press `Win+Shift+S`, then `Ctrl+V` in PaperPet (or click the image button / **Explain screenshot** chip). The image is previewed and sent to a vision model, which first transcribes the formula to LaTeX and then explains it. This is the fallback for PDFs whose math glyphs have no usable Unicode mapping.
- **Intuition first for complex math.** For multi-sum/integral/expectation/norm/constrained-optimization formulas, the assistant starts with a short everyday analogy or low-dimensional example before the formal derivation. You do not have to ask "give me an example" every time.
- **Resizable panel with proportional type.** Drag any edge or corner (360×520 to 760×1000). Font size scales with the window from about 0.9× to 1.35×, and the size is remembered.
- **Streaming LaTeX answers.** Markdown + KaTeX render while the answer streams. Reasoning tokens can be shown in a collapsible block.
- **Pluggable model backend.** Switch between an OpenAI-compatible API and a **HiAgent agent** in settings. HiAgent keeps one platform-side conversation per paper, streams answers (with reasoning), supports stop, and stores its Apikey separately from the OpenAI key.
- **Per-paper history.** Conversations are stored by paper and restored when you switch back.
- **Export conversations.** The title-bar export button saves the current paper's Q&A as Markdown or JSON, or copies Markdown to the clipboard. Exported Markdown includes paper metadata and turn numbers for later review, note-taking, or further analysis. Image data is not embedded; turns with screenshots are marked.
- **Question rail.** As soon as a paper has more than one question, a slim tick rail appears along the right edge of the chat: one tick per question. Hover a tick to read the question, click it to jump back to that turn, and the tick for the question you are currently looking at stays highlighted.
- **One-click day / night.** The sun / moon button in the title bar flips between the paper-light theme and the dark reading theme, and the choice is remembered. Settings still offers System / light / dark.
- **Desktop-pet behavior.** Transparent, frameless, always-on-top, draggable, tray icon, global `Ctrl+Alt+P` show/hide, collapse into a small pet.
- **Privacy controls.** The API key is encrypted with Windows DPAPI; the Zotero plugin only writes local JSON and never makes network requests. Choose **Smart / Full text / Selection only** context modes.

![Screenshot explanation](docs/screenshot-image.png)

## Quick start

### Option A — use a portable build

A portable Windows build can be produced locally (the Electron runtime is large and is not committed to this repository):

```bash
pnpm install
node node_modules/electron/install.js   # if pnpm skipped Electron's postinstall
node scripts/sync-vendor.mjs
node scripts/build-plugin.mjs
node scripts/package.mjs
```

The app is generated in `dist/release/PaperPet-win32-x64/`.

1. Double-click **`启动纸读.vbs`** — not `PaperPet.exe` directly on Windows Server/remote sessions. The VBS launcher starts the app with `--no-sandbox`, which is required when Chromium's GPU sandbox is unavailable. Renderer isolation is still enforced (`contextIsolation: true`, `nodeIntegration: false`).
2. Open **Settings → Model connection**:
   - Base URL: `https://api.deepseek.com` by default; any OpenAI-compatible endpoint works.
   - API key: stored locally with Windows DPAPI.
   - Model: `deepseek-chat` by default.
   - **Screenshot / vision model**: required for screenshot OCR if your main model does not accept images (for example, `gpt-4o` or a vision model provided by your endpoint).
   - Click **Test connection**.
   - To use a HiAgent agent instead, switch **Provider** to **HiAgent agent** and fill in its API URL, Apikey, and UserID; see [Model backends](#model-backends-openai--hiagent).
3. Install the Zotero bridge:
   - With Zotero running: **Settings → Zotero bridge → Open plugin file**, then in Zotero choose **Tools → Plugins → gear → Install Plugin From File…** and select `paperpet-bridge.xpi`.
   - With Zotero fully closed: click **Install / update** in PaperPet, then reopen Zotero.
   - The prebuilt plugin is also available at [`prebuilt/paperpet-bridge.xpi`](prebuilt/paperpet-bridge.xpi).
4. Open a PDF in Zotero, select a sentence or double-click a word, and ask.

### Option B — run from source

```bash
pnpm install
node node_modules/electron/install.js
pnpm start          # includes --no-sandbox
pnpm demo           # demo data, no API key or Zotero needed
```

## Usage

| I want to… | Do this |
|---|---|
| Understand a sentence | Select it, click **Explain selection** |
| See why a step holds | Select the step, click **Unfold derivation** |
| Look up a symbol | Select the formula/paragraph, click **Explain notation**, or ask “what is λ?” |
| Understand a lost formula | `Win+Shift+S` around the formula → `Ctrl+V` in PaperPet → send |
| Get intuition | Click **Intuition**, or just ask; complex formulas get an example proactively |
| Test myself | Click **Quiz me**; questions come first, answers below |
| Export the chat | Click the export icon in the title bar → **Markdown** / **JSON** / **Copy Markdown** (`Ctrl+Shift+E`) |
| Jump back to an earlier question | Hover the ticks on the right edge of the chat, then click the one you want |
| Switch day / night | Click the sun / moon button in the title bar |
| Read a different paper | Open another PDF in Zotero; the conversation switches automatically |
| Make the text larger | Drag any window edge/corner; type scales with the window |
| Hide the pet | Click `×`, use the tray icon, or press `Ctrl+Alt+P` |

### Exporting a conversation

Click the download icon in the title bar (or press `Ctrl+Shift+E`):

- **Markdown file** — front matter with paper title/authors/year/DOI, then numbered `User` / `PaperPet` turns. Useful for notes, review, or further analysis.
- **JSON file** — `paperpet.conversation/v1` schema with message roles, timestamps, context metadata, and reasoning when available.
- **Copy Markdown** — puts the same Markdown on the clipboard.

Screenshot image data is not exported, to keep the file compact; a turn that had a screenshot is marked. Export covers the conversation of the currently open paper.

![Export menu](docs/screenshot-export.png)

## Configuration

| Setting | Meaning |
|---|---|
| Context mode | **Smart** (metadata + abstract + section map + current page + selection + BM25 passages), **Full text**, or **Selection only** |
| Context budget | 24k / 60k / 120k / 240k characters |
| Selection freshness | A selection is dropped when it belongs to a different PDF attachment, or when it is older than 30 minutes and the reader has left its page |
| Show reasoning | Expand `reasoning_content` from reasoning models |
| Vision model | Separate model for screenshots; blank = use the main model |
| Always on top | Keep the pet above Zotero/PDF |
| Start at login | Only effective in a packaged build |
| Theme | System / light paper / dark reading (the title-bar sun / moon button toggles light ↔ dark) |
| Provider | **OpenAI-compatible** or **HiAgent agent** (Settings → Model connection) |
| HiAgent API URL / Apikey / UserID | Used only in HiAgent mode; see Model backends below |
| HiAgent response mode | Streaming (default) or blocking |

## Model backends (OpenAI / HiAgent)

Settings → **Model connection** has a **Provider** switch. The two backends are configured independently, so you can switch back at any time.

- **OpenAI-compatible** (default). Fill in a Base URL, API Key, and model; any `/v1` endpoint works (DeepSeek, a gateway, or Ollama). The key is encrypted with Windows DPAPI, or read from `DEEPSEEK_API_KEY`.
- **HiAgent agent** — for an agent published on Huawei Cloud HiAgent:
  - **API URL** — the `apiurl` shown on the agent preview page. PaperPet appends `/api/proxy/api/v1` automatically if it is missing.
  - **Apikey** — from the agent's **API access** switch. It is encrypted separately from the OpenAI key, or read from `HIAGENT_API_KEY`.
  - **UserID** — 1–20 characters; the caller identity used in API requests.
  - **Response mode** — streaming (default) or blocking.

The agent's prompt, model, and knowledge base live on the HiAgent platform; PaperPet only assembles the paper context into the query. One platform conversation is kept per paper and reused, and is cleared when you clear the chat. Stop cancels the platform task. HiAgent mode does not support screenshot input or model listing.

In HiAgent mode the client sends the selection contract (`selected_text` / `selection_context` / `current_page`) inside the query. Use the input-protocol prompt in [`hiagentdoc/hiagent纸读paperpet提示词.md`](hiagentdoc/hiagent纸读paperpet提示词.md): it tells the agent that the paper context is already present, so it must not wait for a PDF attachment or call a file-conversion tool.

## Privacy

- The Zotero plugin writes only to `%APPDATA%\PaperPet\bridge\` and makes no network requests.
- Paper content and screenshots are sent only when **you press Send**.
- API keys are encrypted with Electron `safeStorage` (Windows DPAPI), or read from `DEEPSEEK_API_KEY`. A HiAgent Apikey is stored separately and can come from `HIAGENT_API_KEY`.
- Conversations are stored locally under `%APPDATA%\PaperPet\desktop\conversations\`.
- In HiAgent mode the assembled paper context is sent to the HiAgent agent endpoint you configure.
- **Selection only** mode sends the selected text and current page, not the whole paper.
- Screenshots are sent to your configured vision model; only a small preview is stored in local conversation history.

## Data directories

```text
%APPDATA%\PaperPet\
├─ bridge\                 # written by the Zotero bridge plugin
│  ├─ context.json         # current paper, page, selection, and highlights
│  ├─ plugin.log           # plugin log for troubleshooting
│  └─ papers\<key>.txt     # extracted PDF text
└─ desktop\                # PaperPet desktop app
   ├─ config.json          # settings with encrypted API keys
   ├─ hiagent-sessions.json # per-paper HiAgent conversation ids
   └─ conversations\       # per-paper conversations
```

## How it works

```text
Zotero 7/8/10 + PaperPet Bridge (bootstrap plugin)
        │  context.json + papers/<key>.txt (local files)
        ▼
Electron main process
  ├─ ZoteroBridge: watches current paper / page / selection
  ├─ paper-context: page split, headings, BM25, prompt assembly
  ├─ llm: OpenAI-compatible SSE streaming (+ image_url messages)
  ├─ hiagent: HiAgent chat_query_v2 SSE / blocking, stop, reasoning
  └─ history: one JSON conversation per paper
        │
        ▼
Transparent always-on-top BrowserWindow
  └─ HTML/CSS/JS pet UI + marked + DOMPurify + KaTeX
```

Key design choices:

- **No vector database.** A single paper is 5–50k words; BM25 plus section headings is enough and has zero extra dependencies.
- **Stable system prefix.** The paper dossier (title/abstract/section map/full text) stays in the system prompt; question-specific selections and retrieval go in the user message, which improves API prefix-cache hits.
- **File bridge instead of an HTTP server.** No port conflicts, no CORS, no dependency on Zotero's local API switch.
- **Custom resize handles** instead of native transparent-window resizing, with browser zoom for proportional type.

## Project layout

```text
paperpet/
├─ electron/
│  ├─ main.js              # window, tray, IPC, screenshots, plugin install
│  ├─ preload.js           # safe IPC bridge
│  ├─ config.js            # config + DPAPI key storage
│  ├─ zotero-bridge.js     # reads context.json, follows paper switches
│  ├─ paper-context.js     # cleaning, headings, BM25, prompt assembly
│  ├─ llm.js               # OpenAI-compatible SSE streaming
│  ├─ hiagent.js           # HiAgent agent API (conversations, SSE, stop)
│  ├─ hiagent-sessions.js  # per-paper HiAgent conversation ids
│  └─ history.js           # per-paper conversation store
├─ src/                    # pet UI (HTML/CSS/JS + KaTeX)
├─ zotero-plugin/          # manifest.json + bootstrap.js
├─ scripts/                # build, icons, package, mock LLM
├─ test/                   # node:test unit tests
└─ docs/                   # screenshots
```

## Development

```bash
node scripts/sync-vendor.mjs   # marked / DOMPurify / KaTeX
pnpm test                      # 24 unit tests
pnpm build:plugin              # dist/paperpet-bridge.xpi
node scripts/package.mjs       # Windows portable build
```

The mock server used for end-to-end tests:

```bash
node scripts/mock-llm.js       # http://127.0.0.1:23333/v1
```

## Limitations

1. **PDF math glyphs can be missing.** Many math PDFs use Type3 fonts or fonts without a ToUnicode map, so Zotero's text layer drops `ω_k`, subscripts, etc. Use screenshot OCR (requires a vision model) as the fallback.
2. **One-click bridge install requires Zotero to be closed.** When Zotero is running, use **Open plugin file** and the official plugin manager.
3. **No automatic writing to Zotero notes yet.** Answers can be copied with one click.
4. **Packaged/tested on Windows only.** The core is cross-platform; tray, login item, and installer scripts target Windows.
5. **Answer quality depends on the model.** Use a stronger text model for hard derivations, and a vision-capable model for screenshots. Longer contexts increase API costs.
6. **HiAgent mode has limits.** Screenshot input and model listing are unavailable; the agent's prompt, model, and knowledge base are configured on the HiAgent platform, not inside PaperPet.

## Troubleshooting

| Symptom | Check |
|---|---|
| “Waiting for Zotero…” | Is Zotero running? Is PaperPet Bridge enabled? Check `%APPDATA%\PaperPet\bridge\plugin.log` for `started` |
| Empty paper card | Open the PDF and make its reader tab active; wait 2 seconds |
| No selection chip | Select text in the PDF text layer; scanned PDFs without OCR have no selectable text |
| Answer drifts outside the selected passage | Use v1.0.1+: the exact selection is separated from its context window, and stale / cross-paper selections are dropped. If it still happens, check whether the selection spans pages |
| Plugin not loading | Fully quit and reopen Zotero; confirm PaperPet Bridge is enabled under Tools → Plugins |
| Bridge disappeared after a Zotero update | Zotero updates can remove sideloaded plugins. Quit Zotero, open PaperPet **Settings → Install/update bridge**, then reopen Zotero; or reinstall `prebuilt/paperpet-bridge.xpi` from Tools → Plugins |
| 401 / 402 | Invalid key or insufficient balance; use **Test connection** |
| 404 / model not found | Check `/v1` in the Base URL; use **Fetch models** |
| Image request fails | Set a vision-capable **Screenshot / vision model** |
| `PaperPet.exe` crashes on launch | Use `启动纸读.vbs` or the desktop shortcut, which include `--no-sandbox` |

## Testing

- 12 context-processing unit tests: text cleaning, mojibake repair, page splitting, heading detection, BM25, exact selection lookup, failed-location fallback, prompt assembly, selection freshness / attachment ownership, and abstract fallback.
- 3 export unit tests: Markdown turns, JSON structure, and filename sanitization, including a check that screenshot base64 data is not embedded.
- 13 HiAgent unit tests: API URL normalization, query assembly/truncation, conversation creation, SSE chunk merging (including a legacy double `data:` prefix), blocking mode, error mapping, connection test, and per-paper session storage.
- End-to-end checks use a local mock OpenAI SSE server for streaming, KaTeX, context metadata, and history writes.
- The screenshot path is checked with mock vision requests: clipboard image loading, previews, `image_url` messages, and vision-model selection.
- Tested with Zotero 10.0.6 and a real PDF (Variational Mode Decomposition): current paper, page number, extracted text, drag/double-click selection, and highlight reading.
- Custom edge resizing was checked by dragging from 410×650 to about 514×654, with the window and font size changing together.

```bash
pnpm test
```

## License

MIT. Follow the copyright and terms of the papers and model services you use.

---

Made by [21aQ](https://github.com/21aQ) · Repository: [github.com/21aQ/PaperPet](https://github.com/21aQ/PaperPet)
