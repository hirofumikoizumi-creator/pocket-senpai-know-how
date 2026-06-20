import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useEntitlement } from '@/config/entitlement';

export default function ProScreen() {
  const { entitlement } = useEntitlement();
  const hasAccess = entitlement === 'pro' || entitlement === 'team';

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Link href="/settings" asChild>
          <Pressable accessibilityRole="button" style={styles.backButton}>
            <Text style={styles.backButtonText}>戻る</Text>
          </Pressable>
        </Link>
        <Text style={styles.headerTitle}>pro</Text>
      </View>

      <View style={styles.panel}>
        <Text style={styles.title}>
          {hasAccess ? 'pro 機能は有効です' : 'pro 機能は準備中です'}
        </Text>
        <Text style={styles.body}>
          エントリー上限解除、iCloud バックアップ、任意の smart boost、
          ドキュメント取り込み、タグ整理、人格カスタマイズをここに追加します。
          現時点では実バックエンドや IAP はありません。
        </Text>
      </View>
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
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 10,
  },
  body: {
    color: '#46534D',
    fontSize: 15,
    lineHeight: 23,
  },
});
