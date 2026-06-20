import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { setHasCompletedOnboarding } from '@/config/onboarding';

function toErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return '開始準備に失敗しました。';
}

export default function OnboardingScreen() {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  async function handleStart() {
    setIsSaving(true);
    setErrorMessage('');

    try {
      await setHasCompletedOnboarding(true);
      router.replace('/');
    } catch (error: unknown) {
      setErrorMessage(toErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.eyebrow}>Pocket Senpai</Text>
      <Text style={styles.title}>ポケット先輩</Text>
      <Text style={styles.lead}>
        会社のノウハウを iPhone の中だけに記録し、あとから出典つきで聞ける
        オフライン知識アプリです。
      </Text>

      <View style={styles.pointList}>
        <View style={styles.point}>
          <Text style={styles.pointTitle}>端末内だけ</Text>
          <Text style={styles.pointText}>
            記録、検索、回答は端末内で動きます。中核フローでノウハウを外部へ送りません。
          </Text>
        </View>
        <View style={styles.point}>
          <Text style={styles.pointTitle}>最初にモデルを準備</Text>
          <Text style={styles.pointText}>
            初回だけ明示的にモデルをダウンロードします。保存後は同じモデルを再利用します。
          </Text>
        </View>
        <View style={styles.point}>
          <Text style={styles.pointTitle}>回答は出典つき</Text>
          <Text style={styles.pointText}>
            回答は記録済みノウハウに基づきます。記録にないことは「記録にありません」と返します。
          </Text>
        </View>
      </View>

      {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

      <Pressable
        accessibilityRole="button"
        disabled={isSaving}
        onPress={handleStart}
        style={({ pressed }) => [
          styles.startButton,
          (isSaving || pressed) && styles.disabledButton,
        ]}
      >
        {isSaving ? <ActivityIndicator color="#FFFFFF" /> : null}
        <Text style={styles.startButtonText}>はじめる</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F8FAF7',
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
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
    marginBottom: 14,
  },
  lead: {
    color: '#46534D',
    fontSize: 17,
    lineHeight: 26,
  },
  pointList: {
    gap: 12,
    marginTop: 26,
  },
  point: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D6E1DB',
    borderRadius: 8,
    borderWidth: 1,
    padding: 14,
  },
  pointTitle: {
    color: '#17231D',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 6,
  },
  pointText: {
    color: '#46534D',
    fontSize: 14,
    lineHeight: 21,
  },
  errorText: {
    backgroundColor: '#FBE9E7',
    borderRadius: 8,
    color: '#A33D36',
    fontSize: 14,
    lineHeight: 20,
    marginTop: 18,
    padding: 12,
  },
  startButton: {
    alignItems: 'center',
    backgroundColor: '#426B5A',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
    marginTop: 24,
    minHeight: 50,
    paddingHorizontal: 16,
  },
  startButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  disabledButton: {
    opacity: 0.5,
  },
});
