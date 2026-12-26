import { describe, expect, test } from 'vitest';
import { appendSummary, buildEmptyStats, coerceStats, getTermination, summarizeGame } from '@/application/chess/statistics';
import { createStandardGame, Position } from '@/domain/chess';
import { readMaxMoves, readStats, writeMaxMoves, writeStats, type StoragePort } from '@/infrastructure/storage/chessStorage';

const startedAt = '2026-01-01T00:00:00.000Z';
const endedAt = '2026-01-01T00:01:00.000Z';
function memoryStorage(initial: Record<string, string> = {}): StoragePort {
  const data = new Map(Object.entries(initial));
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => { data.set(key, value); } };
}
function playedGame() {
  const game = createStandardGame();
  const piece = game.getBoard().getPiece(Position.fromAlgebraic('e2'))!;
  game.executeMove(game.generateMovesFor(piece.id).find(m => m.to.toAlgebraic() === 'e4')!);
  return game;
}
describe('session statistics and storage', () => {
  test('the move cap is distinct from a rules result and reports a draw PGN', () => {
    const game = playedGame();
    expect(getTermination(game, null)).toBeNull();
    const ended = getTermination(game, 1)!;
    expect(ended).toEqual({ reason: 'MOVE_LIMIT', result: 'DRAW' });
    const summary = summarizeGame(game, { id: 'a', startedAt }, ended, endedAt);
    expect(summary.pgn).toContain('[Result "1/2-1/2"]');
    expect(summary.terminationReason).toBe('MOVE_LIMIT');
  });
  test('abandoned sessions are identified and recorded once per ID', () => {
    const game = playedGame();
    const summary = summarizeGame(game, { id: 'a', startedAt }, { reason: 'ABANDONED', result: null }, endedAt);
    const stats = appendSummary(buildEmptyStats(), summary);
    expect(summary.pgn).toContain('[Result "*"]');
    expect(stats.totalGames).toBe(1);
    expect(appendSummary(stats, summary)).toBe(stats);
    expect(appendSummary(stats, { ...summary, id: 'b' }).totalGames).toBe(2);
  });
  test('legacy totals are preserved and invalid summaries rejected', () => {
    expect(coerceStats({ gamesPlayed: 12 }).totalGames).toBe(12);
    expect(() => coerceStats({ schemaVersion: 2, games: [] })).toThrow('Unsupported');
    expect(() => coerceStats({ games: [null] })).toThrow('Invalid game summary');
  });
  test('storage round-trips values and does not overwrite unknown schema', () => {
    const storage = memoryStorage();
    expect(writeStats(storage, buildEmptyStats())).toBe(true);
    expect(readStats(storage)).toEqual(buildEmptyStats());
    expect(writeMaxMoves(storage, 50)).toBe(true);
    expect(readMaxMoves(storage)).toBe(50);
    expect(writeMaxMoves(storage, null)).toBe(true);
    expect(readMaxMoves(storage)).toBeNull();
    const future = memoryStorage({ 'chess.stats': '{"schemaVersion":9}' });
    expect(writeStats(future, buildEmptyStats())).toBe(false);
    expect(future.getItem('chess.stats')).toBe('{"schemaVersion":9}');
  });
  test('unavailable storage falls back safely', () => {
    expect(readStats(null)).toEqual(buildEmptyStats());
    expect(writeStats(null, buildEmptyStats())).toBe(false);
    expect(readMaxMoves(memoryStorage({ 'chess.maxMoves': '-1' }))).toBeNull();
  });
});
