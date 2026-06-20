import { Link, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { deleteEntryAndChunks } from '@/db/entryIndexing';
import { listKnowHowEntries } from '@/db/entries';
import type { KnowHowEntry } from '@/db/types';
import { hasDownloadedRequiredModels } from '@/rag/modelBootstrap';
import { unloadPocketSenpaiVectorStore } from '@/rag/vectorStore';

type LibraryState = 'loading' | 'ready' | 'deleting' | 'error';

function toErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return 'ライブラリの操作に失敗しました。';
}

function entryMatchesQuery(entry: KnowHowEntry, query: string): boolean {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) {
    return true;
  }

  return [entry.title, entry.body, ...entry.tags].some((value) =>
    value.toLowerCase().includes(normalizedQuery)
  );
}

export default function LibraryScreen() {
  const [entries, setEntries] = useState<KnowHowEntry[]>([]);
  const [query, setQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [libraryState, setLibraryState] = useState<LibraryState>('loading');
  const [message, setMessage] = useState('');

  const loadEntries = useCallback(() => {
    setLibraryState('loading');
    setMessage('');

    listKnowHowEntries()
      .then((nextEntries) => {
        setEntries(nextEntries);
        setLibraryState('ready');
      })
      .catch((error: unknown) => {
        setMessage(toErrorMessage(error));
        setLibraryState('error');
      });
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadEntries();
      return () => {
        void unloadPocketSenpaiVectorStore();
      };
    }, [loadEntries])
  );

  const allTags = useMemo(
    () => [...new Set(entries.flatMap((entry) => entry.tags))].sort(),
    [entries]
  );

  const filteredEntries = useMemo(
    () =>
      entries.filter(
        (entry) =>
          entryMatchesQuery(entry, query) &&
          (!selectedTag || entry.tags.includes(selectedTag))
      ),
    [entries, query, selectedTag]
  );

  async function handleDelete(id: string) {
    setLibraryState('deleting');
    setMessage('記録と検索インデックスを削除しています。');

    try {
      const modelsReady = await hasDownloadedRequiredModels();
      if (!modelsReady) {
        throw new Error('先にホーム画面でモデルを準備してください。');
      }

      await deleteEntryAndChunks(id);
      setSelectedTag('');
      setMessage('削除しました。');
      setEntries(await listKnowHowEntries());
      setLibraryState('ready');
    } catch (error: unknown) {
      setMessage(toErrorMessage(error));
      setLibraryState('error');
    }
  }

  function confirmDelete(entry: KnowHowEntry) {
    Alert.alert('削除しますか？', `「${entry.title}」を検索インデックスからも削除します。`, [
      { text: 'キャンセル', style: 'cancel' },
      {
        text: '削除',
        onPress: () => {
          void handleDelete(entry.id);
        },
        style: 'destructive',
      },
    ]);
  }

  const isBusy = libraryState === 'loading' || libraryState === 'deleting';

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Link href="/" asChild>
          <Pressable accessibilityRole="button" style={styles.backButton}>
            <Text style={styles.backButtonText}>戻る</Text>
          </Pressable>
        </Link>
        <Text style={styles.headerTitle}>ライブラリ</Text>
        {isBusy ? <ActivityIndicator color="#426B5A" /> : null}
      </View>

      <FlatList
        ListHeaderComponent={
          <View style={styles.controls}>
            <TextInput
              autoCapitalize="none"
              onChangeText={setQuery}
              placeholder="タイトル・本文・タグで検索"
              placeholderTextColor="#7A8580"
              style={styles.searchInput}
              value={query}
            />

            <View style={styles.tagRow}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setSelectedTag('');
                }}
                style={[styles.tagChip, !selectedTag && styles.selectedTagChip]}
              >
                <Text
                  style={[
                    styles.tagChipText,
                    !selectedTag && styles.selectedTagChipText,
                  ]}
                >
                  すべて
                </Text>
              </Pressable>
              {allTags.map((tag) => (
                <Pressable
                  accessibilityRole="button"
                  key={tag}
                  onPress={() => {
                    setSelectedTag(tag);
                  }}
                  style={[styles.tagChip, selectedTag === tag && styles.selectedTagChip]}
                >
                  <Text
                    style={[
                      styles.tagChipText,
                      selectedTag === tag && styles.selectedTagChipText,
                    ]}
                  >
                    {tag}
                  </Text>
                </Pressable>
              ))}
            </View>

            {message ? (
              <Text
                style={[
                  styles.message,
                  libraryState === 'error' ? styles.errorMessage : styles.infoMessage,
                ]}
              >
                {message}
              </Text>
            ) : null}
          </View>
        }
        contentContainerStyle={styles.listContent}
        data={filteredEntries}
        keyExtractor={(entry) => entry.id}
        ListEmptyComponent={
          <Text style={styles.emptyText}>条件に合う記録はありません。</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.entryRow}>
            <View style={styles.entryHeader}>
              <Text style={styles.entryTitle}>{item.title}</Text>
              <Text style={styles.entryDate}>
                {new Date(item.updatedAt).toLocaleDateString()}
              </Text>
            </View>
            <Text numberOfLines={3} style={styles.entryBody}>
              {item.body}
            </Text>
            {item.tags.length > 0 ? (
              <View style={styles.entryTags}>
                {item.tags.map((tag) => (
                  <Text key={tag} style={styles.entryTag}>
                    {tag}
                  </Text>
                ))}
              </View>
            ) : null}
            <View style={styles.actionRow}>
              <Link
                href={{ pathname: '/entry/[id]', params: { id: item.id } }}
                asChild
              >
                <Pressable accessibilityRole="button" style={styles.secondaryButton}>
                  <Text style={styles.secondaryButtonText}>表示</Text>
                </Pressable>
              </Link>
              <Link
                href={{ pathname: '/entry/[id]/edit', params: { id: item.id } }}
                asChild
              >
                <Pressable accessibilityRole="button" style={styles.secondaryButton}>
                  <Text style={styles.secondaryButtonText}>編集</Text>
                </Pressable>
              </Link>
              <Pressable
                accessibilityRole="button"
                disabled={isBusy}
                onPress={() => {
                  confirmDelete(item);
                }}
                style={[styles.deleteButton, isBusy && styles.disabledButton]}
              >
                <Text style={styles.deleteButtonText}>削除</Text>
              </Pressable>
            </View>
          </View>
        )}
      />
    </View>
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
    paddingBottom: 12,
    paddingHorizontal: 20,
    paddingTop: 56,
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
  listContent: {
    padding: 20,
    paddingTop: 8,
  },
  controls: {
    gap: 12,
    marginBottom: 8,
  },
  searchInput: {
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
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagChip: {
    borderColor: '#C8D5CE',
    borderRadius: 8,
    borderWidth: 1,
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  selectedTagChip: {
    backgroundColor: '#426B5A',
    borderColor: '#426B5A',
  },
  tagChipText: {
    color: '#426B5A',
    fontSize: 14,
    fontWeight: '700',
  },
  selectedTagChipText: {
    color: '#FFFFFF',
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
    marginTop: 12,
    padding: 14,
  },
  entryHeader: {
    gap: 8,
    marginBottom: 6,
  },
  entryTitle: {
    color: '#17231D',
    fontSize: 17,
    fontWeight: '800',
  },
  entryDate: {
    color: '#59645F',
    fontSize: 12,
  },
  entryBody: {
    color: '#46534D',
    fontSize: 14,
    lineHeight: 20,
  },
  entryTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  entryTag: {
    backgroundColor: '#EEF4F1',
    borderRadius: 6,
    color: '#426B5A',
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  secondaryButton: {
    alignItems: 'center',
    borderColor: '#426B5A',
    borderRadius: 8,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: 10,
  },
  secondaryButtonText: {
    color: '#426B5A',
    fontSize: 14,
    fontWeight: '800',
  },
  deleteButton: {
    alignItems: 'center',
    backgroundColor: '#A33D36',
    borderRadius: 8,
    flex: 1,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: 10,
  },
  deleteButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  disabledButton: {
    opacity: 0.5,
  },
});
