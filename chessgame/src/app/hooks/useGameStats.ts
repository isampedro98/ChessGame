'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { appendSummary, buildEmptyStats, type GameSummary, type Stats } from '@/application/chess/statistics';
import { getBrowserStorage, readStats, writeStats, readMaxMoves, writeMaxMoves } from '@/infrastructure/storage/chessStorage';

export function useGameStats() {
  const [stats, setStats] = useState(buildEmptyStats);
  const statsRef = useRef(stats);
  const [ready, setReady] = useState(false);
  const [storageWarning, setStorageWarning] = useState(false);
  const [maxMoves, setMaxMovesState] = useState<number | null>(null);
  useEffect(() => {
    const storage = getBrowserStorage();
    const loaded = readStats(storage);
    statsRef.current = loaded;
    setStats(loaded);
    setMaxMovesState(readMaxMoves(storage));
    setReady(true);
  }, []);
  const replaceStats = useCallback((value: Stats) => {
    statsRef.current = value;
    setStats(value);
    setStorageWarning(!writeStats(getBrowserStorage(), value));
  }, []);
  const recordSummary = useCallback((summary: GameSummary) => {
    const updated = appendSummary(statsRef.current, summary);
    if (updated !== statsRef.current) replaceStats(updated);
  }, [replaceStats]);
  const setMaxMoves = useCallback((value: number | null) => {
    if (value !== null && (!Number.isSafeInteger(value) || value <= 0)) return;
    setMaxMovesState(value);
    if (!writeMaxMoves(getBrowserStorage(), value)) setStorageWarning(true);
  }, []);
  return { stats, ready, storageWarning, replaceStats, recordSummary, maxMoves, setMaxMoves };
}
