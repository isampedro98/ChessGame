'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createStandardGame, Position, PromotionMove, Team, type Game, type PieceType } from '@/domain/chess';
import { getTermination, summarizeGame, type GameSummary } from '@/application/chess/statistics';
import { useBotSearch } from '@/app/hooks/useBotSearch';
import { useChessUI } from '@/app/hooks/useChessUI';
import { useGameStats } from '@/app/hooks/useGameStats';
import { useTrainingFeedback } from '@/app/hooks/useTrainingFeedback';

function createSession(game: Game) {
  return {
    game,
    identity: {
      id: typeof globalThis.crypto?.randomUUID === 'function' ? globalThis.crypto.randomUUID() : `game-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      startedAt: new Date().toISOString(),
    },
  };
}

export function useGameSession() {
  const [session, setSession] = useState(() => createSession(createStandardGame()));
  const game = session.game;
  const { stats, ready, storageWarning, replaceStats, recordSummary, maxMoves, setMaxMoves } = useGameStats();
  const [botEnabled, setBotEnabled] = useState(false);
  const [botSide, setBotSide] = useState(Team.Black);
  const [pendingPromotion, setPendingPromotion] = useState<PromotionMove | null>(null);
  const [finishedSummary, setFinishedSummary] = useState<GameSummary | null>(null);
  const [showSummary, setShowSummary] = useState(false);
  const finishedRef = useRef<string | null>(null);
  const { trainingFeedback, clearFeedback, onMove } = useTrainingFeedback(botEnabled, botSide);

  const onPromotion = useCallback((move: PromotionMove) => {
    if (!botEnabled || game.getTurn() !== botSide) setPendingPromotion(move);
  }, [botEnabled, botSide, game]);
  const ui = useChessUI(game, { onMove, onPromotion });
  const { applyMove, undoLastMove, onSquareClick, moveFromTo, history, squares, selectedSquareKey } = ui;
  const termination = getTermination(game, maxMoves);
  const isFinished = finishedSummary !== null || termination !== null;
  const pendingSummary = showSummary ? finishedSummary : null;
  const bot = useBotSearch(game, history.length,
    ready && botEnabled && !isFinished && !pendingPromotion && game.getTurn() === botSide, applyMove);
  const { cancel: cancelBot } = bot;
  const changeMaxMoves = useCallback((value: number | null) => {
    if (value !== null && history.length >= value) cancelBot();
    setMaxMoves(value);
  }, [cancelBot, history.length, setMaxMoves]);

  // Record each terminal session exactly once, even if the summary is dismissed.
  useEffect(() => {
    if (!ready || finishedRef.current === session.identity.id) return;
    const ended = getTermination(game, maxMoves);
    if (!ended) return;
    finishedRef.current = session.identity.id;
    const summary = summarizeGame(game, session.identity, ended, new Date().toISOString());
    recordSummary(summary);
    setFinishedSummary(summary);
    setShowSummary(true);
  }, [game, history.length, maxMoves, ready, recordSummary, session.identity]);

  const replaceGame = useCallback((replacement: Game) => {
    cancelBot();
    finishedRef.current = null;
    setSession(createSession(replacement));
    setFinishedSummary(null);
    setShowSummary(false);
    setPendingPromotion(null);
    clearFeedback();
  }, [cancelBot, clearFeedback]);

  const handleNewGame = useCallback(() => {
    if (ready && game.moveHistory().length > 0 && finishedRef.current !== session.identity.id) {
      const ended = getTermination(game, maxMoves) ?? { reason: 'ABANDONED', result: null } as const;
      recordSummary(summarizeGame(game, session.identity, ended, new Date().toISOString()));
    }
    replaceGame(createStandardGame());
  }, [game, maxMoves, ready, recordSummary, replaceGame, session.identity]);

  const handleRematchSwapColors = useCallback(() => {
    handleNewGame();
    if (botEnabled) setBotSide(side => side === Team.White ? Team.Black : Team.White);
  }, [botEnabled, handleNewGame]);

  const handleToggleBot = useCallback(() => {
    if (isFinished) return;
    cancelBot();
    setBotEnabled(value => !value);
    setBotSide(Team.Black);
    setPendingPromotion(null);
    clearFeedback();
  }, [cancelBot, clearFeedback, isFinished]);

  const handleUndoMove = useCallback(() => {
    if (pendingPromotion || isFinished || game.moveHistory().length === 0) return;
    cancelBot();
    if (!undoLastMove()) return;
    if (botEnabled) while (game.getTurn() === botSide && game.moveHistory().length > 0) {
      if (!undoLastMove()) break;
    }
    clearFeedback();
  }, [botEnabled, botSide, cancelBot, clearFeedback, game, isFinished, pendingPromotion, undoLastMove]);

  const handlePickSquare = useCallback((row: number, column: number, originKey?: string) => {
    if (pendingPromotion || isFinished || (botEnabled && game.getTurn() === botSide)) return;
    const position = Position.fromCoordinates(row, column);
    if (!selectedSquareKey && originKey && originKey !== position.toKey()) {
      const [originRow, originColumn] = originKey.split(',').map(Number);
      moveFromTo(Position.fromCoordinates(originRow, originColumn), position);
      return;
    }
    const square = squares.find(s => s.position.equals(position));
    if (square) onSquareClick(square);
  }, [botEnabled, botSide, game, isFinished, moveFromTo, onSquareClick, pendingPromotion, selectedSquareKey, squares]);

  const promote = useCallback((type: PieceType) => {
    if (pendingPromotion && !isFinished) {
      applyMove(new PromotionMove(pendingPromotion.pieceId, pendingPromotion.from, pendingPromotion.to, type));
      setPendingPromotion(null);
    }
  }, [applyMove, isFinished, pendingPromotion]);

  return {
    ...ui, game, stats, replaceStats, storageWarning, maxMoves, setMaxMoves: changeMaxMoves,
    result: finishedSummary ? (finishedSummary.winner === 'WHITE' ? Team.White : finishedSummary.winner === 'BLACK' ? Team.Black : 'DRAW' as const) : termination?.result ?? ui.result,
    trainingFeedback, botEnabled, pendingSummary, pendingPromotion,
    botLevel: bot.level, setBotLevel: bot.changeLevel, botThinking: bot.thinking, botFallback: bot.fallback, botSearch: bot.lastSearch,
    canUndo: history.length > 0 && !isFinished && !pendingPromotion,
    handleNewGame, handleRematchSwapColors, handleToggleBot, handleUndoMove, handlePickSquare,
    replaceGame, promote, cancelPromotion: () => setPendingPromotion(null),
    dismissSummary: () => setShowSummary(false),
  };
}
