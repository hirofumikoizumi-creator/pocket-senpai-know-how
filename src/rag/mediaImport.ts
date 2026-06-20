import {
  OCRModule,
  SpeechToTextModule,
  type OCRDetection,
} from 'react-native-executorch';

import { OCR_MODEL, SPEECH_TO_TEXT_MODEL } from '@/config/models';

let speechToTextModule: SpeechToTextModule | null = null;
let ocrModule: OCRModule | null = null;

function normalizeProgress(onDownloadProgress: (progress: number) => void) {
  return (progress: number) => {
    onDownloadProgress(Math.max(0, Math.min(1, progress)));
  };
}

function sortOcrDetections(detections: OCRDetection[]): OCRDetection[] {
  return [...detections].sort((left, right) => {
    const lineDelta = left.bbox.y1 - right.bbox.y1;
    if (Math.abs(lineDelta) > 12) {
      return lineDelta;
    }
    return left.bbox.x1 - right.bbox.x1;
  });
}

export function mergeAudioBuffers(buffers: Float32Array[]): Float32Array {
  const sampleCount = buffers.reduce((total, buffer) => total + buffer.length, 0);
  const waveform = new Float32Array(sampleCount);
  let offset = 0;

  for (const buffer of buffers) {
    waveform.set(buffer, offset);
    offset += buffer.length;
  }

  return waveform;
}

export async function transcribeJapaneseSpeech(
  waveform: Float32Array,
  onDownloadProgress: (progress: number) => void = () => {}
): Promise<string> {
  if (waveform.length === 0) {
    throw new Error('音声が録音されていません。');
  }

  speechToTextModule = await SpeechToTextModule.fromModelName(
    SPEECH_TO_TEXT_MODEL,
    undefined,
    normalizeProgress(onDownloadProgress)
  );

  const result = await speechToTextModule.transcribe(waveform, {
    language: 'ja',
  });

  return result.text.trim();
}

export async function extractJapaneseTextFromImage(
  imageUri: string,
  onDownloadProgress: (progress: number) => void = () => {}
): Promise<string> {
  ocrModule = await OCRModule.fromModelName(
    OCR_MODEL,
    normalizeProgress(onDownloadProgress)
  );

  const detections = await ocrModule.forward(imageUri);
  return sortOcrDetections(detections)
    .map((detection) => detection.text.trim())
    .filter(Boolean)
    .join('\n');
}

export async function unloadPocketSenpaiMediaModels(): Promise<void> {
  await speechToTextModule?.delete();
  await ocrModule?.delete();
  speechToTextModule = null;
  ocrModule = null;
}
