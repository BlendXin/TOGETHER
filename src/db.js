'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

function openDb(dbPath = ':memory:') {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      name          TEXT NOT NULL,
      email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
      -- Hash of the user's Together password. Instagram passwords are never
      -- collected or stored: creators link Instagram via Meta's official login.
      password_hash TEXT NOT NULL,
      role          TEXT NOT NULL CHECK (role IN ('creator', 'brand')),
      created_at    TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id         TEXT PRIMARY KEY,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      csrf_token TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      -- One-time value that ties an Instagram login callback to this session.
      oauth_state TEXT
    );

    -- A creator's linked Instagram professional account and listing choice.
    -- No Instagram password or access token is stored.
    CREATE TABLE IF NOT EXISTS creator_profiles (
      user_id         INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      ig_user_id      TEXT NOT NULL UNIQUE,
      ig_username     TEXT NOT NULL,
      ig_account_type TEXT,
      followers_count INTEGER,
      niche           TEXT,
      listed          INTEGER NOT NULL DEFAULT 0 CHECK (listed IN (0, 1)),
      connected_at    TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Migration for databases created before step 2.
  const sessionCols = db.prepare('PRAGMA table_info(sessions)').all().map((c) => c.name);
  if (!sessionCols.includes('oauth_state')) db.exec('ALTER TABLE sessions ADD COLUMN oauth_state TEXT');

  return db;
}

module.exports = { openDb };
