import { Link } from 'expo-router';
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

import {
  askPocketSenpai,
  type GroundedAnswerSource,
} from '@/rag/ask';
import {
  interruptPocketSenpaiGeneration,
  unloadPocketSenpaiModels,
} from '@/rag/modelBootstrap';
import { unloadPocketSenpaiVectorStore } from '@/rag/vectorStore';

type AskState = 'idle' | 'answering' | 'success' | 'error';

function toErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return '回答に失敗しました。';
}

export default function AskScreen() {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [sources, setSources] = useState<GroundedAnswerSource[]>([]);
  const [askState, setAskState] = useState<AskState>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    return () => {
      void interruptPocketSenpaiGeneration();
      void unloadPocketSenpaiModels();
      void unloadPocketSenpaiVectorStore();
    };
  }, []);

  async function handleAsk() {
    setAskState('answering');
    setAnswer('');
    setSources([]);
    setErrorMessage('');

    try {
      const result = await askPocketSenpai(question, (token) => {
        setAnswer((current) => `${current}${token}`);
      });
      setAnswer(result.answer);
      setSources(result.sources);
      setAskState('success');
    } catch (error: unknown) {
      setAskState('error');
      setErrorMessage(toErrorMessage(error));
    }
  }

  async function handleInterrupt() {
    await interruptPocketSenpaiGeneration();
    setAskState('idle');
  }

  const isAnswering = askState === 'answering';
  const canAsk = !isAnswering && question.trim().length > 0;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.screen}
    >
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Link href="/" asChild>
            <Pressable accessibilityRole="button" style={styles.backButton}>
              <Text style={styles.backButtonText}>戻る</Text>
            </Pressable>
          </Link>
          <Text style={styles.headerTitle}>質問</Text>
        </View>

        <Text style={styles.title}>記録から答える</Text>
        <TextInput
          editable={!isAnswering}
          multiline
          onChangeText={setQuestion}
          placeholder="例: 新人への引き継ぎで最初に伝えることは？"
          placeholderTextColor="#7A8580"
          style={styles.questionInput}
          textAlignVertical="top"
          value={question}
        />

        <View style={styles.buttonRow}>
          <Pressable
            accessibilityRole="button"
            disabled={!canAsk}
            onPress={handleAsk}
            style={({ pressed }) => [
              styles.askButton,
              (!canAsk || pressed) && styles.disabledButton,
            ]}
          >
            {isAnswering ? <ActivityIndicator color="#FFFFFF" /> : null}
            <Text style={styles.askButtonText}>聞く</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            disabled={!isAnswering}
            onPress={handleInterrupt}
            style={({ pressed }) => [
              styles.stopButton,
              (!isAnswering || pressed) && styles.disabledButton,
            ]}
          >
            <Text style={styles.stopButtonText}>停止</Text>
          </Pressable>
        </View>

        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

        {answer ? (
          <View style={styles.answerPanel}>
            <Text style={styles.panelLabel}>回答</Text>
            <Text style={styles.answerText}>{answer}</Text>
          </View>
        ) : null}

        {sources.length > 0 ? (
          <View style={styles.sourcesPanel}>
            <Text style={styles.panelLabel}>出典</Text>
            {sources.map((source, index) => (
              <Link
                asChild
                href={{ pathname: '/entry/[id]', params: { id: source.entry.id } }}
                key={`${source.entry.id}-${index}`}
              >
                <Pressable accessibilityRole="button" style={styles.sourceRow}>
                  <Text style={styles.sourceTitle}>{source.entry.title}</Text>
                  <Text numberOfLines={2} style={styles.sourceExcerpt}>
                    {source.chunk.document}
                  </Text>
                </Pressable>
              </Link>
            ))}
          </View>
        ) : null}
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
  title: {
    color: '#17231D',
    fontSize: 26,
    fontWeight: '800',
    marginBottom: 14,
  },
  questionInput: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D6E1DB',
    borderRadius: 8,
    borderWidth: 1,
    color: '#17231D',
    fontSize: 16,
    minHeight: 120,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 14,
  },
  askButton: {
    alignItems: 'center',
    backgroundColor: '#426B5A',
    borderRadius: 8,
    flex: 1,
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
    minHeight: 48,
  },
  askButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  stopButton: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#A33D36',
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 18,
  },
  stopButtonText: {
    color: '#A33D36',
    fontSize: 15,
    fontWeight: '800',
  },
  disabledButton: {
    opacity: 0.5,
  },
  errorText: {
    backgroundColor: '#FBE9E7',
    borderRadius: 8,
    color: '#A33D36',
    fontSize: 14,
    lineHeight: 20,
    marginTop: 14,
    padding: 12,
  },
  answerPanel: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D6E1DB',
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 18,
    padding: 16,
  },
  panelLabel: {
    color: '#426B5A',
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 8,
  },
  answerText: {
    color: '#17231D',
    fontSize: 16,
    lineHeight: 25,
  },
  sourcesPanel: {
    marginTop: 18,
  },
  sourceRow: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D6E1DB',
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 10,
    padding: 14,
  },
  sourceTitle: {
    color: '#17231D',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 6,
  },
  sourceExcerpt: {
    color: '#46534D',
    fontSize: 14,
    lineHeight: 20,
  },
});
