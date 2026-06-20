import { Link, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useOnboardingStatus } from '@/config/onboarding';
import {
  generateModelSetupDebugResponse,
  getModelSetupErrorMessage,
  hasDownloadedRequiredModels,
  interruptPocketSenpaiGeneration,
  loadPocketSenpaiModels,
  type ModelLoadPhase,
  unloadPocketSenpaiModels,
} from '@/rag/modelBootstrap';

type SetupState = 'checking' | 'needs-download' | 'loading' | 'ready' | 'error';

const phaseLabel: Record<ModelLoadPhase, string> = {
  idle: '待機中',
  checking: '確認中',
  embeddings: '埋め込みモデル',
  llm: '1B LLM',
  ready: '準備完了',
};

export default function HomeScreen() {
  const router = useRouter();
  const onboarding = useOnboardingStatus();
  const [setupState, setSetupState] = useState<SetupState>('checking');
  const [phase, setPhase] = useState<ModelLoadPhase>('idle');
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [debugResponse, setDebugResponse] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    let isMounted = true;

    hasDownloadedRequiredModels()
      .then((downloaded) => {
        if (!isMounted) {
          return;
        }
        setSetupState(downloaded ? 'ready' : 'needs-download');
        setPhase(downloaded ? 'ready' : 'idle');
        setProgress(downloaded ? 1 : 0);
      })
      .catch((error: unknown) => {
        if (!isMounted) {
          return;
        }
        setSetupState('error');
        setErrorMessage(getModelSetupErrorMessage(error));
      });

    return () => {
      isMounted = false;
      void interruptPocketSenpaiGeneration();
      void unloadPocketSenpaiModels();
    };
  }, []);

  useEffect(() => {
    if (!onboarding.isLoading && !onboarding.isComplete) {
      router.replace('/onboarding');
    }
  }, [onboarding.isComplete, onboarding.isLoading, router]);

  async function handlePrepareModels() {
    setSetupState('loading');
    setErrorMessage(null);
    setDebugResponse('');

    try {
      await loadPocketSenpaiModels((nextProgress) => {
        setPhase(nextProgress.phase);
        setProgress(nextProgress.progress);
      });
      setSetupState('ready');
      setPhase('ready');
      setProgress(1);
    } catch (error: unknown) {
      setSetupState('error');
      setErrorMessage(getModelSetupErrorMessage(error));
    }
  }

  async function handleRunDebugPrompt() {
    setIsGenerating(true);
    setErrorMessage(null);
    setDebugResponse('');

    try {
      const response = await generateModelSetupDebugResponse((token) => {
        setDebugResponse((current) => `${current}${token}`);
      });
      setDebugResponse(response);
    } catch (error: unknown) {
      setSetupState('error');
      setErrorMessage(getModelSetupErrorMessage(error));
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleUnloadModels() {
    await unloadPocketSenpaiModels();
    setDebugResponse('');
    setIsGenerating(false);
    const downloaded = await hasDownloadedRequiredModels();
    setSetupState(downloaded ? 'ready' : 'needs-download');
    setPhase(downloaded ? 'ready' : 'idle');
    setProgress(downloaded ? 1 : 0);
  }

  const canPrepare = setupState === 'needs-download' || setupState === 'error';
  const canRunDebugPrompt = setupState === 'ready' && !isGenerating;
  const progressPercent = Math.round(progress * 100);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {onboarding.isLoading ? (
        <View style={styles.loadingPanel}>
          <ActivityIndicator color="#426B5A" />
          <Text style={styles.loadingText}>起動準備中です。</Text>
        </View>
      ) : null}
      {onboarding.errorMessage ? (
        <Text style={styles.errorText}>{onboarding.errorMessage}</Text>
      ) : null}
      <Text style={styles.eyebrow}>Pocket Senpai</Text>
      <Text style={styles.title}>ポケット先輩</Text>
      <Text style={styles.body}>
        端末内モデルを準備して、オフラインのノウハウ検索に進む土台を整えます。
      </Text>

      <Link href="/capture" asChild>
        <Pressable accessibilityRole="button" style={styles.captureLink}>
          <Text style={styles.captureLinkText}>ノウハウを記録</Text>
        </Pressable>
      </Link>

      <Link href="/ask" asChild>
        <Pressable accessibilityRole="button" style={styles.askLink}>
          <Text style={styles.askLinkText}>質問する</Text>
        </Pressable>
      </Link>

      <Link href="/library" asChild>
        <Pressable accessibilityRole="button" style={styles.libraryLink}>
          <Text style={styles.libraryLinkText}>ライブラリを見る</Text>
        </Pressable>
      </Link>

      <Link href="/settings" asChild>
        <Pressable accessibilityRole="button" style={styles.settingsLink}>
          <Text style={styles.settingsLinkText}>設定</Text>
        </Pressable>
      </Link>

      <View style={styles.panel}>
        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>{phaseLabel[phase]}</Text>
          {setupState === 'checking' || setupState === 'loading' || isGenerating ? (
            <ActivityIndicator color="#426B5A" />
          ) : null}
        </View>

        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
        </View>
        <Text style={styles.progressText}>{progressPercent}%</Text>

        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

        <View style={styles.buttonRow}>
          <Pressable
            accessibilityRole="button"
            disabled={!canPrepare}
            onPress={handlePrepareModels}
            style={({ pressed }) => [
              styles.button,
              styles.primaryButton,
              (!canPrepare || pressed) && styles.disabledButton,
            ]}
          >
            <Text style={styles.primaryButtonText}>モデルを準備</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            disabled={!canRunDebugPrompt}
            onPress={handleRunDebugPrompt}
            style={({ pressed }) => [
              styles.button,
              styles.secondaryButton,
              (!canRunDebugPrompt || pressed) && styles.disabledButton,
            ]}
          >
            <Text style={styles.secondaryButtonText}>動作確認</Text>
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          disabled={setupState === 'loading' || isGenerating}
          onPress={handleUnloadModels}
          style={({ pressed }) => [
            styles.textButton,
            (setupState === 'loading' || isGenerating || pressed) && styles.disabledButton,
          ]}
        >
          <Text style={styles.textButtonLabel}>アンロード</Text>
        </Pressable>
      </View>

      {debugResponse ? (
        <View style={styles.responsePanel}>
          <Text style={styles.responseLabel}>応答</Text>
          <Text style={styles.responseText}>{debugResponse}</Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#F8FAF7',
  },
  eyebrow: {
    color: '#426B5A',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0,
    marginBottom: 12,
    textTransform: 'uppercase',
  },
  title: {
    color: '#17231D',
    fontSize: 36,
    fontWeight: '800',
    letterSpacing: 0,
    marginBottom: 16,
  },
  body: {
    color: '#46534D',
    fontSize: 17,
    lineHeight: 26,
  },
  captureLink: {
    alignItems: 'center',
    backgroundColor: '#17231D',
    borderRadius: 8,
    justifyContent: 'center',
    marginTop: 22,
    minHeight: 48,
    paddingHorizontal: 16,
  },
  captureLinkText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  askLink: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#17231D',
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    marginTop: 12,
    minHeight: 48,
    paddingHorizontal: 16,
  },
  askLinkText: {
    color: '#17231D',
    fontSize: 16,
    fontWeight: '800',
  },
  libraryLink: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#D6E1DB',
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    marginTop: 12,
    minHeight: 48,
    paddingHorizontal: 16,
  },
  libraryLinkText: {
    color: '#426B5A',
    fontSize: 16,
    fontWeight: '800',
  },
  settingsLink: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    minHeight: 40,
    paddingHorizontal: 16,
  },
  settingsLinkText: {
    color: '#59645F',
    fontSize: 15,
    fontWeight: '700',
  },
  panel: {
    borderColor: '#D6E1DB',
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 28,
    padding: 16,
  },
  statusRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 28,
  },
  statusLabel: {
    color: '#17231D',
    fontSize: 16,
    fontWeight: '700',
  },
  progressTrack: {
    backgroundColor: '#E2E9E5',
    borderRadius: 6,
    height: 10,
    marginTop: 16,
    overflow: 'hidden',
  },
  progressFill: {
    backgroundColor: '#426B5A',
    height: '100%',
  },
  progressText: {
    color: '#59645F',
    fontSize: 13,
    marginTop: 8,
  },
  errorText: {
    color: '#A33D36',
    fontSize: 14,
    lineHeight: 20,
    marginTop: 12,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 18,
  },
  button: {
    alignItems: 'center',
    borderRadius: 8,
    flex: 1,
    minHeight: 46,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  primaryButton: {
    backgroundColor: '#426B5A',
  },
  secondaryButton: {
    backgroundColor: '#FFFFFF',
    borderColor: '#426B5A',
    borderWidth: 1,
  },
  disabledButton: {
    opacity: 0.5,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryButtonText: {
    color: '#426B5A',
    fontSize: 15,
    fontWeight: '700',
  },
  textButton: {
    alignItems: 'center',
    marginTop: 14,
    minHeight: 36,
    justifyContent: 'center',
  },
  textButtonLabel: {
    color: '#59645F',
    fontSize: 14,
    fontWeight: '700',
  },
  responsePanel: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D6E1DB',
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 16,
    padding: 16,
  },
  responseLabel: {
    color: '#426B5A',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },
  responseText: {
    color: '#17231D',
    fontSize: 16,
    lineHeight: 24,
  },
  loadingPanel: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    marginBottom: 18,
  },
  loadingText: {
    color: '#59645F',
    fontSize: 14,
    fontWeight: '700',
  },
});
