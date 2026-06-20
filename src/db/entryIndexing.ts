import {
  createKnowHowEntry,
  deleteKnowHowEntry,
  updateKnowHowEntry,
} from '@/db/entries';
import type {
  CreateKnowHowEntryInput,
  KnowHowEntry,
  UpdateKnowHowEntryInput,
} from '@/db/types';
import {
  deleteKnowHowEntryChunks,
  indexKnowHowEntry,
  queryKnowHowChunks,
  resultHasEntryMetadata,
} from '@/rag/vectorStore';

export interface IndexedKnowHowEntryResult {
  entry: KnowHowEntry;
  chunkIds: string[];
}

export async function createAndIndexKnowHowEntry(
  input: CreateKnowHowEntryInput,
  onEmbeddingDownloadProgress: (progress: number) => void = () => {}
): Promise<IndexedKnowHowEntryResult> {
  const entry = await createKnowHowEntry(input);
  const chunkIds = await indexKnowHowEntry(entry, onEmbeddingDownloadProgress);
  return { entry, chunkIds };
}

export async function createEntryAndVerifyChunkLink(
  input: CreateKnowHowEntryInput,
  onEmbeddingDownloadProgress: (progress: number) => void = () => {}
): Promise<IndexedKnowHowEntryResult> {
  const result = await createAndIndexKnowHowEntry(input, onEmbeddingDownloadProgress);
  const retrievedChunks = await queryKnowHowChunks(result.entry.body, 3);
  const hasLinkedChunk = retrievedChunks.some((chunk) =>
    resultHasEntryMetadata(chunk, result.entry.id)
  );

  if (!hasLinkedChunk) {
    throw new Error('Indexed chunks were not retrievable with the source entry id.');
  }

  return result;
}

export async function updateAndReindexKnowHowEntry(
  id: string,
  input: UpdateKnowHowEntryInput,
  onEmbeddingDownloadProgress: (progress: number) => void = () => {}
): Promise<IndexedKnowHowEntryResult> {
  const entry = await updateKnowHowEntry(id, input);
  await deleteKnowHowEntryChunks(id);
  const chunkIds = await indexKnowHowEntry(entry, onEmbeddingDownloadProgress);
  return { entry, chunkIds };
}

export async function deleteEntryAndChunks(id: string): Promise<void> {
  await deleteKnowHowEntryChunks(id);
  await deleteKnowHowEntry(id);
}
