'use client';
import { useEffect, useRef, useState } from 'react';
import type { Game, Team } from '@/domain/chess';
import { snapshotPosition } from '@/domain/chess-ai/moveIntent';
import { MAX_ANALYSIS_PLIES, type AnalysisReport } from '@/domain/chess-ai/gameAnalysis';
import type { AnalysisMessage } from '@/infrastructure/chess-ai/analysis.worker';
import { getBrowserStorage } from '@/infrastructure/storage/chessStorage';
import { readAnalysisArchive, saveAnalysisRecord, type AnalysisRecord } from '@/infrastructure/storage/analysisArchive';

export function useGameAnalysis(game: Game, sessionId: string, revision: number, result: Team | 'DRAW' | null, blocked: boolean) {
  const key = sessionId + ':' + revision + ':' + result;
  const active = useRef<{ worker: Worker; timer: ReturnType<typeof setTimeout> } | null>(null);
  const [state, setState] = useState<{ key: string; report?: AnalysisReport; progress?: number; total?: number; error?: boolean }>({ key: '' });
  const [records, setRecords] = useState<AnalysisRecord[]>([]);
  const [storageWarning, setStorageWarning] = useState(false);
  useEffect(() => { setRecords(readAnalysisArchive(getBrowserStorage())); }, []);
  useEffect(() => () => {
    if (active.current) { active.current.worker.terminate(); clearTimeout(active.current.timer); active.current = null; }
  }, [key]);
  useEffect(() => {
    if (blocked && active.current) {
      active.current.worker.terminate(); clearTimeout(active.current.timer); active.current = null;
      setState({ key });
    }
  }, [blocked, key]);
  function cancel() {
    if (active.current) { active.current.worker.terminate(); clearTimeout(active.current.timer); active.current = null; }
    setState({ key });
  }
  function start() {
    if (blocked || game.moveHistory().length > MAX_ANALYSIS_PLIES || active.current) return;
    const snapshot = snapshotPosition(game);
    try {
      const worker = new Worker(new URL('../../infrastructure/chess-ai/analysis.worker.ts', import.meta.url));
      const fail = () => {
        if (active.current?.worker !== worker) return;
        cancel();
        setState({ key, error: true });
      };
      active.current = { worker, timer: setTimeout(fail, 10000) };
      setState({ key, progress: 0, total: snapshot.moves.length + 1 });
      worker.onerror = fail;
      worker.onmessage = ({ data }: MessageEvent<AnalysisMessage>) => {
        if (active.current?.worker !== worker) return;
        if (game.toFEN() !== snapshot.expectedFEN || game.moveHistory().length !== snapshot.moves.length) { cancel(); return; }
        if ('error' in data) { fail(); return; }
        if ('progress' in data) {
          clearTimeout(active.current.timer);
          active.current.timer = setTimeout(fail, 10000);
          setState({ key, progress: data.progress, total: data.total });
        } else {
          cancel();
          setState({ key, report: data.report });
          if (result) {
            const storage = getBrowserStorage();
            setStorageWarning(!saveAnalysisRecord(storage, sessionId, result, data.report));
            setRecords(readAnalysisArchive(storage));
          }
        }
      };
      worker.postMessage(snapshot);
    } catch { cancel(); setState({ key, error: true }); }
  }
  return { ...(state.key === key ? state : {}), start, cancel, records, storageWarning };
}
