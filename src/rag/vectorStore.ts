import { OPSQLiteVectorStore } from '@react-native-rag/op-sqlite';
import {
  RAG,
  RecursiveCharacterTextSplitter,
  type LLM,
  type Message,
  type QueryResult,
} from 'react-native-rag';

import type { EntryChunkMetadata, KnowHowEntry } from '@/db/types';
import { getOrCreatePocketSenpaiEmbeddings } from '@/rag/modelBootstrap';

const VECTOR_STORE_NAME = 'pocket-senpai-vectors.db';
const CHUNK_SIZE = 500;
const CHUNK_OVERLAP = 100;

let vectorStoreSingleton: OPSQLiteVectorStore | null = null;
let ingestionRagSingleton: RAG | null = null;
let loadPromise: Promise<OPSQLiteVectorStore> | null = null;

const ingestionOnlyLLM: LLM = {
  async load() {
    return ingestionOnlyLLM;
  },
  async unload() {},
  async generate(_messages: Message[], _callback: (token: string) => void) {
    throw new Error('Ingestion RAG does not generate answers.');
  },
  async interrupt() {},
};

function createEntryChunkMetadata(
  entry: KnowHowEntry,
  chunkIndex: number
): EntryChunkMetadata {
  return {
    entryId: entry.id,
    title: entry.title,
    sourceType: entry.sourceType,
    chunkIndex,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
  };
}

function isEntryChunkMetadata(metadata: unknown): metadata is EntryChunkMetadata {
  if (!metadata || typeof metadata !== 'object') {
    return false;
  }

  const candidate = metadata as Partial<EntryChunkMetadata>;
  return (
    typeof candidate.entryId === 'string' &&
    typeof candidate.title === 'string' &&
    typeof candidate.sourceType === 'string' &&
    typeof candidate.chunkIndex === 'number'
  );
}

export function getEntryChunkMetadata(
  result: QueryResult
): EntryChunkMetadata | null {
  return isEntryChunkMetadata(result.metadata) ? result.metadata : null;
}

export async function loadPocketSenpaiVectorStore(
  onEmbeddingDownloadProgress: (progress: number) => void = () => {}
): Promise<OPSQLiteVectorStore> {
  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = (async () => {
    vectorStoreSingleton =
      vectorStoreSingleton ??
      new OPSQLiteVectorStore({
        name: VECTOR_STORE_NAME,
        embeddings: getOrCreatePocketSenpaiEmbeddings(onEmbeddingDownloadProgress),
      });

    await vectorStoreSingleton.load();
    return vectorStoreSingleton;
  })().finally(() => {
    loadPromise = null;
  });

  return loadPromise;
}

export async function unloadPocketSenpaiVectorStore(): Promise<void> {
  await vectorStoreSingleton?.unload();
  vectorStoreSingleton = null;
  ingestionRagSingleton = null;
}

export async function indexKnowHowEntry(
  entry: KnowHowEntry,
  onEmbeddingDownloadProgress: (progress: number) => void = () => {}
): Promise<string[]> {
  const vectorStore = await loadPocketSenpaiVectorStore(onEmbeddingDownloadProgress);
  ingestionRagSingleton =
    ingestionRagSingleton ??
    new RAG({ vectorStore, llm: ingestionOnlyLLM });
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: CHUNK_SIZE,
    chunkOverlap: CHUNK_OVERLAP,
  });

  return ingestionRagSingleton.splitAddDocument({
    document: entry.body,
    textSplitter: splitter,
    metadataGenerator: (chunks) =>
      chunks.map((_chunk, index) => createEntryChunkMetadata(entry, index)),
  });
}

export async function deleteKnowHowEntryChunks(entryId: string): Promise<void> {
  const vectorStore = await loadPocketSenpaiVectorStore();
  await vectorStore.delete({
    predicate: (value) =>
      isEntryChunkMetadata(value.metadata) && value.metadata.entryId === entryId,
  });
}

export async function queryKnowHowChunks(
  queryText: string,
  nResults = 3
): Promise<QueryResult[]> {
  const vectorStore = await loadPocketSenpaiVectorStore();
  return vectorStore.query({ queryText, nResults });
}

export function resultHasEntryMetadata(
  result: QueryResult,
  entryId: string
): boolean {
  return isEntryChunkMetadata(result.metadata) && result.metadata.entryId === entryId;
}
