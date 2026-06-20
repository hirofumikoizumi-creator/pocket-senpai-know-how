import type { Scalar } from '@op-engineering/op-sqlite';
import { uuidv4 } from 'react-native-rag';

import {
  getPocketSenpaiDatabase,
  initializePocketSenpaiDatabase,
} from '@/db/database';
import type {
  CreateKnowHowEntryInput,
  KnowHowEntry,
  KnowHowSourceType,
  UpdateKnowHowEntryInput,
} from '@/db/types';

type EntryRow = Record<string, Scalar>;

function requireString(row: EntryRow, key: string): string {
  const value = row[key];
  if (typeof value !== 'string') {
    throw new Error(`Invalid know-how entry row: ${key} is not a string.`);
  }
  return value;
}

function parseTags(tagsJson: string): string[] {
  const parsed: unknown = JSON.parse(tagsJson);
  if (!Array.isArray(parsed)) {
    return [];
  }
  return parsed.filter((tag): tag is string => typeof tag === 'string');
}

function rowToEntry(row: EntryRow): KnowHowEntry {
  return {
    id: requireString(row, 'id'),
    title: requireString(row, 'title'),
    body: requireString(row, 'body'),
    sourceType: requireString(row, 'source_type') as KnowHowSourceType,
    tags: parseTags(requireString(row, 'tags_json')),
    createdAt: requireString(row, 'created_at'),
    updatedAt: requireString(row, 'updated_at'),
  };
}

function normalizeTags(tags: string[] | undefined): string[] {
  return [...new Set((tags ?? []).map((tag) => tag.trim()).filter(Boolean))];
}

export async function createKnowHowEntry(
  input: CreateKnowHowEntryInput
): Promise<KnowHowEntry> {
  await initializePocketSenpaiDatabase();

  const now = new Date().toISOString();
  const entry: KnowHowEntry = {
    id: uuidv4(),
    title: input.title.trim(),
    body: input.body.trim(),
    sourceType: input.sourceType ?? 'text',
    tags: normalizeTags(input.tags),
    createdAt: now,
    updatedAt: now,
  };

  if (!entry.title || !entry.body) {
    throw new Error('Title and body are required.');
  }

  await getPocketSenpaiDatabase().execute(
    `INSERT INTO know_how_entries
      (id, title, body, source_type, tags_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      entry.id,
      entry.title,
      entry.body,
      entry.sourceType,
      JSON.stringify(entry.tags),
      entry.createdAt,
      entry.updatedAt,
    ]
  );

  return entry;
}

export async function listKnowHowEntries(): Promise<KnowHowEntry[]> {
  await initializePocketSenpaiDatabase();

  const result = await getPocketSenpaiDatabase().execute(
    `SELECT id, title, body, source_type, tags_json, created_at, updated_at
     FROM know_how_entries
     ORDER BY updated_at DESC`
  );

  return result.rows.map(rowToEntry);
}

export async function countKnowHowEntries(): Promise<number> {
  await initializePocketSenpaiDatabase();

  const result = await getPocketSenpaiDatabase().execute(
    'SELECT COUNT(*) AS entry_count FROM know_how_entries'
  );
  const count = result.rows[0]?.entry_count;

  if (typeof count === 'number') {
    return count;
  }
  if (typeof count === 'string') {
    return Number(count);
  }

  return 0;
}

export async function getKnowHowEntry(id: string): Promise<KnowHowEntry | null> {
  await initializePocketSenpaiDatabase();

  const result = await getPocketSenpaiDatabase().execute(
    `SELECT id, title, body, source_type, tags_json, created_at, updated_at
     FROM know_how_entries
     WHERE id = ?
     LIMIT 1`,
    [id]
  );

  const [row] = result.rows;
  return row ? rowToEntry(row) : null;
}

export async function updateKnowHowEntry(
  id: string,
  input: UpdateKnowHowEntryInput
): Promise<KnowHowEntry> {
  const current = await getKnowHowEntry(id);
  if (!current) {
    throw new Error(`Know-how entry not found: ${id}`);
  }

  const updated: KnowHowEntry = {
    ...current,
    title: input.title?.trim() ?? current.title,
    body: input.body?.trim() ?? current.body,
    tags: input.tags ? normalizeTags(input.tags) : current.tags,
    sourceType: input.sourceType ?? current.sourceType,
    updatedAt: new Date().toISOString(),
  };

  if (!updated.title || !updated.body) {
    throw new Error('Title and body are required.');
  }

  await getPocketSenpaiDatabase().execute(
    `UPDATE know_how_entries
     SET title = ?, body = ?, source_type = ?, tags_json = ?, updated_at = ?
     WHERE id = ?`,
    [
      updated.title,
      updated.body,
      updated.sourceType,
      JSON.stringify(updated.tags),
      updated.updatedAt,
      updated.id,
    ]
  );

  return updated;
}

export async function deleteKnowHowEntry(id: string): Promise<void> {
  await initializePocketSenpaiDatabase();
  await getPocketSenpaiDatabase().execute('DELETE FROM know_how_entries WHERE id = ?', [
    id,
  ]);
}
