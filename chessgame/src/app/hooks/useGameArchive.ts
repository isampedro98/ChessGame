'use client';

import { useRef, useState, type ChangeEventHandler } from 'react';
import { importGame, exportGame } from '@/application/chess/gameArchive';
import { coerceStats, type Stats } from '@/application/chess/statistics';
import { createGameFromFEN } from '@/domain/chess/fromFEN';
import type { Game } from '@/domain/chess';
import { downloadJson } from '@/infrastructure/storage/downloadJson';

export function useGameArchive(game: Game, stats: Stats, replaceGame: (game: Game) => void, replaceStats: (stats: Stats) => void) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [fenInput, setFenInput] = useState('');
  const closeImport = () => {
    setShowImportModal(false);
    setImportError(null);
    setFenInput('');
  };
  const handleImportClick = () => {
    setImportError(null);
    setShowImportModal(true);
  };
  const handleImportFile: ChangeEventHandler<HTMLInputElement> = async event => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const value: unknown = JSON.parse(await file.text());
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid JSON archive');
      const data = value as Record<string, unknown>;
      const hasGame = Array.isArray(data.moves);
      const hasStats = typeof data.gamesPlayed === 'number' || Array.isArray(data.games);
      if (!hasGame && !hasStats) throw new Error('Unrecognized JSON archive');
      // Parse both parts before applying either one, so invalid game data cannot replace stats.
      const importedGame = hasGame ? importGame(data) : null;
      const importedStats = hasStats ? coerceStats(data) : null;
      if (importedStats) replaceStats(importedStats);
      if (importedGame) replaceGame(importedGame);
      closeImport();
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Invalid JSON');
    } finally {
      input.value = '';
    }
  };
  const handleImportFEN = () => {
    setImportError(null);
    try {
      replaceGame(createGameFromFEN(fenInput.trim()));
      closeImport();
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Invalid FEN');
    }
  };
  const handleExportGame = () => {
    try { downloadJson('chess-game.json', exportGame(game)); }
    catch (error) {
      setImportError(error instanceof Error ? error.message : 'Cannot export game');
      setShowImportModal(true);
    }
  };
  return {
    fileInputRef, showImportModal, importError, fenInput, setFenInput,
    closeImport, handleImportClick, handleImportFile, handleImportFEN, handleExportGame,
    handleExportStats: () => downloadJson('chess-stats.json', stats),
  };
}
