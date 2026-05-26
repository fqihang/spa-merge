import Database from "better-sqlite3";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export function resolveDbPath(): string {
  if (process.env.SPA_DB_PATH || process.env.POA_DB_PATH) {
    return process.env.SPA_DB_PATH || process.env.POA_DB_PATH || "";
  }
  if (process.env.SPA_DATA_DIR?.trim()) {
    return path.join(process.env.SPA_DATA_DIR.trim(), "memory.sqlite");
  }
  return path.join(os.homedir(), "Library", "Application Support", "SPA", "memory.sqlite");
}

let _db: Database.Database | undefined;

export function getDb(dbPath = resolveDbPath()): Database.Database {
  if (_db) return _db;
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  _db = new Database(dbPath);
  _db.pragma("journal_mode = WAL");
  _db.pragma("foreign_keys = ON");
  return _db;
}

export function closeDb(): void {
  if (_db) {
    _db.close();
    _db = undefined;
  }
}
