import { ExecuTorchEmbeddings, ExecuTorchLLM } from '@react-native-rag/executorch';
import type { Message } from 'react-native-rag';
import { ExpoResourceFetcher } from 'react-native-executorch-expo-resource-fetcher';

import {
  EMBEDDINGS_MODEL,
  LLM_MODEL,
  MAX_GENERATION_TOKENS,
  REQUIRED_MODEL_SOURCES,
} from '@/config/models';
import { initializeExecutorchRuntime } from '@/rag/executorchRuntime';

export type ModelLoadPhase = 'idle' | 'checking' | 'embeddings' | 'llm' | 'ready';

export interface ModelLoadProgress {
  phase: ModelLoadPhase;
  progress: number;
}

let embeddingsSingleton: ExecuTorchEmbeddings | null = null;
let llmSingleton: ExecuTorchLLM | null = null;
let loadPromise: Promise<void> | null = null;

const DEBUG_PROMPT: Message[] = [
  {
    role: 'system',
    content:
      'あなたは端末内で動く短い日本語応答のテスト係です。事実を作らず、1文だけで答えてください。',
  },
  {
    role: 'user',
    content: 'モデルの準備ができたことを、短い日本語で知らせてください。',
  },
];

function filenameFromRemoteSource(source: string): string {
  const sourceWithoutProtocol = source.replace(/^https?:\/\//, '');
  const sourceWithoutHash = sourceWithoutProtocol.split('#')[0] ?? sourceWithoutProtocol;
  return sourceWithoutHash.replace(/[^a-zA-Z0-9._-]/g, '_');
}

function isRequiredSourceDownloaded(source: string, downloadedFiles: string[]): boolean {
  const expectedFilename = filenameFromRemoteSource(source);
  return downloadedFiles.some((filePath) => filePath.endsWith(expectedFilename));
}

function toErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return '不明なエラーが発生しました。';
}

export async function hasDownloadedRequiredModels(): Promise<boolean> {
  try {
    const downloadedFiles = await ExpoResourceFetcher.listDownloadedFiles();
    return REQUIRED_MODEL_SOURCES.every((source) =>
      isRequiredSourceDownloaded(source, downloadedFiles)
    );
  } catch {
    return false;
  }
}

export function getOrCreatePocketSenpaiEmbeddings(
  onDownloadProgress: (progress: number) => void = () => {}
): ExecuTorchEmbeddings {
  embeddingsSingleton =
    embeddingsSingleton ??
    new ExecuTorchEmbeddings({
      modelSource: EMBEDDINGS_MODEL.modelSource,
      tokenizerSource: EMBEDDINGS_MODEL.tokenizerSource,
      onDownloadProgress,
    });

  return embeddingsSingleton;
}

export function getOrCreatePocketSenpaiLLM(
  onDownloadProgress: (progress: number) => void = () => {}
): ExecuTorchLLM {
  llmSingleton =
    llmSingleton ??
    new ExecuTorchLLM({
      modelSource: LLM_MODEL.modelSource,
      tokenizerSource: LLM_MODEL.tokenizerSource,
      tokenizerConfigSource: LLM_MODEL.tokenizerConfigSource,
      onDownloadProgress,
      chatConfig: {
        initialMessageHistory: [],
        systemPrompt:
          'あなたはポケット先輩です。提供された社内ノウハウだけを根拠に、短く答えてください。',
      },
    });

  return llmSingleton;
}

export async function loadPocketSenpaiModels(
  onProgress: (progress: ModelLoadProgress) => void
): Promise<void> {
  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = (async () => {
    initializeExecutorchRuntime();
    onProgress({ phase: 'checking', progress: 0 });

    embeddingsSingleton = getOrCreatePocketSenpaiEmbeddings((progress) => {
      onProgress({ phase: 'embeddings', progress });
    });

    await embeddingsSingleton.load();
    onProgress({ phase: 'embeddings', progress: 1 });

    llmSingleton = getOrCreatePocketSenpaiLLM((progress) => {
      onProgress({ phase: 'llm', progress });
    });

    await llmSingleton.load();
    onProgress({ phase: 'ready', progress: 1 });
  })().finally(() => {
    loadPromise = null;
  });

  return loadPromise;
}

export async function generateModelSetupDebugResponse(
  onToken: (token: string) => void
): Promise<string> {
  if (!llmSingleton) {
    throw new Error('LLM is not loaded.');
  }

  const response = await llmSingleton.generate(DEBUG_PROMPT, onToken);
  const tokens = response.split(/\s+/).filter(Boolean);
  if (tokens.length > MAX_GENERATION_TOKENS) {
    return tokens.slice(0, MAX_GENERATION_TOKENS).join(' ');
  }
  return response;
}

export async function interruptPocketSenpaiGeneration(): Promise<void> {
  await llmSingleton?.interrupt();
}

export async function unloadPocketSenpaiModels(): Promise<void> {
  await interruptPocketSenpaiGeneration();
  await llmSingleton?.unload();
  await embeddingsSingleton?.unload();
  llmSingleton = null;
  embeddingsSingleton = null;
}

export function getModelSetupErrorMessage(error: unknown): string {
  return toErrorMessage(error);
}
