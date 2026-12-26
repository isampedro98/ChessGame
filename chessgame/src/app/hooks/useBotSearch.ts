'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Game, Move } from '@/domain/chess';
import { DEFAULT_LEVEL, isBotLevel, LEVELS, type BotLevel } from '@/domain/chess-ai/levels';
import { resolveIntent, snapshotPosition } from '@/domain/chess-ai/moveIntent';
import type { SearchResult } from '@/domain/chess-ai/search';
import type { SearchRequest, SearchResponse } from '@/infrastructure/chess-ai/protocol';
import { getBrowserStorage } from '@/infrastructure/storage/chessStorage';
import { chooseTrainingMove } from '@/app/chess-ui/training';

const LEVEL_KEY = 'chess.botSkillLevel';
type Job = { id: number; worker: Worker | null; timer: ReturnType<typeof setTimeout> | null };

export function useBotSearch(game: Game, ply: number, enabled: boolean, applyMove: (move: Move) => boolean) {
  const [level, setLevel] = useState<BotLevel>(DEFAULT_LEVEL);
  const [thinking, setThinking] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [lastSearch, setLastSearch] = useState<SearchResult | null>(null);
  const serial = useRef(0);
  const jobRef = useRef<Job | null>(null);

  useEffect(() => {
    try {
      const saved = getBrowserStorage()?.getItem(LEVEL_KEY);
      if (isBotLevel(saved)) setLevel(saved);
    } catch { /* default is available offline */ }
  }, []);

  const stop = useCallback(() => {
    serial.current++;
    const job = jobRef.current;
    jobRef.current = null;
    job?.worker?.terminate();
    if (job?.timer != null) clearTimeout(job.timer);
  }, []);

  const cancel = useCallback(() => {
    stop();
    setThinking(false);
    setLastSearch(null);
    setFallback(false);
  }, [stop]);

  const changeLevel = useCallback((value: BotLevel) => {
    if (value === level || !isBotLevel(value)) return;
    cancel();
    setLevel(value);
    try { getBrowserStorage()?.setItem(LEVEL_KEY, value); } catch { /* in-memory setting still works */ }
  }, [cancel, level]);

  useEffect(() => {
    if (!enabled) { setThinking(false); return; }
    const id = ++serial.current;
    const position = snapshotPosition(game);
    const expectedTurn = game.getTurn();
    const job: Job = { id, worker: null, timer: null };
    jobRef.current = job;
    setThinking(true);
    setFallback(false);
    setLastSearch(null);
    const isCurrent = () => jobRef.current?.id === id && serial.current === id &&
      game.getTurn() === expectedTurn && game.moveHistory().length === ply && game.toFEN() === position.expectedFEN;
    const finish = () => {
      stop();
      setThinking(false);
    };
    const playFallback = () => {
      if (!isCurrent()) return;
      finish();
      setFallback(true);
      try {
        const board = game.getBoard();
        const moves = board.getPiecesByTeam(expectedTurn).flatMap(piece => game.generateMovesFor(piece.id));
        const choice = chooseTrainingMove({ board, legalMoves: moves, turn: expectedTurn, moveIndex: ply,
          config: { randomness: 0.2, preferTop: 0.4 } });
        if (choice) applyMove(choice.move);
      } catch (error) {
        console.warn('Fallback bot could not play', error);
      }
    };
    try {
      const worker = new Worker(new URL('../../infrastructure/chess-ai/search.worker.ts', import.meta.url), { type: 'module' });
      job.worker = worker;
      worker.onmessage = (event: MessageEvent<SearchResponse>) => {
        if (event.data.id !== id || !isCurrent()) return;
        if ('error' in event.data || !event.data.result.move) { playFallback(); return; }
        let move: Move | null = null;
        try { move = resolveIntent(game, event.data.result.move); } catch { /* reject invalid worker response */ }
        if (!move) { playFallback(); return; }
        finish();
        setLastSearch(event.data.result);
        applyMove(move);
      };
      worker.onerror = () => playFallback();
      worker.onmessageerror = () => playFallback();
      const request: SearchRequest = { id, position, level };
      worker.postMessage(request);
      // Include worker startup and replay overhead. Hard cancellation prevents a stuck worker.
      job.timer = setTimeout(playFallback, LEVELS[level].timeBudgetMs + 2500);
    } catch {
      job.timer = setTimeout(playFallback, 0);
    }
    return () => {
      if (jobRef.current?.id === id) stop();
    };
  }, [applyMove, enabled, game, level, ply, stop]);

  return { level, changeLevel, thinking, fallback, lastSearch, cancel };
}
