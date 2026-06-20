import { useCallback, useEffect, useState } from 'react';

import {
  getPocketSenpaiDatabase,
  initializePocketSenpaiDatabase,
} from '@/db/database';

const ONBOARDING_SETTING_KEY = 'hasCompletedOnboarding';

export async function hasCompletedOnboarding(): Promise<boolean> {
  await initializePocketSenpaiDatabase();

  const result = await getPocketSenpaiDatabase().execute(
    'SELECT value FROM app_settings WHERE key = ? LIMIT 1',
    [ONBOARDING_SETTING_KEY]
  );

  return result.rows[0]?.value === 'true';
}

export async function setHasCompletedOnboarding(completed: boolean): Promise<void> {
  await initializePocketSenpaiDatabase();

  await getPocketSenpaiDatabase().execute(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [ONBOARDING_SETTING_KEY, completed ? 'true' : 'false', new Date().toISOString()]
  );
}

export function useOnboardingStatus() {
  const [isLoading, setIsLoading] = useState(true);
  const [isComplete, setIsComplete] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const refresh = useCallback(() => {
    setIsLoading(true);
    setErrorMessage('');

    hasCompletedOnboarding()
      .then((completed) => {
        setIsComplete(completed);
      })
      .catch((error: unknown) => {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'オンボーディング状態の読み込みに失敗しました。'
        );
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, []);

  useEffect(() => {
    let isMounted = true;

    hasCompletedOnboarding()
      .then((completed) => {
        if (isMounted) {
          setIsComplete(completed);
        }
      })
      .catch((error: unknown) => {
        if (isMounted) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : 'オンボーディング状態の読み込みに失敗しました。'
          );
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  return {
    errorMessage,
    isComplete,
    isLoading,
    refresh,
  };
}
