import { Link } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  type Entitlement,
  FREE_ENTRY_LIMIT,
  useEntitlement,
} from '@/config/entitlement';
import { setHasCompletedOnboarding } from '@/config/onboarding';

const entitlementLabels: Record<Entitlement, string> = {
  free: 'free',
  pro: 'pro',
  team: 'team',
};

export default function SettingsScreen() {
  const { entitlement, errorMessage, isLoading, setEntitlement } = useEntitlement();

  async function handleResetOnboarding() {
    await setHasCompletedOnboarding(false);
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Link href="/" asChild>
          <Pressable accessibilityRole="button" style={styles.backButton}>
            <Text style={styles.backButtonText}>戻る</Text>
          </Pressable>
        </Link>
        <Text style={styles.headerTitle}>設定</Text>
        {isLoading ? <ActivityIndicator color="#426B5A" /> : null}
      </View>

      <View style={styles.panel}>
        <Text style={styles.sectionTitle}>プラン</Text>
        <Text style={styles.bodyText}>
          free は {FREE_ENTRY_LIMIT} 件まで記録できます。質問・回答・出典表示は
          どのプランでも無料で使えます。
        </Text>
        <View style={styles.optionRow}>
          {(['free', 'pro', 'team'] as const).map((option) => (
            <Pressable
              accessibilityRole="button"
              disabled={isLoading}
              key={option}
              onPress={() => {
                void setEntitlement(option);
              }}
              style={[
                styles.optionButton,
                entitlement === option && styles.selectedOptionButton,
              ]}
            >
              <Text
                style={[
                  styles.optionButtonText,
                  entitlement === option && styles.selectedOptionButtonText,
                ]}
              >
                {entitlementLabels[option]}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.debugText}>
          これはローカル保存のデバッグ切替です。IAP やバックエンドはまだありません。
        </Text>
        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
      </View>

      <View style={styles.linkRow}>
        <Link href="/pro" asChild>
          <Pressable accessibilityRole="button" style={styles.secondaryButton}>
            <Text style={styles.secondaryButtonText}>pro 機能</Text>
          </Pressable>
        </Link>
        <Link href="/team" asChild>
          <Pressable accessibilityRole="button" style={styles.secondaryButton}>
            <Text style={styles.secondaryButtonText}>team 機能</Text>
          </Pressable>
        </Link>
      </View>

      <Link href="/onboarding" asChild>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            void handleResetOnboarding();
          }}
          style={styles.onboardingButton}
        >
          <Text style={styles.onboardingButtonText}>初回説明をもう一度見る</Text>
        </Pressable>
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: '#F8FAF7',
    flex: 1,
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
  panel: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D6E1DB',
    borderRadius: 8,
    borderWidth: 1,
    padding: 16,
  },
  sectionTitle: {
    color: '#17231D',
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 8,
  },
  bodyText: {
    color: '#46534D',
    fontSize: 15,
    lineHeight: 22,
  },
  optionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
  },
  optionButton: {
    alignItems: 'center',
    borderColor: '#426B5A',
    borderRadius: 8,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 42,
    paddingHorizontal: 10,
  },
  selectedOptionButton: {
    backgroundColor: '#426B5A',
  },
  optionButtonText: {
    color: '#426B5A',
    fontSize: 14,
    fontWeight: '800',
  },
  selectedOptionButtonText: {
    color: '#FFFFFF',
  },
  debugText: {
    color: '#59645F',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 12,
  },
  errorText: {
    backgroundColor: '#FBE9E7',
    borderRadius: 8,
    color: '#A33D36',
    fontSize: 14,
    lineHeight: 20,
    marginTop: 12,
    padding: 12,
  },
  linkRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  secondaryButton: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#D6E1DB',
    borderRadius: 8,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 12,
  },
  secondaryButtonText: {
    color: '#426B5A',
    fontSize: 14,
    fontWeight: '800',
  },
  onboardingButton: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    minHeight: 42,
    paddingHorizontal: 12,
  },
  onboardingButtonText: {
    color: '#59645F',
    fontSize: 14,
    fontWeight: '700',
  },
});
