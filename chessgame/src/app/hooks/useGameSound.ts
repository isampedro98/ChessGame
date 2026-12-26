'use client';

import { useCallback, useEffect, useRef } from 'react';
import { playGameCue, type GameCue } from '@/infrastructure/audio/gameSound';

export function useGameSound({ enabled, volume, revision, ply, sessionId, cue }: {
  enabled: boolean; volume: number; revision: number; ply: number; sessionId: string; cue: GameCue;
}) {
  const audio = useRef<AudioContext | null>(null);
  const previous = useRef<{ revision: number; ply: number; sessionId: string } | null>(null);
  const unlock = useCallback((force = false) => {
    if (!force && !enabled) return;
    try {
      if (!audio.current || audio.current.state === 'closed') {
        const Constructor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Constructor) return;
        audio.current = new Constructor();
      }
      if (audio.current.state === 'suspended') void audio.current.resume().catch(() => {});
    } catch { /* Sound must never interfere with play. */ }
  }, [enabled]);
  useEffect(() => {
    const old = previous.current;
    previous.current = { revision, ply, sessionId };
    if (!enabled || !audio.current || !old || old.sessionId !== sessionId || revision !== old.revision + 1 || ply !== old.ply + 1) return;
    try { playGameCue(audio.current, cue, volume); } catch { /* audio optional */ }
  }, [enabled, volume, revision, ply, sessionId, cue]);
  useEffect(() => () => { if (audio.current) void audio.current.close().catch(() => {}); audio.current = null; }, []);
  return unlock;
}
