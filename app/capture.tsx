import { Link } from 'expo-router';
import {
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioStream,
} from 'expo-audio';
import {
  launchImageLibraryAsync,
  requestMediaLibraryPermissionsAsync,
} from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  canCreateEntry,
  FREE_ENTRY_LIMIT,
  useEntitlement,
} from '@/config/entitlement';
import { createAndIndexKnowHowEntry } from '@/db/entryIndexing';
import { countKnowHowEntries, listKnowHowEntries } from '@/db/entries';
import type { KnowHowEntry, KnowHowSourceType } from '@/db/types';
import {
  extractJapaneseTextFromImage,
  mergeAudioBuffers,
  transcribeJapaneseSpeech,
  unloadPocketSenpaiMediaModels,
} from '@/rag/mediaImport';
import { hasDownloadedRequiredModels } from '@/rag/modelBootstrap';
import { unloadPocketSenpaiVectorStore } from '@/rag/vectorStore';

type SaveState = 'idle' | 'saving' | 'success' | 'error';
type MediaState = 'idle' | 'recording' | 'transcribing' | 'ocr' | 'error';

function toErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return '保存に失敗しました。';
}

export default function CaptureScreen() {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [entries, setEntries] = useState<KnowHowEntry[]>([]);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [mediaState, setMediaState] = useState<MediaState>('idle');
  const [message, setMessage] = useState('');
  const [mediaMessage, setMediaMessage] = useState('');
  const [embeddingProgress, setEmbeddingProgress] = useState(0);
  const [mediaProgress, setMediaProgress] = useState(0);
  const [sourceType, setSourceType] = useState<KnowHowSourceType>('text');
  const { entitlement } = useEntitlement();
  const audioBuffersRef = useRef<Float32Array[]>([]);
  const audioSampleRateRef = useRef(16000);
  const audioStream = useAudioStream({
    channels: 1,
    encoding: 'float32',
    onBuffer: (buffer) => {
      audioSampleRateRef.current = buffer.sampleRate;
      audioBuffersRef.current.push(new Float32Array(buffer.data));
    },
    sampleRate: 16000,
  });

  async function refreshEntries() {
    setEntries(await listKnowHowEntries());
  }

  useEffect(() => {
    let isMounted = true;

    listKnowHowEntries().then((nextEntries) => {
      if (isMounted) {
        setEntries(nextEntries);
      }
    });

    return () => {
      isMounted = false;
      if (audioStream.isStreaming) {
        audioStream.stream.stop();
      }
      void unloadPocketSenpaiMediaModels();
      void unloadPocketSenpaiVectorStore();
    };
  }, [audioStream.isStreaming, audioStream.stream]);

  async function handleStartRecording() {
    setMediaState('recording');
    setMediaMessage('録音しています。');
    setMediaProgress(0);
    audioBuffersRef.current = [];

    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        throw new Error('マイクの権限が必要です。');
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await audioStream.stream.start();
    } catch (error: unknown) {
      setMediaState('error');
      setMediaMessage(toErrorMessage(error));
    }
  }

  async function handleStopRecordingAndTranscribe() {
    setMediaState('transcribing');
    setMediaMessage('端末内 Whisper で文字起こししています。');
    setMediaProgress(0);
    audioStream.stream.stop();

    try {
      if (audioSampleRateRef.current !== 16000) {
        throw new Error('16kHz の音声ストリームを取得できませんでした。');
      }

      const waveform = mergeAudioBuffers(audioBuffersRef.current);
      const transcription = await transcribeJapaneseSpeech(waveform, setMediaProgress);
      if (!transcription) {
        throw new Error('文字起こし結果が空でした。');
      }

      setSourceType('voice');
      setTitle((current) => current || '音声メモ');
      setBody((current) => (current ? `${current}\n${transcription}` : transcription));
      setMediaProgress(1);
      setMediaState('idle');
      setMediaMessage('音声を本文に追加しました。');
    } catch (error: unknown) {
      setMediaState('error');
      setMediaMessage(toErrorMessage(error));
    } finally {
      void setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
      audioBuffersRef.current = [];
      await unloadPocketSenpaiMediaModels();
    }
  }

  async function handleImportPhotoText() {
    setMediaState('ocr');
    setMediaMessage('写真から端末内 OCR で文字を読み取っています。');
    setMediaProgress(0);

    try {
      const permission = await requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        throw new Error('写真ライブラリの権限が必要です。');
      }

      const result = await launchImageLibraryAsync({
        allowsEditing: false,
        allowsMultipleSelection: false,
        mediaTypes: ['images'],
        quality: 1,
      });

      if (result.canceled) {
        setMediaState('idle');
        setMediaMessage('');
        return;
      }

      const imageUri = result.assets[0]?.uri;
      if (!imageUri) {
        throw new Error('画像を読み込めませんでした。');
      }

      const extractedText = await extractJapaneseTextFromImage(imageUri, setMediaProgress);
      if (!extractedText) {
        throw new Error('画像内の文字を読み取れませんでした。');
      }

      setSourceType('photo');
      setTitle((current) => current || '写真メモ');
      setBody((current) => (current ? `${current}\n${extractedText}` : extractedText));
      setMediaProgress(1);
      setMediaState('idle');
      setMediaMessage('写真の文字を本文に追加しました。');
    } catch (error: unknown) {
      setMediaState('error');
      setMediaMessage(toErrorMessage(error));
    } finally {
      await unloadPocketSenpaiMediaModels();
    }
  }

  async function handleSave() {
    const trimmedTitle = title.trim();
    const trimmedBody = body.trim();

    if (!trimmedTitle || !trimmedBody) {
      setSaveState('error');
      setMessage('タイトルと本文を入力してください。');
      return;
    }

    setSaveState('saving');
    setMessage('保存してインデックスを作成しています。');
    setEmbeddingProgress(0);

    try {
      const entryCount = await countKnowHowEntries();
      if (!canCreateEntry(entitlement, entryCount)) {
        Alert.alert(
          '無料枠の上限です',
          `free プランでは ${FREE_ENTRY_LIMIT} 件まで記録できます。設定画面のデバッグ切替で pro にすると上限なしで保存できます。`,
          [{ text: 'OK' }]
        );
        throw new Error('無料枠の上限に達しています。質問と出典表示は引き続き使えます。');
      }

      const modelsReady = await hasDownloadedRequiredModels();
      if (!modelsReady) {
        throw new Error('先にホーム画面でモデルを準備してください。');
      }

      const result = await createAndIndexKnowHowEntry(
        {
          title: trimmedTitle,
          body: trimmedBody,
          sourceType,
        },
        setEmbeddingProgress
      );

      setTitle('');
      setBody('');
      setSourceType('text');
      setEmbeddingProgress(1);
      setSaveState('success');
      setMessage(`${result.chunkIds.length}件のチャンクを保存しました。`);
      await refreshEntries();
    } catch (error: unknown) {
      setSaveState('error');
      setMessage(toErrorMessage(error));
    }
  }

  const isSaving = saveState === 'saving';
  const isMediaBusy =
    mediaState === 'recording' ||
    mediaState === 'transcribing' ||
    mediaState === 'ocr';
  const canSave =
    !isSaving && !isMediaBusy && title.trim().length > 0 && body.trim().length > 0;
  const progressPercent = Math.round(embeddingProgress * 100);
  const mediaProgressPercent = Math.round(mediaProgress * 100);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.screen}
    >
      <View style={styles.header}>
        <Link href="/" asChild>
          <Pressable accessibilityRole="button" style={styles.backButton}>
            <Text style={styles.backButtonText}>戻る</Text>
          </Pressable>
        </Link>
        <Text style={styles.headerTitle}>記録</Text>
      </View>

      <FlatList
        ListHeaderComponent={
          <View style={styles.form}>
            <Text style={styles.title}>ノウハウを追加</Text>
            <Text style={styles.limitText}>
              現在のプラン: {entitlement} / free は {FREE_ENTRY_LIMIT} 件まで
            </Text>
            <View style={styles.mediaPanel}>
              <Text style={styles.mediaTitle}>音声・写真から追加</Text>
              <View style={styles.mediaButtonRow}>
                <Pressable
                  accessibilityRole="button"
                  disabled={isSaving || isMediaBusy}
                  onPress={handleStartRecording}
                  style={({ pressed }) => [
                    styles.mediaButton,
                    (isSaving || isMediaBusy || pressed) && styles.disabledButton,
                  ]}
                >
                  <Text style={styles.mediaButtonText}>録音開始</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={mediaState !== 'recording'}
                  onPress={handleStopRecordingAndTranscribe}
                  style={({ pressed }) => [
                    styles.mediaButton,
                    styles.mediaPrimaryButton,
                    (mediaState !== 'recording' || pressed) && styles.disabledButton,
                  ]}
                >
                  <Text style={styles.mediaPrimaryButtonText}>停止して文字起こし</Text>
                </Pressable>
              </View>
              <Pressable
                accessibilityRole="button"
                disabled={isSaving || isMediaBusy}
                onPress={handleImportPhotoText}
                style={({ pressed }) => [
                  styles.photoButton,
                  (isSaving || isMediaBusy || pressed) && styles.disabledButton,
                ]}
              >
                <Text style={styles.photoButtonText}>写真から文字を追加</Text>
              </Pressable>
              {mediaState === 'transcribing' || mediaState === 'ocr' ? (
                <View style={styles.progressTrack}>
                  <View
                    style={[styles.progressFill, { width: `${mediaProgressPercent}%` }]}
                  />
                </View>
              ) : null}
              {mediaMessage ? (
                <Text
                  style={[
                    styles.message,
                    mediaState === 'error' ? styles.errorMessage : styles.successMessage,
                  ]}
                >
                  {mediaMessage}
                </Text>
              ) : null}
            </View>
            <TextInput
              editable={!isSaving && !isMediaBusy}
              onChangeText={setTitle}
              placeholder="タイトル"
              placeholderTextColor="#7A8580"
              style={styles.input}
              value={title}
            />
            <TextInput
              editable={!isSaving && !isMediaBusy}
              multiline
              onChangeText={setBody}
              placeholder="本文"
              placeholderTextColor="#7A8580"
              style={[styles.input, styles.bodyInput]}
              textAlignVertical="top"
              value={body}
            />

            <Pressable
              accessibilityRole="button"
              disabled={!canSave}
              onPress={handleSave}
              style={({ pressed }) => [
                styles.saveButton,
                (!canSave || pressed) && styles.disabledButton,
              ]}
            >
              {isSaving ? <ActivityIndicator color="#FFFFFF" /> : null}
              <Text style={styles.saveButtonText}>保存してインデックス</Text>
            </Pressable>

            {isSaving ? (
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
              </View>
            ) : null}

            {message ? (
              <Text
                style={[
                  styles.message,
                  saveState === 'error' ? styles.errorMessage : styles.successMessage,
                ]}
              >
                {message}
              </Text>
            ) : null}

            <Text style={styles.sectionTitle}>保存済み</Text>
          </View>
        }
        contentContainerStyle={styles.listContent}
        data={entries}
        keyExtractor={(entry) => entry.id}
        ListEmptyComponent={
          <Text style={styles.emptyText}>まだ記録はありません。</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.entryRow}>
            <Text style={styles.entryTitle}>{item.title}</Text>
            <Text numberOfLines={2} style={styles.entryBody}>
              {item.body}
            </Text>
          </View>
        )}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: '#F8FAF7',
    flex: 1,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 56,
    paddingBottom: 12,
  },
  backButton: {
    alignItems: 'center',
    borderColor: '#C8D5CE',
    borderRadius: 8,
    borderWidth: 1,
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  backButtonText: {
    color: '#426B5A',
    fontSize: 14,
    fontWeight: '700',
  },
  headerTitle: {
    color: '#17231D',
    fontSize: 20,
    fontWeight: '800',
  },
  listContent: {
    padding: 20,
    paddingTop: 8,
  },
  form: {
    gap: 12,
  },
  title: {
    color: '#17231D',
    fontSize: 26,
    fontWeight: '800',
    marginBottom: 4,
  },
  limitText: {
    color: '#59645F',
    fontSize: 13,
    lineHeight: 18,
  },
  mediaPanel: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D6E1DB',
    borderRadius: 8,
    borderWidth: 1,
    gap: 10,
    padding: 12,
  },
  mediaTitle: {
    color: '#17231D',
    fontSize: 15,
    fontWeight: '800',
  },
  mediaButtonRow: {
    flexDirection: 'row',
    gap: 8,
  },
  mediaButton: {
    alignItems: 'center',
    borderColor: '#426B5A',
    borderRadius: 8,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 42,
    paddingHorizontal: 10,
  },
  mediaPrimaryButton: {
    backgroundColor: '#426B5A',
  },
  mediaButtonText: {
    color: '#426B5A',
    fontSize: 14,
    fontWeight: '800',
  },
  mediaPrimaryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  photoButton: {
    alignItems: 'center',
    backgroundColor: '#17231D',
    borderRadius: 8,
    justifyContent: 'center',
    minHeight: 42,
    paddingHorizontal: 12,
  },
  photoButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D6E1DB',
    borderRadius: 8,
    borderWidth: 1,
    color: '#17231D',
    fontSize: 16,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  bodyInput: {
    minHeight: 180,
  },
  saveButton: {
    alignItems: 'center',
    backgroundColor: '#426B5A',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 16,
  },
  disabledButton: {
    opacity: 0.5,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  progressTrack: {
    backgroundColor: '#E2E9E5',
    borderRadius: 6,
    height: 10,
    overflow: 'hidden',
  },
  progressFill: {
    backgroundColor: '#426B5A',
    height: '100%',
  },
  message: {
    borderRadius: 8,
    fontSize: 14,
    lineHeight: 20,
    padding: 12,
  },
  errorMessage: {
    backgroundColor: '#FBE9E7',
    color: '#A33D36',
  },
  successMessage: {
    backgroundColor: '#E8F2EC',
    color: '#255742',
  },
  sectionTitle: {
    color: '#17231D',
    fontSize: 18,
    fontWeight: '800',
    marginTop: 20,
  },
  emptyText: {
    color: '#59645F',
    fontSize: 15,
    paddingVertical: 18,
  },
  entryRow: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D6E1DB',
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 10,
    padding: 14,
  },
  entryTitle: {
    color: '#17231D',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 6,
  },
  entryBody: {
    color: '#46534D',
    fontSize: 14,
    lineHeight: 20,
  },
});
