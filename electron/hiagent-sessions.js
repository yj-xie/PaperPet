"use strict";

const fs = require("fs");
const path = require("path");

let electronApp = null;
try {
  electronApp = require("electron").app;
} catch (error) {}

function defaultFile() {
  const dir = electronApp?.getPath ? electronApp.getPath("userData") : process.env.PAPERPET_USER_DATA;
  if (!dir) return "";
  return path.join(dir, "hiagent-sessions.json");
}

function keyFor(paperId) {
  return String(paperId || "_scratch");
}

function fileFor(options = {}) {
  return options.file || defaultFile();
}

function loadAll(options = {}) {
  const file = fileFor(options);
  if (!file) return {};
  try {
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    return data && typeof data === "object" ? data : {};
  } catch (error) {
    return {};
  }
}

function get(paperId, options = {}) {
  const value = loadAll(options)[keyFor(paperId)];
  return typeof value === "string" ? value : "";
}

function set(paperId, conversationId, options = {}) {
  const file = fileFor(options);
  if (!file) return false;
  const all = loadAll(options);
  const id = String(conversationId || "").trim();
  if (!id) return clear(paperId, options);
  all[keyFor(paperId)] = id;
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(all, null, 2), "utf8");
    return true;
  } catch (error) {
    console.warn("[hiagent-sessions] write failed:", error.message);
    return false;
  }
}

function clear(paperId, options = {}) {
  const file = fileFor(options);
  if (!file) return false;
  const all = loadAll(options);
  const key = keyFor(paperId);
  if (!(key in all)) return true;
  delete all[key];
  try {
    fs.writeFileSync(file, JSON.stringify(all, null, 2), "utf8");
    return true;
  } catch (error) {
    console.warn("[hiagent-sessions] clear failed:", error.message);
    return false;
  }
}

function clearAll(options = {}) {
  const file = fileFor(options);
  if (!file) return false;
  try {
    if (fs.existsSync(file)) fs.unlinkSync(file);
    return true;
  } catch (error) {
    console.warn("[hiagent-sessions] clear all failed:", error.message);
    return false;
  }
}

module.exports = { get, set, clear, clearAll, keyFor };