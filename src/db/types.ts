export type KnowHowSourceType = 'text' | 'voice' | 'photo';

export interface KnowHowEntry {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  tags: string[];
  sourceType: KnowHowSourceType;
}

export interface CreateKnowHowEntryInput {
  title: string;
  body: string;
  tags?: string[];
  sourceType?: KnowHowSourceType;
}

export interface UpdateKnowHowEntryInput {
  title?: string;
  body?: string;
  tags?: string[];
  sourceType?: KnowHowSourceType;
}

export interface EntryChunkMetadata {
  entryId: string;
  title: string;
  sourceType: KnowHowSourceType;
  chunkIndex: number;
  createdAt: string;
  updatedAt: string;
}
