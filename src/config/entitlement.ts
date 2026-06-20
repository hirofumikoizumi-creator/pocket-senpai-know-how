import { useCallback, useEffect, useState } from 'react';

import {
  getPocketSenpaiDatabase,
  initializePocketSenpaiDatabase,
} from '@/db/database';

export const FREE_ENTRY_LIMIT = 100;

export type Entitlement = 'free' | 'pro' | 'team';

const ENTITLEMENT_SETTING_KEY = 'entitlement';
const DEFAULT_ENTITLEMENT: Entitlement = 'free';

function isEntitlement(value: string | undefined): value is Entitlement {
  return value === 'free' || value === 'pro' || value === 'team';
}

export async function getStoredEntitlement(): Promise<Entitlement> {
  await initializePocketSenpaiDatabase();

  const result = await getPocketSenpaiDatabase().execute(
    'SELECT value FROM app_settings WHERE key = ? LIMIT 1',
    [ENTITLEMENT_SETTING_KEY]
  );
  const value = result.rows[0]?.value;

  return typeof value === 'string' && isEntitlement(value)
    ? value
    : DEFAULT_ENTITLEMENT;
}

export async function setStoredEntitlement(entitlement: Entitlement): Promise<void> {
  await initializePocketSenpaiDatabase();

  await getPocketSenpaiDatabase().execute(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [ENTITLEMENT_SETTING_KEY, entitlement, new Date().toISOString()]
  );
}

export function canCreateEntry(
  entitlement: Entitlement,
  currentEntryCount: number
): boolean {
  return entitlement !== 'free' || currentEntryCount < FREE_ENTRY_LIMIT;
}

export function useEntitlement() {
  const [entitlement, setEntitlementState] =
    useState<Entitlement>(DEFAULT_ENTITLEMENT);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const refresh = useCallback(() => {
    setIsLoading(true);
    setErrorMessage('');

    getStoredEntitlement()
      .then((nextEntitlement) => {
        setEntitlementState(nextEntitlement);
      })
      .catch((error: unknown) => {
        setErrorMessage(
          error instanceof Error ? error.message : 'プラン情報の読み込みに失敗しました。'
        );
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, []);

  useEffect(() => {
    let isMounted = true;

    getStoredEntitlement()
      .then((nextEntitlement) => {
        if (isMounted) {
          setEntitlementState(nextEntitlement);
        }
      })
      .catch((error: unknown) => {
        if (isMounted) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : 'プラン情報の読み込みに失敗しました。'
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

  const setEntitlement = useCallback(async (nextEntitlement: Entitlement) => {
    setIsLoading(true);
    setErrorMessage('');

    try {
      await setStoredEntitlement(nextEntitlement);
      setEntitlementState(nextEntitlement);
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof Error ? error.message : 'プラン情報の保存に失敗しました。'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    entitlement,
    errorMessage,
    isLoading,
    refresh,
    setEntitlement,
  };
}
