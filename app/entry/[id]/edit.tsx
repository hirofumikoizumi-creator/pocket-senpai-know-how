import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { updateAndReindexKnowHowEntry } from '@/db/entryIndexing';
import { getKnowHowEntry } from '@/db/entries';
import type { KnowHowEntry } from '@/db/types';
import { hasDownloadedRequiredModels } from '@/rag/modelBootstrap';
import { unloadPocketSenpaiVectorStore } from '@/rag/vectorStore';

type EditState = 'loading' | 'idle' | 'saving' | 'success' | 'error';

function toErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return '保存に失敗しました。';
}

function parseTagsInput(value: string): string[] {
  return [...new Set(value.split(',').map((tag) => tag.trim()).filter(Boolean))];
}

export default function EntryEditScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [entry, setEntry] = useState<KnowHowEntry | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [editState, setEditState] = useState<EditState>('loading');
  const [message, setMessage] = useState('');
  const [embeddingProgress, setEmbeddingProgress] = useState(0);

  useEffect(() => {
    let isMounted = true;

    Promise.resolve(id ? getKnowHowEntry(id) : null)
      .then((nextEntry) => {
        if (!isMounted) {
          return;
        }

        if (!nextEntry) {
          setMessage('記録が見つかりません。');
          setEditState('error');
          return;
        }

        setEntry(nextEntry);
        setTitle(nextEntry.title);
        setBody(nextEntry.body);
        setTagsInput(nextEntry.tags.join(', '));
        setEditState('idle');
      })
      .catch((error: unknown) => {
        if (!isMounted) {
          return;
        }
        setMessage(toErrorMessage(error));
        setEditState('error');
      });

    return () => {
      isMounted = false;
      void unloadPocketSenpaiVectorStore();
    };
  }, [id]);

  async function handleSave() {
    if (!id || !entry) {
      return;
    }

    const trimmedTitle = title.trim();
    const trimmedBody = body.trim();

    if (!trimmedTitle || !trimmedBody) {
      setEditState('error');
      setMessage('タイトルと本文を入力してください。');
      return;
    }

    setEditState('saving');
    setMessage('更新して検索インデックスを作り直しています。');
    setEmbeddingProgress(0);

    try {
      const modelsReady = await hasDownloadedRequiredModels();
      if (!modelsReady) {
        throw new Error('先にホーム画面でモデルを準備してください。');
      }

      const result = await updateAndReindexKnowHowEntry(
        id,
        {
          title: trimmedTitle,
          body: trimmedBody,
          tags: parseTagsInput(tagsInput),
        },
        setEmbeddingProgress
      );

      setEntry(result.entry);
      setEmbeddingProgress(1);
      setEditState('success');
      setMessage(`${result.chunkIds.length}件のチャンクを更新しました。`);
      router.replace('/library');
    } catch (error: unknown) {
      setEditState('error');
      setMessage(toErrorMessage(error));
    }
  }

  const isSaving = editState === 'saving';
  const canSave = !isSaving && title.trim().length > 0 && body.trim().length > 0;
  const progressPercent = Math.round(embeddingProgress * 100);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.screen}
    >
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Link href="/library" asChild>
            <Pressable accessibilityRole="button" style={styles.backButton}>
              <Text style={styles.backButtonText}>戻る</Text>
            </Pressable>
          </Link>
          <Text style={styles.headerTitle}>編集</Text>
          {editState === 'loading' || isSaving ? (
            <ActivityIndicator color="#426B5A" />
          ) : null}
        </View>

        <View style={styles.form}>
          <TextInput
            editable={!isSaving && Boolean(entry)}
            onChangeText={setTitle}
            placeholder="タイトル"
            placeholderTextColor="#7A8580"
            style={styles.input}
            value={title}
          />
          <TextInput
            editable={!isSaving && Boolean(entry)}
            multiline
            onChangeText={setBody}
            placeholder="本文"
            placeholderTextColor="#7A8580"
            style={[styles.input, styles.bodyInput]}
            textAlignVertical="top"
            value={body}
          />
          <TextInput
            autoCapitalize="none"
            editable={!isSaving && Boolean(entry)}
            onChangeText={setTagsInput}
            placeholder="タグ（カンマ区切り）"
            placeholderTextColor="#7A8580"
            style={styles.input}
            value={tagsInput}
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
            <Text style={styles.saveButtonText}>保存して再インデックス</Text>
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
                editState === 'error' ? styles.errorMessage : styles.infoMessage,
              ]}
            >
              {message}
            </Text>
          ) : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: '#F8FAF7',
    flex: 1,
  },
  container: {
    flexGrow: 1,
    padding: 20,
    paddingTop: 56,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    marginBottom: 18,
  },
  backButton: {
    alignItems: 'center',
    borderColor: '#C8D5CE',
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 36,
    paddingHorizontal: 12,
  },
  backButtonText: {
    color: '#426B5A',
    fontSize: 14,
    fontWeight: '700',
  },
  headerTitle: {
    color: '#17231D',
    flex: 1,
    fontSize: 20,
    fontWeight: '800',
  },
  form: {
    gap: 12,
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
    minHeight: 220,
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
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  disabledButton: {
    opacity: 0.5,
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
  infoMessage: {
    backgroundColor: '#E8F2EC',
    color: '#255742',
  },
  errorMessage: {
    backgroundColor: '#FBE9E7',
    color: '#A33D36',
  },
});
