"use strict";

const crypto = require("crypto");
const { LlmError } = require("./llm");

const API_PREFIX = "/api/proxy/api/v1";
const REQUEST_TIMEOUT = 240000;

function normalizeApiBase(value) {
  let base = String(value || "").trim();
  if (!base) return "";
  if (!/^https?:\/\//i.test(base)) base = "http://" + base;
  base = base.replace(/\/+$/, "");
  const idx = base.toLowerCase().indexOf(API_PREFIX);
  if (idx !== -1) {
    return base.slice(0, idx + API_PREFIX.length);
  }
  const trimmed = base.replace(/\/api\/proxy(?:\/api)?(?:\/v\d+)?$/i, "");
  return (trimmed || base) + API_PREFIX;
}

// 从规整后的 API 地址里取出 host 部分（例如 https://host:port），
// 上传/下载服务都挂在同一个网关下的 /api/proxy 前缀上。
function hostOf(apiBase) {
  const normalized = normalizeApiBase(apiBase);
  const idx = normalized.toLowerCase().indexOf(API_PREFIX.toLowerCase());
  if (idx !== -1) return normalized.slice(0, idx);
  return normalized.replace(/\/api\/proxy(?:\/api)?(?:\/v\d+)?$/i, "");
}

// up 上传服务的基地址。默认按 apiBase 推导成 {host}/api/proxy；
// 若运维把 up 服务单独暴露（如旁路 NodePort），可用 config.uploadBase 覆盖，
// 此时会拼成 {uploadBase}/up?Action=UploadRaw...。
function resolveUpBase(config) {
  const override = String(config.uploadBase || "").trim().replace(/\/+$/, "");
  if (override) return override;
  const host = hostOf(config.apiBase);
  return host ? `${host}/api/proxy` : "";
}

// 供 QueryExtends.Files 使用的下载链接，交给平台内部下载。
function buildFileUrl(apiBase, filePath) {
  const host = hostOf(apiBase);
  const path = encodeURIComponent(String(filePath || ""));
  return `${host}/api/proxy/down?Action=Download&Version=2022-01-01&Path=${path}&IsAnonymous=true`;
}

function endpoint(config, name) {
  const apiBase = normalizeApiBase(config.apiBase);
  if (!apiBase) {
    throw new LlmError("还没有填写 HiAgent API 地址。在设置里选择 HiAgent 智能体，填入智能体预览页给出的 URL。", {
      code: "config",
    });
  }
  return `${apiBase}/${name}`;
}

function assertCredentials(config) {
  const apiKey = String(config.apiKey || "").trim();
  const userId = String(config.userId || "").trim();
  if (!apiKey) {
    throw new LlmError("还没有填写 HiAgent Apikey。请在设置里填入智能体 API 访问开关处的密钥。", {
      code: "config",
    });
  }
  if (!userId) {
    throw new LlmError("还没有填写 HiAgent UserID。它是调用 API 的用户标识，1-20 个字符且在应用内唯一。", {
      code: "config",
    });
  }
  return { apiKey, userId };
}

function hiErrorMessage(status, detail) {
  let parsed = "";
  try {
    const json = JSON.parse(detail);
    parsed =
      json?.BaseResp?.StatusMessage ||
      json?.BaseResp?.Message ||
      json?.message ||
      json?.msg ||
      json?.error?.message ||
      json?.detail ||
      "";
  } catch (error) {
    parsed = String(detail || "").slice(0, 400);
  }
  const map = {
    400: "请求格式有误，可能是参数不被支持",
    401: "Apikey 无效或已过期",
    403: "没有权限访问该智能体",
    404: "接口地址不存在，请核对智能体 URL",
    413: "上下文太长，超出了智能体的输入限制",
    422: "参数校验失败",
    429: "请求过于频繁，或已达到配额限制",
    500: "HiAgent 服务内部错误",
    502: "HiAgent 网关错误",
    503: "HiAgent 服务暂时不可用",
  };
  const base = map[status] || `HiAgent 接口返回 ${status}`;
  return parsed ? `${base}：${parsed}` : base;
}

async function readError(res) {
  let detail = "";
  try {
    detail = await res.text();
  } catch (error) {}
  return new LlmError(hiErrorMessage(res.status, detail), {
    status: res.status,
    detail: String(detail || "").slice(0, 1200),
  });
}

function abortable(signal) {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(new LlmError("HiAgent 响应超时（4 分钟）。可以稍后重试。", { code: "timeout" })),
    REQUEST_TIMEOUT,
  );
  const onAbort = () => controller.abort(signal.reason || new Error("已停止"));
  if (signal) {
    if (signal.aborted) onAbort();
    else signal.addEventListener("abort", onAbort, { once: true });
  }
  return {
    controller,
    dispose() {
      clearTimeout(timeout);
      if (signal) signal.removeEventListener("abort", onAbort);
    },
  };
}

function abortError(controller) {
  if (!controller.signal.aborted) return null;
  const reason = controller.signal.reason;
  if (reason && reason.code === "timeout") return reason;
  return new LlmError("已停止生成", { code: "aborted" });
}

async function postJson({ url, apiKey, body, signal, dispose, controller }) {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Apikey: apiKey,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) throw await readError(res);
    return await res.json().catch(() => ({}));
  } catch (error) {
    const aborted = abortError(controller);
    if (aborted) throw aborted;
    if (error instanceof LlmError) throw error;
    const message = String(error.message || error);
    if (/fetch failed|ENOTFOUND|EAI_AGAIN|ECONNREFUSED|network/i.test(message)) {
      throw new LlmError(`无法连接 HiAgent 接口：${message}。请检查 API 地址和网络。`, {
        code: "network",
      });
    }
    throw new LlmError(`HiAgent 请求失败：${message}`, { code: "unknown" });
  } finally {
    dispose();
  }
}

async function createConversation({ config, signal, conversationName = "" }) {
  const { apiKey, userId } = assertCredentials(config);
  const url = endpoint(config, "create_conversation");
  const body = { UserID: userId };
  if (conversationName) body.ConversationName = conversationName;
  const { controller, dispose } = abortable(signal);
  const json = await postJson({ url, apiKey, body, controller, dispose });
  const conversationId = json?.Conversation?.AppConversationID;
  if (!conversationId) {
    throw new LlmError("HiAgent 没有返回会话 ID（Conversation.AppConversationID），请检查智能体是否已发布并打开 API 访问。", {
      code: "protocol",
      detail: JSON.stringify(json).slice(0, 1200),
    });
  }
  return {
    conversationId: String(conversationId),
    conversationName: json?.Conversation?.ConversationName || "",
  };
}

function extractData(rawEvent) {
  const out = [];
  for (const line of rawEvent.split(/\r?\n/)) {
    if (!line.startsWith("data:")) continue;
    let data = line.slice(5).trim();
    if (!data) continue;
    // 旧版 chat_query 会在 data 字段里再套一层 "data:"
    if (data.startsWith("data:")) data = data.slice(5).trim();
    if (data) out.push(data);
  }
  return out;
}

function buildQuery(messages, maxChars = 60000) {
  const list = Array.isArray(messages) ? messages : [];
  const system = list
    .filter((message) => message.role === "system")
    .map((message) => String(message.content || ""))
    .join("\n\n");
  const last = list[list.length - 1];
  const user = last && last.role === "user" ? String(last.content || "") : "";
  let query = [system, user].filter(Boolean).join("\n\n");
  if (maxChars && query.length > maxChars) {
    const qIndex = user.lastIndexOf("<question>");
    let tail = qIndex >= 0 ? user.slice(qIndex) : user.slice(-Math.floor(maxChars * 0.3));
    if (tail.length > maxChars) tail = tail.slice(0, maxChars);
    const head = query.slice(0, Math.max(0, maxChars - tail.length - 24));
    query = `${head}\n\n[上下文已按预算截断]\n\n${tail}`;
  }
  return query;
}

// 组装 chat_query_v2 的请求体；只有携带文件时才附加 QueryExtends.Files。
function buildChatBody({ userId, conversationId, query, responseMode, files }) {
  const body = {
    UserID: userId,
    AppConversationID: conversationId,
    Query: String(query || ""),
    ResponseMode: responseMode,
  };
  if (Array.isArray(files) && files.length) {
    body.QueryExtends = { Files: files };
  }
  return body;
}

// 上传截图的二进制内容到 HiAgent 的 up 服务，返回 QueryExtends.Files 所需的
// FileInfo 对象 { Name, Path, Size, Url }。图片随后由平台侧的 OCR/图片理解技能处理。
async function uploadFile({ config, bytes, name = "screenshot.png", signal }) {
  const apiKey = String(config.apiKey || "").trim();
  if (!apiKey) {
    throw new LlmError("还没有填写 HiAgent Apikey，无法上传截图。请在设置里填入智能体 API 访问密钥。", {
      code: "config",
    });
  }
  const buffer = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes || []);
  if (!buffer.length) {
    throw new LlmError("截图为空，无法上传。", { code: "upload" });
  }
  const upBase = resolveUpBase(config);
  if (!upBase) {
    throw new LlmError("还没有填写 HiAgent API 地址，无法上传截图。", { code: "config" });
  }
  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
  const id = "paperpet-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  const url = `${upBase}/up?Action=UploadRaw&Version=2022-01-01&Id=${encodeURIComponent(id)}`;
  const { controller, dispose } = abortable(signal);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-Content-Sha256": sha256,
        Apikey: apiKey,
      },
      body: buffer,
      signal: controller.signal,
    });
    if (!res.ok) throw await readError(res);
    const json = await res.json().catch(() => ({}));
    // 不同版本返回结构不一致：接口页是顶层 {Path,Size}，Go 示例包在 {Result:{...}} 里。
    const result = json.Result || json.data || json;
    const filePath = result.Path || json.Path;
    if (!filePath) {
      throw new LlmError("上传截图后没有返回文件路径（Path），请确认上传服务地址是否正确。", {
        code: "protocol",
        detail: JSON.stringify(json).slice(0, 600),
      });
    }
    const size = Number(result.Size || json.Size || buffer.length) || buffer.length;
    return {
      Name: name,
      Path: String(filePath),
      Size: size,
      Url: buildFileUrl(config.apiBase, String(filePath)),
    };
  } catch (error) {
    const aborted = abortError(controller);
    if (aborted) throw aborted;
    if (error instanceof LlmError) throw error;
    const message = String(error.message || error);
    if (/fetch failed|ENOTFOUND|EAI_AGAIN|ECONNREFUSED|network/i.test(message)) {
      throw new LlmError(
        `无法连接 HiAgent 上传服务：${message}。请确认上传服务地址（up）是否已由运维暴露，或检查网络。`,
        { code: "network" },
      );
    }
    throw new LlmError(`截图上传失败：${message}`, { code: "upload" });
  } finally {
    dispose();
  }
}

function mapUsage(json) {
  const input = Number(json.input_tokens);
  const output = Number(json.output_tokens);
  const total = Number(json.total_tokens);
  if (!Number.isFinite(input) && !Number.isFinite(output) && !Number.isFinite(total)) return null;
  return {
    prompt_tokens: Number.isFinite(input) ? input : 0,
    completion_tokens: Number.isFinite(output) ? output : 0,
    total_tokens: Number.isFinite(total) ? total : (Number.isFinite(input) ? input : 0) + (Number.isFinite(output) ? output : 0),
  };
}

async function chatStream({ config, conversationId, query, files, signal, onDelta, onReasoning, onUsage, onTask }) {
  const { apiKey, userId } = assertCredentials(config);
  const url = endpoint(config, "chat_query_v2");
  const { controller, dispose } = abortable(signal);
  let text = "";
  let reasoning = "";
  let usage = null;
  let taskId = "";

  const appendAnswer = (answer) => {
    if (typeof answer !== "string" || !answer) return;
    let delta = answer;
    if (text && answer.startsWith(text)) delta = answer.slice(text.length);
    if (!delta) return;
    text += delta;
    onDelta?.(delta);
  };

  const finishAnswer = (answer) => {
    if (typeof answer !== "string" || !answer) return;
    if (!text) {
      text = answer;
      onDelta?.(answer);
      return;
    }
    if (answer.startsWith(text) && answer.length > text.length) {
      const delta = answer.slice(text.length);
      text = answer;
      onDelta?.(delta);
    }
  };

  const appendReasoning = (thought) => {
    if (typeof thought !== "string" || !thought) return;
    let delta = thought;
    if (reasoning && thought.startsWith(reasoning)) delta = thought.slice(reasoning.length);
    if (!delta) return;
    reasoning += delta;
    onReasoning?.(delta);
  };

  const handleEvent = (rawEvent) => {
    for (const data of extractData(rawEvent)) {
      if (data === "[DONE]") continue;
      let json;
      try {
        json = JSON.parse(data);
      } catch (error) {
        continue;
      }
      if (json.task_id) {
        taskId = String(json.task_id);
        onTask?.(taskId);
      }
      const event = String(json.event || json.Event || "");
      if (event === "message_start" || event === "message_output_start" || event === "message_output_end") {
        continue;
      }
      if (event === "message") {
        appendAnswer(json.answer);
        continue;
      }
      if (event === "message_end") {
        finishAnswer(json.answer);
        const mapped = mapUsage(json);
        if (mapped) {
          usage = mapped;
          onUsage?.(usage);
        }
        continue;
      }
      if (event === "message_cost") {
        const mapped = mapUsage(json);
        if (mapped) {
          usage = mapped;
          onUsage?.(usage);
        }
        continue;
      }
      if (event === "message_failed") {
        throw new LlmError(
          json.answer || json.message || "HiAgent 智能体回复失败，请稍后重试。",
          { code: "remote", detail: data.slice(0, 1200) },
        );
      }
      if (event === "agent_thought" || event === "think_message" || event === "agent_thought_end") {
        appendReasoning(json.answer || json.thought || json.content || json.message || "");
      }
    }
  };

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
        Apikey: apiKey,
      },
      body: JSON.stringify(
        buildChatBody({
          userId,
          conversationId,
          query,
          responseMode: "streaming",
          files,
        }),
      ),
      signal: controller.signal,
    });
    if (!res.ok) throw await readError(res);
    if (!res.body) throw new LlmError("HiAgent 接口没有返回流式内容", { code: "protocol" });

    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buffer.search(/\r?\n\r?\n/)) !== -1) {
        const event = buffer.slice(0, idx);
        const match = buffer.slice(idx).match(/^\r?\n\r?\n/);
        buffer = buffer.slice(idx + (match ? match[0].length : 2));
        handleEvent(event);
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) handleEvent(buffer);
    return { text, reasoning, usage, taskId };
  } catch (error) {
    const aborted = abortError(controller);
    if (aborted) throw aborted;
    if (error instanceof LlmError) throw error;
    const message = String(error.message || error);
    if (/fetch failed|ENOTFOUND|EAI_AGAIN|ECONNREFUSED|network/i.test(message)) {
      throw new LlmError(`无法连接 HiAgent 接口：${message}。请检查 API 地址和网络。`, {
        code: "network",
      });
    }
    throw new LlmError(`HiAgent 请求失败：${message}`, { code: "unknown" });
  } finally {
    dispose();
  }
}

async function chatBlocking({ config, conversationId, query, files, signal }) {
  const { apiKey, userId } = assertCredentials(config);
  const url = endpoint(config, "chat_query_v2");
  const { controller, dispose } = abortable(signal);
  const json = await postJson({
    url,
    apiKey,
    body: buildChatBody({
      userId,
      conversationId,
      query,
      responseMode: "blocking",
      files,
    }),
    controller,
    dispose,
  });
  if (json.event === "message_failed") {
    throw new LlmError(json.answer || json.message || "HiAgent 智能体回复失败，请稍后重试。", {
      code: "remote",
    });
  }
  const text = String(json.answer || json.Answer || "");
  const reasoning = Array.isArray(json.think_messages)
    ? json.think_messages.filter((item) => typeof item === "string" && item).join("\n\n")
    : "";
  return { text, reasoning, usage: mapUsage(json), taskId: String(json.task_id || "") };
}

async function stopMessage({ config, messageId, taskId, signal }) {
  const { apiKey, userId } = assertCredentials(config);
  const body = { UserID: userId };
  if (messageId) body.MessageID = String(messageId);
  if (taskId) body.TaskID = String(taskId);
  if (!body.MessageID && !body.TaskID) return false;
  const url = endpoint(config, "stop_message");
  const { controller, dispose } = abortable(signal);
  try {
    await postJson({ url, apiKey, body, controller, dispose });
    return true;
  } catch (error) {
    return false;
  }
}

async function testConnection({ config, signal }) {
  const started = Date.now();
  try {
    const result = await createConversation({ config, signal, conversationName: "PaperPet 连接测试" });
    return {
      ok: true,
      latencyMs: Date.now() - started,
      model: "HiAgent 智能体",
      conversationId: result.conversationId,
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof LlmError ? error.message : String(error.message || error),
      latencyMs: Date.now() - started,
    };
  }
}

module.exports = {
  normalizeApiBase,
  hostOf,
  resolveUpBase,
  buildFileUrl,
  buildQuery,
  buildChatBody,
  uploadFile,
  createConversation,
  chatStream,
  chatBlocking,
  stopMessage,
  testConnection,
};