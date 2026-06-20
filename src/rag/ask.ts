import type { Message, QueryResult } from 'react-native-rag';

import { getKnowHowEntry } from '@/db/entries';
import type { KnowHowEntry } from '@/db/types';
import { MAX_GENERATION_TOKENS } from '@/config/models';
import {
  getModelSetupErrorMessage,
  getOrCreatePocketSenpaiLLM,
  hasDownloadedRequiredModels,
  interruptPocketSenpaiGeneration,
} from '@/rag/modelBootstrap';
import { buildGroundedUserPrompt, GROUNDING_SYSTEM_PROMPT } from '@/rag/groundingPrompt';
import { getEntryChunkMetadata, queryKnowHowChunks } from '@/rag/vectorStore';

export interface GroundedAnswerSource {
  entry: KnowHowEntry;
  chunk: QueryResult;
}

export interface GroundedAnswerResult {
  answer: string;
  sources: GroundedAnswerSource[];
}

function uniqueEntryIds(chunks: QueryResult[]): string[] {
  const ids = new Set<string>();
  for (const chunk of chunks) {
    const metadata = getEntryChunkMetadata(chunk);
    if (metadata) {
      ids.add(metadata.entryId);
    }
  }
  return [...ids];
}

async function loadSources(chunks: QueryResult[]): Promise<GroundedAnswerSource[]> {
  const entries = await Promise.all(
    uniqueEntryIds(chunks).map(async (entryId) => getKnowHowEntry(entryId))
  );

  return chunks.flatMap((chunk) => {
    const metadata = getEntryChunkMetadata(chunk);
    if (!metadata) {
      return [];
    }

    const entry = entries.find((candidate) => candidate?.id === metadata.entryId);
    return entry ? [{ entry, chunk }] : [];
  });
}

export async function askPocketSenpai(
  question: string,
  onToken: (token: string) => void
): Promise<GroundedAnswerResult> {
  const trimmedQuestion = question.trim();
  if (!trimmedQuestion) {
    throw new Error('質問を入力してください。');
  }

  const modelsReady = await hasDownloadedRequiredModels();
  if (!modelsReady) {
    throw new Error('先にホーム画面でモデルを準備してください。');
  }

  const retrievedChunks = await queryKnowHowChunks(trimmedQuestion, 3);
  const sources = await loadSources(retrievedChunks);

  if (retrievedChunks.length === 0 || sources.length === 0) {
    const notFound = '記録にありません';
    onToken(notFound);
    return { answer: notFound, sources: [] };
  }

  const llm = getOrCreatePocketSenpaiLLM();
  await llm.load();

  let generatedTokenCount = 0;
  const messages: Message[] = [
    { role: 'system', content: GROUNDING_SYSTEM_PROMPT },
    {
      role: 'user',
      content: buildGroundedUserPrompt(
        trimmedQuestion,
        retrievedChunks.map((chunk) => chunk.document ?? '')
      ),
    },
  ];

  try {
    const answer = await llm.generate(messages, (token) => {
      generatedTokenCount += 1;
      if (generatedTokenCount <= MAX_GENERATION_TOKENS) {
        onToken(token);
      }
      if (generatedTokenCount >= MAX_GENERATION_TOKENS) {
        void interruptPocketSenpaiGeneration();
      }
    });

    return {
      answer: answer.trim() || '記録にありません',
      sources,
    };
  } catch (error: unknown) {
    throw new Error(getModelSetupErrorMessage(error));
  }
}
