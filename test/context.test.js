const test = require("node:test");
const assert = require("node:assert/strict");
const {
  cleanPageText,
  repairLegacyMojibake,
  splitPages,
  approximatePageSplit,
  detectHeadings,
  chunkPages,
  BM25Index,
  escapeRegExp,
  extractSectionRefs,
  findSectionText,
  findSelectionContext,
  usableSelection,
  pageContext,
  buildUserContent,
  buildMessages,
  cleanAbstract,
  SYSTEM_PROMPT,
} = require("../electron/paper-context");

test("cleanPageText removes PDF hyphenation and ligatures", () => {
  const cleaned = cleanPageText("The ef\ufb01cient estima-\ntor is consistent.\n\nNext paragraph.");
  assert.match(cleaned, /efficient estimator is consistent/);
  assert.match(cleaned, /Next paragraph/);
});

test("repairLegacyMojibake fixes common Zotero metadata corruption", () => {
  const result = repairLegacyMojibake("Wiener 铿乴ter and ef铿乧iently, Index Terms鈥擜M-FM");
  assert.match(result, /Wiener filter/);
  assert.match(result, /efficiently/);
  assert.match(result, /—AM-FM/);
});

test("splitPages uses form feeds and preserves page numbers", () => {
  const pages = splitPages("one\ftwo\fthree");
  assert.equal(pages.length, 3);
  assert.equal(pages[1].page, 2);
  assert.equal(pages[1].text, "two");
});

test("detectHeadings handles Roman, lettered and numbered sections", () => {
  const pages = [
    {
      page: 1,
      raw: "I. INTRODUCTION\nSome text\nA. What is a Mode?\nMore text\n2.1 Problem Setup",
      text: "",
    },
    {
      page: 2,
      raw: "III. VARIATIONAL MODE DECOMPOSITION\nB. Exact Reconstruction Versus Denoising",
      text: "",
    },
  ];
  const headings = detectHeadings(pages);
  assert.ok(headings.some((h) => h.label === "I. INTRODUCTION" && h.level === 1));
  assert.ok(headings.some((h) => h.label === "A. What is a Mode?" && h.level === 2));
  assert.ok(headings.some((h) => h.label === "2.1 Problem Setup" && h.level === 2));
  assert.ok(headings.some((h) => h.label === "III. VARIATIONAL MODE DECOMPOSITION" && h.level === 1));
});

test("BM25 finds the passage containing the queried concept", () => {
  const pages = [
    {
      page: 1,
      raw: "",
      text: "The variational model uses a quadratic penalty and a Lagrange multiplier.",
    },
    {
      page: 2,
      raw: "",
      text: "The center frequency update is a power-weighted mean of the spectrum.",
    },
    {
      page: 3,
      raw: "",
      text: "Experiments compare the method with empirical mode decomposition.",
    },
  ];
  const index = new BM25Index(chunkPages(pages, 400, 40));
  const hits = index.search("Lagrange multiplier penalty", 1);
  assert.ok(hits.length >= 1);
  assert.match(hits[0].text, /Lagrange multiplier/);
});

test("findSelectionContext locates a selected sentence and adds a window", () => {
  const pages = splitPages(
    "A short introduction to the problem. The selected sentence is here. More discussion follows.",
  );
  const result = findSelectionContext(pages, { text: "The selected sentence is here.", pageLabel: "1" });
  assert.equal(result.page, 1);
  assert.equal(result.exact, true);
  assert.equal(result.located, true);
  assert.equal(result.exactText, "The selected sentence is here.");
  assert.match(result.windowText, /short introduction/);
  assert.match(result.text, /selected sentence/);
});

test("findSelectionContext does not fall back to the top of the page", () => {
  const pages = splitPages(
    "A short introduction to the problem. The selected sentence is here. More discussion follows.",
  );
  const result = findSelectionContext(pages, {
    text: "This sentence is not in the extracted text.",
    pageLabel: "1",
  });
  assert.equal(result.exact, false);
  assert.equal(result.located, false);
  assert.equal(result.exactText, "This sentence is not in the extracted text.");
  assert.doesNotMatch(result.text, /short introduction/);
});

test("buildMessages puts stable dossier in system and selection in user message", () => {
  const paper = {
    title: "A Test Paper",
    creators: [{ first: "Ada", last: "Lovelace" }],
    year: "2024",
    abstract: "We study a statistical estimator.",
    venue: "Journal of Tests",
  };
  const pages = splitPages(
    "1 Introduction\nWe study a statistical estimator under sub-Gaussian noise.\f2 Method\nThe estimator minimizes a penalized risk.",
  );
  const headings = detectHeadings(pages);
  const built = buildMessages({
    paper,
    pages,
    headings,
    annotations: [{ text: "Key assumption", pageLabel: "2" }],
    selection: { text: "minimizes a penalized risk", pageLabel: "2" },
    page: 2,
    question: "为什么这一步成立？",
    history: [{ role: "user", content: "上一问" }, { role: "assistant", content: "上一答" }],
    contextMode: "smart",
    maxChars: 30000,
    systemPrompt: SYSTEM_PROMPT,
    mode: "derive",
  });
  assert.equal(built.messages[0].role, "system");
  assert.match(built.messages[0].content, /A Test Paper/);
  assert.match(built.messages[0].content, /SECTION MAP/);
  assert.equal(built.messages.at(-1).role, "user");
  const user = built.messages.at(-1).content;
  assert.match(user, /<selected_text/);
  const selected = user.match(/<selected_text[^>]*>([\s\S]*?)<\/selected_text>/)[1].trim();
  assert.equal(selected, "minimizes a penalized risk");
  assert.match(user, /<selection_context>/);
  assert.match(user, /推导/);
  assert.equal(built.meta.selectionIncluded, true);
  assert.equal(built.meta.selectionExact, true);
  assert.equal(built.meta.selectionChars, "minimizes a penalized risk".length);
});

test("usableSelection drops a selection from a different attachment", () => {
  const result = usableSelection(
    { text: "selected", pageLabel: "1", attachmentItemID: 101, capturedAt: Date.now() },
    { attachment: { itemID: 202 }, page: 1 },
  );
  assert.equal(result.selection, null);
  assert.equal(result.dropped, "attachment-mismatch");
});

test("usableSelection drops a stale selection after the reader left its page", () => {
  const now = Date.now();
  const result = usableSelection(
    { text: "selected", pageLabel: "2", attachmentItemID: 101, capturedAt: now - 60 * 60 * 1000 },
    { attachment: { itemID: 101 }, page: 5, now },
  );
  assert.equal(result.selection, null);
  assert.equal(result.dropped, "stale-page-mismatch");
});

test("usableSelection keeps a fresh selection on the same attachment", () => {
  const now = Date.now();
  const selection = { text: "selected", pageLabel: "2", attachmentItemID: 101, capturedAt: now };
  const result = usableSelection(selection, { attachment: { itemID: 101 }, page: 2, now });
  assert.equal(result.selection, selection);
  assert.equal(result.dropped, null);
});

test("cleanAbstract falls back to page text when metadata is corrupt", () => {
  const paper = { abstract: "Wiener 铿乴ter 鈥擜M-FM 铿乧ient" };
  const pages = splitPages(
    "Abstract—This paper studies a variational model with a narrow-band prior. Index Terms—mode decomposition, filter.",
  );
  const abstract = cleanAbstract(paper, pages);
  assert.match(abstract, /variational model/);
  assert.doesNotMatch(abstract, /铿/);
});
test("escapeRegExp escapes regex metacharacters", () => {
  assert.equal(escapeRegExp("2.1(a)+"), "2\\.1\\(a\\)\\+");
});

test("approximatePageSplit divides flat text into the requested page count", () => {
  const text = Array.from({ length: 180 }, (_, i) => `Sentence ${i} about statistics.`).join(" ");
  const pages = approximatePageSplit(text, 9);
  assert.equal(pages.length, 9);
  assert.ok(pages.every((p) => p.length > 0));
});

test("splitPages approximates pages when only a page-count hint exists", () => {
  const text = Array.from({ length: 180 }, (_, i) => `Sentence ${i} about modeling.`).join(" ");
  const pages = splitPages(text, 6);
  assert.equal(pages.length, 6);
  assert.equal(pages[0].page, 1);
  assert.equal(pages.at(-1).page, 6);
});

test("extractSectionRefs reads section numbers from Chinese and English", () => {
  assert.deepEqual(extractSectionRefs("2.1节讲的是什么"), ["2.1"]);
  assert.deepEqual(extractSectionRefs("第3.2节 和 §4.1.2"), ["3.2", "4.1.2"]);
  assert.ok(extractSectionRefs("Section 5.3 details").includes("5.3"));
  assert.equal(extractSectionRefs("阈值取 0.5 时怎样").length, 0);
});

test("findSectionText extracts a section body up to the next heading", () => {
  const flat =
    "1 Introduction start. 2 Related Work 2.1 Time series methods This reviews ARIMA and GARCH. " +
    "2.2 Machine learning methods LSTM follows. 3 Method our approach.";
  const pages = [{ page: 1, raw: "", text: flat }];
  const hit = findSectionText(pages, "2.1");
  assert.ok(hit);
  assert.equal(hit.ref, "2.1");
  assert.equal(hit.page, 1);
  assert.match(hit.text, /ARIMA and GARCH/);
  assert.doesNotMatch(hit.text, /LSTM follows/);
  assert.equal(findSectionText(pages, "9.9"), null);
});

test("pageContext clamps invalid page numbers instead of returning null", () => {
  const pages = splitPages("one\ftwo\fthree");
  const zero = pageContext(pages, 0);
  assert.ok(zero);
  assert.equal(zero.start, 1);
  const over = pageContext(pages, 99);
  assert.ok(over);
  assert.equal(over.end, 3);
});

test("buildUserContent injects a section excerpt for a section question", () => {
  const flat =
    "2 Related Work 2.1 Time series methods This reviews ARIMA and GARCH models. " +
    "2.2 Machine learning LSTM follows.";
  const pages = [{ page: 1, raw: "", text: flat }];
  const built = buildUserContent({
    paper: { title: "T" },
    pages,
    headings: [],
    annotations: [],
    selection: null,
    page: 1,
    question: "2.1节讲了什么",
    mode: "general",
    contextMode: "smart",
    maxChars: 30000,
  });
  assert.match(built.content, /<section_excerpt ref="§2\.1"/);
  assert.match(built.content, /<current_page/);
  assert.equal(built.meta.sectionIncluded, true);
  assert.equal(built.meta.sectionRef, "2.1");
});
function densePage(tag, len) {
  let s = `[${tag}] `;
  while (s.length < len) s += "method formula optimizer training. ";
  return s.slice(0, len);
}

const GPU_SENTENCE =
  "The entire network is trained using the AdamW optimizer on two NVIDIA RTX 4090 GPUs.";

function gpuPages() {
  return [
    { page: 4, raw: "", text: densePage("p4", 5200) },
    { page: 5, raw: "", text: `${densePage("p5-head", 1600)} ${GPU_SENTENCE} ${densePage("p5-tail", 1400)}` },
    { page: 6, raw: "", text: densePage("p6", 2000) },
  ];
}

test("pageContext keeps the whole current page even when the previous page is dense", () => {
  const ctx = pageContext(gpuPages(), 5, 1, 8000);
  assert.ok(ctx);
  assert.equal(ctx.start, 4);
  assert.equal(ctx.end, 6);
  assert.match(ctx.text, /RTX 4090/);
});

test("full mode current_page is the whole current page, not a +/-1 truncated window", () => {
  const built = buildUserContent({
    paper: { title: "T" },
    pages: gpuPages(),
    headings: [],
    annotations: [],
    selection: null,
    page: 5,
    question: "训练用的 gpu 是什么",
    mode: "general",
    contextMode: "full",
    maxChars: 42000,
  });
  assert.match(built.content, /<current_page range="p\.5-p\.5">/);
  assert.match(built.content, /RTX 4090/);
  assert.equal(built.meta.currentPageTruncated, false);
});
