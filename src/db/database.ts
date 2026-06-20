import { open, type DB } from '@op-engineering/op-sqlite';

const DATABASE_NAME = 'pocket-senpai.db';

let database: DB | null = null;
let initializePromise: Promise<void> | null = null;

export function getPocketSenpaiDatabase(): DB {
  database = database ?? open({ name: DATABASE_NAME });
  return database;
}

export async function initializePocketSenpaiDatabase(): Promise<void> {
  if (initializePromise) {
    return initializePromise;
  }

  initializePromise = (async () => {
    const db = getPocketSenpaiDatabase();
    await db.execute(`
      CREATE TABLE IF NOT EXISTS know_how_entries (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        source_type TEXT NOT NULL CHECK (source_type IN ('text', 'voice', 'photo')),
        tags_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_know_how_entries_updated_at
        ON know_how_entries(updated_at DESC);

      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);
  })();

  return initializePromise;
}

export async function closePocketSenpaiDatabase(): Promise<void> {
  await database?.closeAsync();
  database = null;
  initializePromise = null;
}
