const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const fs = require("node:fs");
const {
  normalizeApiBase,
  buildQuery,
  uploadFile,
  createConversation,
  chatStream,
  chatBlocking,
  testConnection,
} = require("../electron/hiagent");
const sessions = require("../electron/hiagent-sessions");

function startServer(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, base: `http://127.0.0.1:${port}` });
    });
  });
}

function readBody(req) {
  return new Promise((resolve) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => resolve(body));
  });
}

function closeServer(server) {
  return new Promise((resolve) => server.close(resolve));
}

test("normalizeApiBase appends the proxy prefix once", () => {
  assert.equal(normalizeApiBase(""), "");
  assert.equal(normalizeApiBase("http://192.168.1.10:8080"), "http://192.168.1.10:8080/api/proxy/api/v1");
  assert.equal(normalizeApiBase("https://host.example/"), "https://host.example/api/proxy/api/v1");
  assert.equal(normalizeApiBase("host.example:8080"), "http://host.example:8080/api/proxy/api/v1");
  assert.equal(
    normalizeApiBase("https://host.example/api/proxy/api/v1/chat_query_v2"),
    "https://host.example/api/proxy/api/v1",
  );
  assert.equal(normalizeApiBase("https://host.example/api/proxy"), "https://host.example/api/proxy/api/v1");
});

test("buildQuery merges system dossier and the user question", () => {
  const query = buildQuery([
    { role: "system", content: "论文档案" },
    { role: "user", content: "<selected_text>选段</selected_text><question>问题</question>模式指令" },
  ]);
  assert.match(query, /论文档案/);
  assert.match(query, /<question>问题<\/question>/);
  assert.match(query, /模式指令/);
});

test("buildQuery truncates long context but keeps the question tail", () => {
  const query = buildQuery(
    [
      { role: "system", content: "x".repeat(500) },
      { role: "user", content: "<selected_text>选段</selected_text><question>关键问题</question>模式" },
    ],
    200,
  );
  assert.ok(query.length <= 240);
  assert.match(query, /上下文已按预算截断/);
  assert.match(query, /关键问题/);
});

test("createConversation sends Apikey header and returns the conversation id", async (t) => {
  let seen = null;
  const { server, base } = await startServer(async (req, res) => {
    const body = await readBody(req);
    seen = { url: req.url, headers: req.headers, body: JSON.parse(body) };
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ Conversation: { AppConversationID: "conv-1" }, BaseResp: null }));
  });
  t.after(() => closeServer(server));

  const result = await createConversation({
    config: { apiBase: base, apiKey: "secret-key", userId: "alice" },
  });

  assert.equal(result.conversationId, "conv-1");
  assert.equal(seen.url, "/api/proxy/api/v1/create_conversation");
  assert.equal(seen.headers.apikey, "secret-key");
  assert.equal(seen.body.UserID, "alice");
});

test("createConversation reports a missing conversation id", async (t) => {
  const { server, base } = await startServer(async (req, res) => {
    await readBody(req);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ BaseResp: null }));
  });
  t.after(() => closeServer(server));

  await assert.rejects(
    createConversation({ config: { apiBase: base, apiKey: "k", userId: "u" } }),
    /没有返回会话 ID/,
  );
});

test("createConversation maps HTTP errors to LlmError", async (t) => {
  const { server, base } = await startServer(async (req, res) => {
    await readBody(req);
    res.writeHead(401, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ BaseResp: { StatusMessage: "invalid key" } }));
  });
  t.after(() => closeServer(server));

  await assert.rejects(
    createConversation({ config: { apiBase: base, apiKey: "bad", userId: "u" } }),
    (error) => {
      assert.equal(error.status, 401);
      assert.match(error.message, /Apikey 无效或已过期/);
      assert.match(error.message, /invalid key/);
      return true;
    },
  );
});

test("chatStream concatenates incremental answers without duplication", async (t) => {
  const { server, base } = await startServer(async (req, res) => {
    await readBody(req);
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    res.write('event: text\ndata: {"event":"message_start","task_id":"task-1"}\n\n');
    res.write('event: text\ndata: {"event":"message","answer":"你"}\n\n');
    res.write('event: text\ndata: {"event":"message","answer":"好"}\n\n');
    res.write('event: text\ndata: {"event":"message_end","answer":"你好"}\n\n');
    res.end();
  });
  t.after(() => closeServer(server));

  let text = "";
  let taskId = "";
  const result = await chatStream({
    config: { apiBase: base, apiKey: "k", userId: "u" },
    conversationId: "c1",
    query: "问题",
    onDelta: (delta) => {
      text += delta;
    },
    onTask: (id) => {
      taskId = id;
    },
  });

  assert.equal(text, "你好");
  assert.equal(result.text, "你好");
  assert.equal(taskId, "task-1");
});

test("chatStream accepts legacy double data prefix and reasoning events", async (t) => {
  const { server, base } = await startServer(async (req, res) => {
    await readBody(req);
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    res.write('event: text\ndata:data: {"event":"agent_thought","answer":"思考"}\n\n');
    res.write('event: text\ndata:data: {"event":"message","answer":"答案"}\n\n');
    res.write('event: text\ndata:data: {"event":"message_end","answer":"答案"}\n\n');
    res.end();
  });
  t.after(() => closeServer(server));

  let reasoning = "";
  const result = await chatStream({
    config: { apiBase: base, apiKey: "k", userId: "u" },
    conversationId: "c1",
    query: "问题",
    onReasoning: (delta) => {
      reasoning += delta;
    },
  });

  assert.equal(result.text, "答案");
  assert.equal(reasoning, "思考");
});

test("chatStream raises on message_failed", async (t) => {
  const { server, base } = await startServer(async (req, res) => {
    await readBody(req);
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    res.write('event: text\ndata: {"event":"message_failed","answer":"模型崩了"}\n\n');
    res.end();
  });
  t.after(() => closeServer(server));

  await assert.rejects(
    chatStream({
      config: { apiBase: base, apiKey: "k", userId: "u" },
      conversationId: "c1",
      query: "问题",
    }),
    /模型崩了/,
  );
});

test("chatBlocking returns answer, reasoning and usage", async (t) => {
  let body = null;
  const { server, base } = await startServer(async (req, res) => {
    body = JSON.parse(await readBody(req));
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        event: "message",
        answer: "完整回答",
        input_tokens: 12,
        output_tokens: 3,
        total_tokens: 15,
        think_messages: ["思考一"],
      }),
    );
  });
  t.after(() => closeServer(server));

  const result = await chatBlocking({
    config: { apiBase: base, apiKey: "k", userId: "u" },
    conversationId: "c1",
    query: "问题",
  });

  assert.equal(result.text, "完整回答");
  assert.equal(result.reasoning, "思考一");
  assert.equal(result.usage.total_tokens, 15);
  assert.equal(result.usage.prompt_tokens, 12);
  assert.equal(result.usage.completion_tokens, 3);
  assert.equal(body.ResponseMode, "blocking");
});

test("testConnection succeeds when a conversation can be created", async (t) => {
  const { server, base } = await startServer(async (req, res) => {
    await readBody(req);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ Conversation: { AppConversationID: "conv-9" } }));
  });
  t.after(() => closeServer(server));

  const result = await testConnection({
    config: { apiBase: base, apiKey: "k", userId: "u" },
  });

  assert.equal(result.ok, true);
  assert.equal(result.conversationId, "conv-9");
});

test("testConnection returns a readable error when API base is missing", async () => {
  const result = await testConnection({ config: { apiBase: "", apiKey: "k", userId: "u" } });
  assert.equal(result.ok, false);
  assert.match(result.error, /还没有填写 HiAgent API 地址/);
});

test("hiagent sessions persist and clear per paper", (t) => {
  const file = path.join(os.tmpdir(), `paperpet-hiagent-${Date.now()}-${Math.random()}.json`);
  t.after(() => {
    try {
      fs.unlinkSync(file);
    } catch (error) {}
  });

  assert.equal(sessions.get("paper-a", { file }), "");
  sessions.set("paper-a", "conv-a", { file });
  sessions.set("paper-b", "conv-b", { file });
  assert.equal(sessions.get("paper-a", { file }), "conv-a");
  assert.equal(sessions.get("paper-b", { file }), "conv-b");

  sessions.clear("paper-a", { file });
  assert.equal(sessions.get("paper-a", { file }), "");
  assert.equal(sessions.get("paper-b", { file }), "conv-b");

  sessions.clearAll({ file });
  assert.equal(sessions.get("paper-b", { file }), "");
});
test("uploadFile posts raw bytes with sha256 header and returns a QueryExtends file", async (t) => {
  let seen = null;
  const { server, base } = await startServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks);
    seen = { url: req.url, headers: req.headers, body };
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ Result: { Path: "upload/full/ab/cd/file", Sha256: "x", Size: body.length } }));
  });
  t.after(() => closeServer(server));

  const bytes = Buffer.from("fake-png-bytes");
  const file = await uploadFile({
    config: { apiBase: base, apiKey: "secret", userId: "u" },
    bytes,
    name: "screenshot.png",
  });

  const expected = require("node:crypto").createHash("sha256").update(bytes).digest("hex");
  assert.equal(seen.headers["x-content-sha256"], expected);
  assert.equal(seen.headers.apikey, "secret");
  assert.match(seen.url, /^\/api\/proxy\/up\?Action=UploadRaw&Version=2022-01-01&Id=/);
  assert.equal(Buffer.compare(seen.body, bytes), 0);
  assert.equal(file.Name, "screenshot.png");
  assert.equal(file.Path, "upload/full/ab/cd/file");
  assert.equal(file.Size, bytes.length);
  assert.equal(
    file.Url,
    `${base}/api/proxy/down?Action=Download&Version=2022-01-01&Path=upload%2Ffull%2Fab%2Fcd%2Ffile&IsAnonymous=true`,
  );
});

test("uploadFile accepts a top-level Path response and honors an uploadBase override", async (t) => {
  let seenUrl = "";
  const { server, base } = await startServer(async (req, res) => {
    await readBody(req);
    seenUrl = req.url;
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ Path: "upload/zz", Sha256: "y", Size: 3 }));
  });
  t.after(() => closeServer(server));

  const file = await uploadFile({
    config: { apiBase: "http://ignored.example/api/proxy/api/v1", uploadBase: base, apiKey: "k" },
    bytes: Buffer.from("abc"),
    name: "s.png",
  });
  assert.match(seenUrl, /\/up\?Action=UploadRaw/);
  assert.equal(file.Path, "upload/zz");
  // 下载 Url 始终使用 apiBase 推导出的公共 host
  assert.equal(
    file.Url,
    "http://ignored.example/api/proxy/down?Action=Download&Version=2022-01-01&Path=upload%2Fzz&IsAnonymous=true",
  );
});

test("chatStream forwards QueryExtends.Files only when files are provided", async (t) => {
  const bodies = [];
  const { server, base } = await startServer(async (req, res) => {
    bodies.push(JSON.parse(await readBody(req)));
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    res.write('event: text\ndata: {"event":"message_end","answer":"ok"}\n\n');
    res.end();
  });
  t.after(() => closeServer(server));

  const files = [
    { Name: "screenshot.png", Path: "upload/x", Size: 3, Url: "http://h/api/proxy/down?Path=upload%2Fx&IsAnonymous=true" },
  ];
  await chatStream({ config: { apiBase: base, apiKey: "k", userId: "u" }, conversationId: "c1", query: "看图", files });
  await chatStream({ config: { apiBase: base, apiKey: "k", userId: "u" }, conversationId: "c1", query: "看图" });

  assert.deepEqual(bodies[0].QueryExtends, { Files: files });
  assert.equal(bodies[1].QueryExtends, undefined);
});

test("chatBlocking forwards QueryExtends.Files when files are provided", async (t) => {
  let body = null;
  const { server, base } = await startServer(async (req, res) => {
    body = JSON.parse(await readBody(req));
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ event: "message", answer: "ok" }));
  });
  t.after(() => closeServer(server));

  const files = [
    { Name: "s.png", Path: "upload/y", Size: 2, Url: "http://h/api/proxy/down?Path=upload%2Fy&IsAnonymous=true" },
  ];
  await chatBlocking({ config: { apiBase: base, apiKey: "k", userId: "u" }, conversationId: "c1", query: "看图", files });
  assert.deepEqual(body.QueryExtends, { Files: files });
});