'use client';

import { useEffect, useRef, useState } from 'react';
import { DEFAULT_UI_PREFERENCES, isUiPreferences, type UiPreferences } from '@/application/chess/uiPreferences';
import { getBrowserStorage, readUiPreferences, writeUiPreferences } from '@/infrastructure/storage/chessStorage';

export function useUiPreferences() {
  const [preferences, setPreferences] = useState<UiPreferences>(DEFAULT_UI_PREFERENCES);
  const current = useRef(preferences);
  const [warning, setWarning] = useState(false);
  useEffect(() => {
    const loaded = readUiPreferences(getBrowserStorage());
    current.current = loaded;
    setPreferences(loaded);
  }, []);
  function updatePreferences(patch: Partial<Omit<UiPreferences, 'schemaVersion'>>) {
    const next = { ...current.current, ...patch };
    if (!isUiPreferences(next)) return;
    current.current = next;
    setPreferences(next);
    setWarning(!writeUiPreferences(getBrowserStorage(), next));
  }
  return { preferences, updatePreferences, preferencesWarning: warning };
}
