// A whole copy of the database every day, beside it. Copy the data folder
// somewhere else and the copies go along.

import * as sqlite from 'bun:sqlite';
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import type { Database } from './db.ts';
import { DATA } from './machine.ts';

const KEEP = 14;
const HOUR_MS = 60 * 60_000;

export function backUp(db: Database, folder = join(DATA, 'backups'), now = new Date()): string | null {
  const path = join(folder, `${now.toISOString().slice(0, 10)}.db`);
  mkdirSync(folder, { recursive: true });
  if (existsSync(path)) return null;
  db.query('VACUUM INTO ?').run(path);
  // Copies go to other places, and a key that costs money does not go along. What was there is written over.
  const copy = new sqlite.Database(path);
  try { copy.exec('PRAGMA journal_mode = DELETE; PRAGMA secure_delete = ON; DELETE FROM speech_keys;'); } finally { copy.close(); }
  for (const old of readdirSync(folder).filter((name) => /^\d{4}-\d\d-\d\d\.db$/u.test(name)).sort().slice(0, -KEEP)) rmSync(join(folder, old));
  return path;
}

export function backUpDaily(db: Database): void {
  const run = () => {
    try {
      backUp(db);
    } catch (error) {
      // A full disk should not take the editor down with it.
      console.error('Backup failed:', error);
    }
  };
  run();
  // Every hour, for a server that is off at midnight. One a day is kept.
  setInterval(run, HOUR_MS).unref();
}
