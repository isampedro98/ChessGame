import { expect, test } from 'vitest';
import { Team, createStandardGame } from '@/domain/chess';
import { createGameFromFEN } from '@/domain/chess/fromFEN';
import { analyzeGame, assessMove, summarizeAnalysis, whiteScore } from '../gameAnalysis';
import { LEVELS } from '../levels';
import { resolveIntent, snapshotPosition } from '../moveIntent';
import { searchBestMove } from '../search';
import { MATE } from '../transpositionTable';
import { readAnalysisArchive, saveAnalysisRecord } from '@/infrastructure/storage/analysisArchive';

const options = { ...LEVELS.intermediate, maxDepth: 1, timeBudgetMs: 10000, nodeBudget: 20000, noiseCp: 0 };
const deps = { now: () => 0 };
const intent = { from: 'd4', to: 'd7' };
test('compared move receives exact score at same depth, including poisoned capture; game remains unchanged', () => {
  const game = createGameFromFEN('3q4/3r3k/8/8/3Q4/8/8/K7 w - - 0 1');
  const before = snapshotPosition(game);
  const result = searchBestMove(game, options, { ...deps, compareMove: intent });
  expect(result.depthCompleted).toBe(1);
  expect(result.scoreCp).toBeGreaterThan(result.playedScoreCp!);
  const deeper = searchBestMove(game, { ...options, maxDepth: 2 }, { ...deps, compareMove: intent });
  expect(deeper.depthCompleted).toBe(2);
  game.executeMove(resolveIntent(game, intent)!);
  const reply = searchBestMove(game, { ...options, maxDepth: 1 }, deps);
  expect(reply.move).not.toBeNull();
  expect(deeper.playedScoreCp).toBe(-reply.scoreCp!);
  game.undoLastMove();
  expect(snapshotPosition(game)).toEqual(before);
  expect(searchBestMove(game, options, deps).scoreCp).toBe(result.scoreCp);
  expect(searchBestMove(game, { ...options, nodeBudget: 1 }, { ...deps, compareMove: intent }).playedScoreCp).toBeNull();
  expect(() => searchBestMove(game, options, { ...deps, compareMove: { from: 'a1', to: 'h8' } })).toThrow();
});
test('replay uses imported black-to-move FEN, records both colors and does not publish fallback scores', () => {
  const game = createGameFromFEN('4k3/7p/8/8/8/8/P7/4K3 b - - 0 15');
  for (const move of [{ from: 'h7', to: 'h6' }, { from: 'a2', to: 'a3' }]) game.executeMove(resolveIntent(game, move)!);
  const snapshot = snapshotPosition(game);
  const progress: number[] = [];
  const report = analyzeGame(snapshot, done => progress.push(done), options);
  expect(report.positions.map(row => row.turn)).toEqual([Team.Black, Team.White, Team.Black]);
  expect(report.positions.at(-1)?.fen).toBe(snapshot.expectedFEN);
  expect(progress).toEqual([1, 2, 3]);
  expect(summarizeAnalysis(report, Team.Black).total).toBe(1);
  expect(summarizeAnalysis(report, Team.White).scored).toBe(1);
  const unavailable = analyzeGame(snapshot, undefined, { ...options, nodeBudget: 1 });
  expect(unavailable.positions.every(row => row.score === null)).toBe(true);
  expect(summarizeAnalysis(unavailable, Team.White).accuracy).toBeNull();
  expect(() => analyzeGame({ ...snapshot, expectedFEN: snapshot.initialFEN })).toThrow();
});
test('loss bands, color perspective, and mate/forced exclusions are explicit', () => {
  for (const [loss, quality] of [[0, 'best'], [15, 'excellent'], [16, 'good'], [51, 'inaccuracy'], [101, 'mistake'], [201, 'blunder']] as const) {
    expect(assessMove(intent, intent, 100, 100 - loss, Team.Black, false)).toMatchObject({ quality, lossCp: loss });
  }
  expect(whiteScore(100, Team.Black)).toEqual({ kind: 'cp', whiteCp: -100 });
  expect(whiteScore(MATE - 3, Team.Black)).toEqual({ kind: 'mate', winner: Team.Black, plies: 3 });
  expect(assessMove(intent, intent, MATE - 3, 20, Team.White, false)).toMatchObject({ quality: 'mate', lossCp: null });
  expect(assessMove(intent, intent, 20, 20, Team.White, true)).toMatchObject({ quality: 'forced', lossCp: null });
  expect(assessMove(intent, null, null, null, Team.White, false).quality).toBe('unavailable');
});
test('terminal draw is known even when no search iteration completed', () => {
  const game = createGameFromFEN('4k3/8/8/8/8/8/8/4K3 w - - 0 1');
  expect(analyzeGame(snapshotPosition(game), undefined, options).positions[0]).toMatchObject({ terminal: true, score: { kind: 'cp', whiteCp: 0 }, depth: 0 });
});
test('archive is versioned, idempotent and preserves malformed or newer data', () => {
  let raw: string | null = null;
  const storage = { getItem: () => raw, setItem: (_key: string, value: string) => { raw = value; } };
  const report = analyzeGame(snapshotPosition(createStandardGame()), undefined, { ...options, nodeBudget: 1 });
  expect(saveAnalysisRecord(storage, 'game', 'DRAW', report)).toBe(true);
  expect(saveAnalysisRecord(storage, 'game', 'DRAW', report)).toBe(true);
  expect(readAnalysisArchive(storage)).toHaveLength(1);
  raw = '{"version":2,"records":[]}';
  expect(saveAnalysisRecord(storage, 'game', 'DRAW', report)).toBe(false);
  expect(raw).toBe('{"version":2,"records":[]}');
});
