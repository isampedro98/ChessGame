'use client';
import { useEffect, useRef, useState } from 'react';
import type { Game } from '@/domain/chess';
import { snapshotPosition } from '@/domain/chess-ai/moveIntent';
import { validateCoachReport, type CoachReport } from '@/domain/chess-ai/coach';
import type { CoachMessage } from '@/infrastructure/chess-ai/coach.worker';

type State = { key: string; busy?: boolean; report?: CoachReport; error?: boolean; stage?: number };
export function useCoach(game: Game, key: string, blocked: boolean) {
  const [state, setState] = useState<State>({ key: '' });
  const active = useRef<{ worker: Worker; timer: ReturnType<typeof setTimeout> } | null>(null);
  function stop() {
    if (active.current) {
      clearTimeout(active.current.timer); active.current.worker.terminate(); active.current = null;
    }
  }
  // No stale result may appear after a change of session, turn, undo or mode.
  useEffect(() => {
    if (blocked) { stop(); setState({ key }); }
    return stop;
  }, [key, blocked]);
  function cancel() { stop(); setState({ key }); }
  function start() {
    if (blocked || active.current) return;
    const snapshot = snapshotPosition(game);
    try {
      const worker = new Worker(new URL('../../infrastructure/chess-ai/coach.worker.ts', import.meta.url));
      const fail = () => {
        if (active.current?.worker !== worker) return;
        stop(); setState({ key, error: true });
      };
      active.current = { worker, timer: setTimeout(fail, 5000) };
      setState({ key, busy: true });
      worker.onerror = fail;
      worker.onmessage = ({ data }: MessageEvent<CoachMessage>) => {
        if (active.current?.worker !== worker) return;
        try {
          if (game.toFEN() !== snapshot.expectedFEN || game.moveHistory().length !== snapshot.moves.length) { cancel(); return; }
          if ('error' in data) { fail(); return; }
          const report = validateCoachReport(snapshot, data.report);
          stop(); setState({ key, report, stage: 1 });
        } catch { fail(); }
      };
      worker.postMessage(snapshot);
    } catch { stop(); setState({ key, error: true }); }
  }
  const visible = state.key === key && !blocked ? state : { key };
  function reveal() {
    setState(prev => prev.key === key && prev.report && !blocked ? { ...prev, stage: Math.min(4, (prev.stage ?? 1) + 1) } : prev);
  }
  return { ...visible, start, cancel, reveal };
}
