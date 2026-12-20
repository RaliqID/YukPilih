import fs from "node:fs";
import path from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

const globalDbState = globalThis as typeof globalThis & {
  __yukpilihDb?: DatabaseSync;
  __yukpilihDbPath?: string;
};

function resolveDbPath(): string {
  if (process.env.YUKPILIH_DB_PATH) {
    return process.env.YUKPILIH_DB_PATH;
  }
  const dataDir = path.join(process.cwd(), "data");
  fs.mkdirSync(dataDir, { recursive: true });
  return path.join(dataDir, "yukpilih.db");
}

function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'USER' CHECK(role IN ('USER', 'ADMIN')),
      segment_label TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS polls (
      id TEXT PRIMARY KEY,
      creator_id TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      join_pin TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT,
      voting_type TEXT NOT NULL CHECK(voting_type IN ('SINGLE', 'MULTIPLE', 'RANKED', 'RATING')),
      access_mode TEXT NOT NULL CHECK(access_mode IN ('OPEN', 'REGISTERED', 'TOKEN_ONLY')),
      result_visibility TEXT NOT NULL CHECK(result_visibility IN ('REALTIME', 'AFTER_VOTE', 'SEALED_UNTIL_CLOSE')),
      status TEXT NOT NULL CHECK(status IN ('DRAFT', 'SCHEDULED', 'ACTIVE', 'PAUSED', 'CLOSED', 'ARCHIVED')),
      quorum_target INTEGER NOT NULL DEFAULT 10,
      max_choices INTEGER NOT NULL DEFAULT 1,
      allow_segment_tag INTEGER NOT NULL DEFAULT 0,
      segment_options_json TEXT NOT NULL DEFAULT '[]',
      starts_at TEXT,
      ends_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (creator_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS poll_options (
      id TEXT PRIMARY KEY,
      poll_id TEXT NOT NULL,
      label TEXT NOT NULL,
      description TEXT,
      color_token TEXT NOT NULL,
      sort_order INTEGER NOT NULL,
      FOREIGN KEY (poll_id) REFERENCES polls(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS invite_tokens (
      id TEXT PRIMARY KEY,
      poll_id TEXT NOT NULL,
      code_hash TEXT NOT NULL UNIQUE,
      code_prefix TEXT NOT NULL,
      segment_label TEXT,
      used_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (poll_id) REFERENCES polls(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS votes (
      id TEXT PRIMARY KEY,
      poll_id TEXT NOT NULL,
      user_id TEXT,
      token_id TEXT,
      voter_hash TEXT NOT NULL,
      receipt_code TEXT NOT NULL UNIQUE,
      segment_label TEXT,
      prev_hash TEXT NOT NULL,
      curr_hash TEXT NOT NULL,
      idempotency_key TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (poll_id) REFERENCES polls(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (token_id) REFERENCES invite_tokens(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS vote_choices (
      id TEXT PRIMARY KEY,
      vote_id TEXT NOT NULL,
      option_id TEXT NOT NULL,
      rank_position INTEGER,
      rating_value INTEGER,
      FOREIGN KEY (vote_id) REFERENCES votes(id) ON DELETE CASCADE,
      FOREIGN KEY (option_id) REFERENCES poll_options(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      poll_id TEXT,
      actor_id TEXT,
      action TEXT NOT NULL,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      FOREIGN KEY (poll_id) REFERENCES polls(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_polls_creator ON polls(creator_id);
    CREATE INDEX IF NOT EXISTS idx_polls_status ON polls(status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_options_poll ON poll_options(poll_id, sort_order);
    CREATE INDEX IF NOT EXISTS idx_tokens_poll ON invite_tokens(poll_id, used_at);
    CREATE UNIQUE INDEX IF NOT EXISTS uq_votes_poll_voter ON votes(poll_id, voter_hash);
    CREATE INDEX IF NOT EXISTS idx_votes_poll_time ON votes(poll_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_votes_idempotency ON votes(poll_id, idempotency_key);
    CREATE INDEX IF NOT EXISTS idx_choices_vote ON vote_choices(vote_id);
    CREATE INDEX IF NOT EXISTS idx_choices_option ON vote_choices(option_id, rank_position);
    CREATE INDEX IF NOT EXISTS idx_audit_poll ON audit_logs(poll_id, created_at DESC);
  `);
}

export function getDb(): DatabaseSync {
  const targetPath = resolveDbPath();
  if (globalDbState.__yukpilihDb && globalDbState.__yukpilihDbPath === targetPath) {
    return globalDbState.__yukpilihDb;
  }

  if (globalDbState.__yukpilihDb) {
    try {
      globalDbState.__yukpilihDb.close();
    } catch (err) {
      console.error("[YukPilih DB] Gagal menutup koneksi lama:", err);
    }
  }

  if (targetPath !== ":memory:") {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  const db = new DatabaseSync(targetPath);
  initializeSchema(db);
  globalDbState.__yukpilihDb = db;
  globalDbState.__yukpilihDbPath = targetPath;
  return db;
}

export function closeDb(): void {
  if (globalDbState.__yukpilihDb) {
    globalDbState.__yukpilihDb.close();
    globalDbState.__yukpilihDb = undefined;
    globalDbState.__yukpilihDbPath = undefined;
  }
}

export function queryAll<T extends object>(
  db: DatabaseSync,
  sql: string,
  ...params: SQLInputValue[]
): T[] {
  const rows: unknown = db.prepare(sql).all(...params);
  return rows as T[];
}

export function queryOne<T extends object>(
  db: DatabaseSync,
  sql: string,
  ...params: SQLInputValue[]
): T | undefined {
  const row: unknown = db.prepare(sql).get(...params);
  return row as T | undefined;
}

export function withTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch (rollbackErr) {
      console.error("[YukPilih DB] Rollback gagal:", rollbackErr);
    }
    throw err;
  }
}
