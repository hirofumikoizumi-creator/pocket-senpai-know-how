import {
  ALL_MINILM_L6_V2,
  LLAMA3_2_1B_QLORA,
  OCR_JAPANESE,
  WHISPER_TINY,
} from 'react-native-executorch';

export const EMBEDDINGS_MODEL = ALL_MINILM_L6_V2;
export const LLM_MODEL = LLAMA3_2_1B_QLORA;
export const SPEECH_TO_TEXT_MODEL = WHISPER_TINY;
export const OCR_MODEL = OCR_JAPANESE;

export const REQUIRED_MODEL_SOURCES = [
  EMBEDDINGS_MODEL.modelSource,
  EMBEDDINGS_MODEL.tokenizerSource,
  LLM_MODEL.modelSource,
  LLM_MODEL.tokenizerSource,
  LLM_MODEL.tokenizerConfigSource,
] as const;

export const MAX_GENERATION_TOKENS = 256;
