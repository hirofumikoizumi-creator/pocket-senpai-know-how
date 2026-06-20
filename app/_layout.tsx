import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { initializePocketSenpaiDatabase } from '@/db/database';
import { initializeExecutorchRuntime } from '@/rag/executorchRuntime';

export default function RootLayout() {
  useEffect(() => {
    initializeExecutorchRuntime();
    void initializePocketSenpaiDatabase();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false }} />
    </GestureHandlerRootView>
  );
}
