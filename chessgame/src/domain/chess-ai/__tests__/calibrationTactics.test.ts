import { expect, test } from 'vitest';
import { createGameFromFEN } from '@/domain/chess/fromFEN';
import { PieceType, type Game } from '@/domain/chess';
import { LEVEL_IDS, LEVELS } from '../levels';
import { resolveIntent, type MoveIntent } from '../moveIntent';
import { searchBestMove } from '../search';
import { seededRandom, CALIBRATION_POSITIONS, EXPANDED_CALIBRATION_POSITIONS, HOLDOUT_CALIBRATION_POSITIONS } from '../calibration';

const fixtures: { id: string; fen: string; solved: (game: Game, move: MoveIntent) => boolean }[] = [
  { id: 'white-mate', fen: '7k/8/5KQ1/8/8/8/8/8 w - - 0 1', solved: (game) => game.getResult() === 'WHITE' },
  { id: 'black-mate', fen: '8/8/8/8/8/5kq1/8/7K b - - 0 1', solved: (game) => game.getResult() === 'BLACK' },
  { id: 'white-trap', fen: '3q4/3r3k/8/8/3Q4/8/8/K7 w - - 0 1', solved: (_, move) => !(move.from === 'd4' && move.to === 'd7') },
  { id: 'black-trap', fen: 'k7/8/8/3q4/8/8/3R3K/3Q4 b - - 0 1', solved: (_, move) => !(move.from === 'd5' && move.to === 'd2') },
  { id: 'hanging-queen', fen: '4k3/8/8/8/3q4/8/3R4/4K3 w - - 0 1', solved: (_, move) => move.from === 'd2' && move.to === 'd4' },
  { id: 'promotion', fen: '4k3/P7/8/8/8/8/8/4K3 w - - 0 1', solved: (_, move) => move.promotion === PieceType.Queen },
  { id: 'en-passant', fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', solved: (_, move) => move.from === 'e5' && move.to === 'd6' },
];

test('expanded tactical and timed probes (opt-in)', () => {
  const profile = process.env.CHESS_CALIBRATE;
  if (profile !== 'tactics' && profile !== 'tactics-baseline') return;
  const staticFallback = profile !== 'tactics-baseline';
  const rows = [];
  for (const level of LEVEL_IDS) {
    const seeds = LEVELS[level].noiseCp ? [123, 456, 789] : [123];
    for (const { id, fen, solved } of fixtures) for (const seed of seeds) {
      const game = createGameFromFEN(fen);
      const before = game.toFEN();
      const result = searchBestMove(game, { ...LEVELS[level], staticFallback }, { now: () => 0, random: seededRandom(seed) });
      expect(game.toFEN()).toBe(before);
      const move = resolveIntent(game, result.move!);
      expect(move).toBeTruthy();
      game.executeMove(move!);
      rows.push({ level, id, seed, solved: solved(game, result.move!), depth: result.depthCompleted, fallback: result.diagnostics.fallback, move: result.move, nodes: result.nodes });
    }
  }
  console.log('TACTICAL_EXPANDED', JSON.stringify(rows));
  const timed = [];
  for (const level of LEVEL_IDS) for (const { id, fen } of CALIBRATION_POSITIONS) {
    const game = createGameFromFEN(fen);
    const result = searchBestMove(game, { ...LEVELS[level], staticFallback }, { random: seededRandom(123) });
    expect(resolveIntent(game, result.move!)).toBeTruthy();
    timed.push({ level, id, depth: result.depthCompleted, nodes: result.nodes, elapsedMs: result.elapsedMs, limited: result.limited, fallback: result.diagnostics.fallback, qDepthLimitHits: result.diagnostics.qDepthLimitHits, move: result.move });
  }
  console.log('TIMED_PROBES', JSON.stringify(timed));
}, 120_000);

test('tactical cap sensitivity on prespecified tournament positions (opt-in)', () => {
  if (process.env.CHESS_CALIBRATE !== 'cap-sweep') return;
  const rows = [];
  for (const level of LEVEL_IDS.slice(1)) {
    for (const maxQuiescenceDepth of [6, 8, 10, 12]) {
      for (const { id, fen } of [...EXPANDED_CALIBRATION_POSITIONS, ...HOLDOUT_CALIBRATION_POSITIONS]) {
        const game = createGameFromFEN(fen);
        const start = performance.now();
        const result = searchBestMove(game, { ...LEVELS[level], maxQuiescenceDepth },
          { now: () => 0, random: seededRandom(123) });
        const ms = performance.now() - start;
        expect(resolveIntent(game, result.move!)).toBeTruthy();
        expect(game.toFEN()).toBe(fen);
        expect(result.nodes).toBeLessThanOrEqual(LEVELS[level].nodeBudget);
        rows.push({ id, level, maxQuiescenceDepth, nodes: result.nodes, depth: result.depthCompleted,
          fallback: result.diagnostics.fallback, limited: result.limited, qDepthLimitHits: result.diagnostics.qDepthLimitHits,
          move: result.move, ms });
      }
    }
  }
  console.log('CAP_SWEEP', JSON.stringify(rows));
}, 180_000);
