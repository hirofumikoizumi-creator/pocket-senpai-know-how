import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { getKnowHowEntry } from '@/db/entries';
import type { KnowHowEntry } from '@/db/types';

export default function EntryDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [entry, setEntry] = useState<KnowHowEntry | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let isMounted = true;

    Promise.resolve(id ? getKnowHowEntry(id) : null)
      .then((nextEntry) => {
        if (!isMounted) {
          return;
        }
        setEntry(nextEntry);
        setErrorMessage(nextEntry ? '' : '記録が見つかりません。');
      })
      .catch((error: unknown) => {
        if (!isMounted) {
          return;
        }
        setErrorMessage(error instanceof Error ? error.message : '読み込みに失敗しました。');
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [id]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Link href="/ask" asChild>
          <Pressable accessibilityRole="button" style={styles.backButton}>
            <Text style={styles.backButtonText}>戻る</Text>
          </Pressable>
        </Link>
        <Text style={styles.headerTitle}>出典</Text>
      </View>

      {isLoading ? <ActivityIndicator color="#426B5A" /> : null}
      {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

      {entry ? (
        <View style={styles.panel}>
          <Text style={styles.title}>{entry.title}</Text>
          <Text style={styles.meta}>{new Date(entry.updatedAt).toLocaleString()}</Text>
          <Text style={styles.body}>{entry.body}</Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F8FAF7',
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
  panel: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D6E1DB',
    borderRadius: 8,
    borderWidth: 1,
    padding: 16,
  },
  title: {
    color: '#17231D',
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 8,
  },
  meta: {
    color: '#59645F',
    fontSize: 13,
    marginBottom: 18,
  },
  body: {
    color: '#17231D',
    fontSize: 16,
    lineHeight: 25,
  },
  errorText: {
    backgroundColor: '#FBE9E7',
    borderRadius: 8,
    color: '#A33D36',
    fontSize: 14,
    lineHeight: 20,
    padding: 12,
  },
});
