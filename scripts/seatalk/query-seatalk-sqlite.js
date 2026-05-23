#!/usr/bin/env node

const fs = require("node:fs");
const path = require("node:path");

const SEATALK_SQLITE_MODULE =
  "/Applications/SeaTalk.app/Contents/Resources/2_9_3_bundle.asar/node_modules/better-sqlite3-multiple-ciphers";
const SQLITE_KEY_PREFIX = "40a3884b8b032e6f";

function main() {
  const [refsFile, outFile, seatalkDir, userId] = process.argv.slice(2);
  if (!refsFile || !outFile || !seatalkDir || !userId) {
    throw new Error("usage: query-seatalk-sqlite.js <refsFile> <outFile> <seatalkDir> <userId>");
  }

  const refs = JSON.parse(fs.readFileSync(refsFile, "utf8"));
  const Database = requireDatabase();
  const dbPath = path.join(expandHomePath(seatalkDir), `main_${userId}.sqlite`);
  const db = new Database(dbPath, { readonly: true, fileMustExist: true });

  try {
    db.pragma(`key='${SQLITE_KEY_PREFIX}${userId}'`);
    db.pragma("query_only=ON");

    const bySidAndMid = db.prepare("SELECT * FROM chat_message_view WHERE sid = ? AND _mid = ? LIMIT 1");
    const byMid = db.prepare("SELECT * FROM chat_message_view WHERE _mid = ? OR mid = ? LIMIT 1");
    const messages = refs.map((ref) => hydrateRef(ref, bySidAndMid, byMid));

    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, JSON.stringify({ messages }, null, 2), "utf8");
  } finally {
    db.close();
  }
}

function requireDatabase() {
  try {
    return require(SEATALK_SQLITE_MODULE);
  } catch (error) {
    return require("better-sqlite3-multiple-ciphers");
  }
}

function hydrateRef(ref, bySidAndMid, byMid) {
  const sid = sidForRef(ref);
  const messageId = text(ref.mid);
  const row = bySidAndMid.get(sid, messageId) || byMid.get(messageId, messageId);
  if (!row) return { ref, found: false };

  const quoteRow = row._quoteMid ? bySidAndMid.get(row.sid, row._quoteMid) || byMid.get(row._quoteMid, row._quoteMid) : undefined;
  const rootMid = text(ref.rmi || row.rtmid || row.rmid);
  const rootRow =
    rootMid && rootMid !== messageId && rootMid !== text(row._quoteMid)
      ? bySidAndMid.get(row.sid, rootMid) || byMid.get(rootMid, rootMid)
      : undefined;

  return {
    ref,
    found: true,
    row: {
      sid: row.sid,
      mid: row.mid || row._mid,
      senderId: row.u,
      type: row.t,
      ts: normalizeTimestamp(row.ts || row.sts || row.cts),
      text: messageText(row._messageEditHistory || row.c),
      quoteText: messageText(row.q) || messageText(row._quoteEditHistory) || messageText(quoteRow?.c),
      rootText: messageText(rootRow?.c),
      links: uniqueLinks([linksFromMessage(row.c), linksFromMessage(row._linkMetadata), linksFromMessage(rootRow?.c)].flat())
    }
  };
}

function sidForRef(ref) {
  const chatId = text(ref.cid);
  if (Number(ref.ct) === 1) return `group-${chatId}`;
  return `user-${chatId}`;
}

function messageText(value) {
  const parsed = parseJson(value);
  if (!parsed) return text(value);
  if (typeof parsed === "string") return parsed.trim();
  if (Array.isArray(parsed)) return parsed.map(messageText).filter(Boolean).join("\n").trim();
  if (typeof parsed !== "object") return text(parsed);

  if (typeof parsed.c === "string") return parsed.c.trim();
  if (typeof parsed.text === "string") return parsed.text.trim();
  if (typeof parsed.tx === "string") return parsed.tx.trim();
  const rich = richText(parsed.f || parsed);
  return rich || "";
}

function richText(node) {
  if (!node) return "";
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map(richText).filter(Boolean).join("");
  if (typeof node !== "object") return "";
  if (typeof node.tx === "string") return node.tx;
  if (Array.isArray(node.e)) {
    const child = node.e.map(richText).filter((item) => item !== undefined).join("");
    return node.t === 10004 ? `${child}\n` : child;
  }
  return "";
}

function linksFromMessage(value) {
  const parsed = parseJson(value);
  const urls = [];
  collectLinks(parsed || value, urls);
  return urls;
}

function collectLinks(value, urls) {
  if (!value) return;
  if (typeof value === "string") {
    const matches = value.match(/https?:\/\/[^\s"'<>]+/g);
    if (matches) urls.push(...matches);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectLinks(item, urls);
    return;
  }
  if (typeof value === "object") {
    for (const item of Object.values(value)) collectLinks(item, urls);
  }
}

function uniqueLinks(values) {
  return [...new Set(values.map((item) => text(item)).filter(Boolean))];
}

function parseJson(value) {
  if (!value || typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

function normalizeTimestamp(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return undefined;
  return numeric > 10_000_000_000 ? Math.floor(numeric / 1000) : Math.floor(numeric);
}

function text(value) {
  return value === undefined || value === null ? "" : String(value).trim();
}

function expandHomePath(value) {
  if (value === "~") return process.env.HOME || value;
  if (value.startsWith("~/")) return path.join(process.env.HOME || "", value.slice(2));
  return value;
}

try {
  main();
} catch (error) {
  console.error(error && error.stack ? error.stack : error);
  process.exit(1);
}
