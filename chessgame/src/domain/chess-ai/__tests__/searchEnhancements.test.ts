import { expect, test } from 'vitest';
import { createStandardGame } from '@/domain/chess';
import { createGameFromFEN } from '@/domain/chess/fromFEN';
import { resolveIntent, snapshotPosition } from '../moveIntent';
import { searchBestMove } from '../search';
import { MATE, TranspositionTable } from '../transpositionTable';
import { LEVELS } from '../levels';

const deterministic = { now: () => 0, random: () => 0.5 };
const options = { ...LEVELS.expert, evaluation: 'material' as const, maxDepth: 1, nodeBudget: 20000 };
const trap = '3q4/3r3k/8/8/3Q4/8/8/K7 w - - 0 1';

test('quiescence resolves a poisoned capture at the same nominal depth', () => {
  const game = createGameFromFEN(trap);
  const before = snapshotPosition(game);
  const greedy = searchBestMove(game, { ...options, quiescence: false }, deterministic);
  const quiet = searchBestMove(game, options, deterministic);
  expect(greedy.move).toEqual({ from: 'd4', to: 'd7' });
  expect(quiet.move).not.toEqual(greedy.move);
  expect(quiet.depthCompleted).toBe(1);
  expect(quiet.diagnostics.qNodes).toBeGreaterThan(greedy.nodes);
  expect(snapshotPosition(game)).toEqual(before);
});

test('quiescence in check searches quiet evasions and aborts rather than stand pat at cap', () => {
  const game = createGameFromFEN('7k/8/8/8/8/8/R7/K7 w - - 0 1');
  const before = snapshotPosition(game);
  const fallbackConfig = { ...options, evaluation: 'positional' as const, maxQuiescenceDepth: 0 };
  const capped = searchBestMove(game, fallbackConfig, deterministic);
  expect(capped.limited).toBe(true);
  expect(capped.depthCompleted).toBe(0);
  expect(capped.scoreCp).toBeNull();
  expect(capped.diagnostics.fallback).toBe('static');
  expect(capped.move).toEqual(searchBestMove(game, { ...fallbackConfig, quiescence: false }, deterministic).move);
  const legacy = searchBestMove(game, { ...fallbackConfig, staticFallback: false }, deterministic);
  expect(legacy.diagnostics.fallback).toBe('ordered');
  expect(capped.move).not.toEqual(legacy.move);
  expect(capped.diagnostics.qDepthLimitHits).toBeGreaterThan(0);
  const normal = searchBestMove(game, options, deterministic);
  expect(normal.depthCompleted).toBe(1);
  expect(normal.diagnostics.qNodes).toBeGreaterThan(searchBestMove(game, { ...options, quiescence: false }, deterministic).nodes);
  expect(snapshotPosition(game)).toEqual(before);
});

test('tactical search handles special moves and restores exact state on abort', () => {
  for (const fen of [
    '4k3/8/8/8/3p4/8/4P3/4K3 w - - 0 1', // Black can capture en passant after e2-e4.
    '4k3/8/8/8/8/8/p6R/4K3 w - - 0 1', // Black can promote on a1.
    '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1',
  ]) {
    const game = createGameFromFEN(fen);
    const before = [snapshotPosition(game), game.getZobristHash(), game.getSearchRepetitionContext()];
    const plain = searchBestMove(game, { ...options, noiseCp: 1, quiescence: false }, deterministic);
    const quiet = searchBestMove(game, { ...options, noiseCp: 1 }, deterministic);
    if (fen.includes(' d6 ')) {
      expect(quiet.move).toEqual({ from: 'e5', to: 'd6' });
    } else {
      expect(quiet.diagnostics.qNodes).toBeGreaterThan(plain.nodes);
    }
    expect(quiet.depthCompleted).toBe(1);
    expect(resolveIntent(game, quiet.move!)).toBeTruthy();
    const limited = searchBestMove(game, { ...options, maxDepth: 4, nodeBudget: 2 }, deterministic);
    expect(limited.limited).toBe(true);
    expect(limited.nodes).toBe(2);
    expect([snapshotPosition(game), game.getZobristHash(), game.getSearchRepetitionContext()]).toEqual(before);
  }
});

test('TT verifies exact identity, history, depth, and alpha-beta bound', () => {
  const tt = new TranspositionTable(2);
  const entry = { identity: 'board', context: 'history', depth: 2, score: 40, bound: 'LOWER' as const, bestMove: 'a2a4' };
  tt.store(BigInt(1), entry, 1);
  const probe = (identity = 'board', context = 'history', depth = 2, alpha = -100, beta = 30) =>
    tt.probe(BigInt(1), identity, () => context, depth, alpha, beta, 1);
  expect(probe()).toEqual({ bestMove: 'a2a4', score: 40 });
  expect(probe('collision')).toEqual({});
  expect(probe('board', 'other')).toEqual({ bestMove: 'a2a4' });
  expect(probe('board', 'history', 1)).toEqual({ bestMove: 'a2a4' });
  expect(probe('board', 'history', 2, -100, 50)).toEqual({ bestMove: 'a2a4' });
  tt.store(BigInt(1), { ...entry, bound: 'UPPER', score: -40 }, 1);
  expect(probe('board', 'history', 2, -30, 100).score).toBe(-40);
  tt.store(BigInt(2), entry, 1);
  tt.store(BigInt(3), entry, 1);
  expect(tt.size).toBe(2);
  expect(probe()).toEqual({});
});

test('TT normalizes winning and losing mate distance between different plies', () => {
  const tt = new TranspositionTable(2);
  for (const sign of [1, -1]) {
    tt.store(BigInt(sign), { identity: 'p', context: 'h', depth: 2, score: sign * (MATE - 7), bound: 'EXACT', bestMove: 'a2a4' }, 5);
    expect(tt.probe(BigInt(sign), 'p', () => 'h', 2, -Infinity, Infinity, 2).score).toBe(sign * (MATE - 4));
  }
});

test('repetition context distinguishes same board and clock with different paths', () => {
  const a = createStandardGame();
  const b = createStandardGame();
  const play = (game: typeof a, moves: string[][]) => {
    for (const [from, to] of moves) game.executeMove(resolveIntent(game, { from, to })!);
  };
  play(a, [['g1','f3'], ['g8','f6'], ['f3','g1'], ['f6','g8']]);
  play(b, [['b1','c3'], ['b8','c6'], ['c3','b1'], ['c6','b8']]);
  expect(a.toFEN()).toBe(b.toFEN());
  expect(a.getRepetitionCount()).toBe(b.getRepetitionCount());
  expect(a.getSearchRepetitionContext()).not.toBe(b.getSearchRepetitionContext());
  expect(createGameFromFEN(a.toFEN()).getSearchRepetitionContext()).not.toBe(a.getSearchRepetitionContext());
  const clock = createGameFromFEN(a.toFEN().replace('4 3', '99 3'));
  expect(clock.getZobristHash()).toBe(a.getZobristHash());
  expect(clock.getSearchRepetitionContext()).not.toBe(a.getSearchRepetitionContext());
  play(a, [['e2','e4']]); play(b, [['e2','e4']]);
  expect(a.getSearchRepetitionContext()).toBe(b.getSearchRepetitionContext());
  a.undoLastMove(); b.undoLastMove();
  expect(a.getSearchRepetitionContext()).not.toBe(b.getSearchRepetitionContext());
});

test('same-depth cache parity, node savings metrics and bounded memory', () => {
  const rows = [];
  for (const fen of [
    '4k3/pp6/8/8/8/8/PP6/4K3 w - - 0 1',
    '4k3/8/8/8/8/8/4P3/4K3 w - - 97 1',
    trap,
  ]) {
    const game = createGameFromFEN(fen);
    const before = snapshotPosition(game);
    const config = { ...options, maxDepth: fen === trap ? 2 : 4, nodeBudget: 20000 };
    const uncached = searchBestMove(game, { ...config, transpositionTable: false }, deterministic);
    const cached = searchBestMove(game, { ...config, ttMaxEntries: 512 }, deterministic);
    expect(uncached.depthCompleted).toBe(config.maxDepth);
    expect(cached.depthCompleted).toBe(config.maxDepth);
    expect(cached.scoreCp).toBe(uncached.scoreCp);
    if (config.maxDepth > 2) expect(cached.diagnostics.ttHits).toBeGreaterThan(0);
    if (fen.startsWith('4k3/pp6')) {
      expect(cached.diagnostics.ttCutoffs).toBeGreaterThan(0);
      expect(cached.nodes).toBeLessThan(uncached.nodes);
    }
    expect(cached.diagnostics.ttSize).toBeLessThanOrEqual(512);
    expect(resolveIntent(game, cached.move!)).toBeTruthy();
    expect(snapshotPosition(game)).toEqual(before);
    rows.push({ fen, uncached: uncached.nodes, cached: cached.nodes, ...cached.diagnostics });
  }
  console.log('TT_COMPARISON', JSON.stringify(rows));
}, 20000);

test('TT parity with an actual repetition history near a third occurrence', () => {
  const game = createStandardGame();
  for (const [from, to] of [['g1','f3'], ['g8','f6'], ['f3','g1'], ['f6','g8'], ['g1','f3'], ['g8','f6'], ['f3','g1']]) {
    game.executeMove(resolveIntent(game, { from, to })!);
  }
  const before = snapshotPosition(game);
  const config = { ...options, maxDepth: 2 };
  const cached = searchBestMove(game, config, deterministic);
  const uncached = searchBestMove(game, { ...config, transpositionTable: false }, deterministic);
  expect(cached.depthCompleted).toBe(2);
  expect(cached.scoreCp).toBe(uncached.scoreCp);
  expect(snapshotPosition(game)).toEqual(before);
  game.executeMove(resolveIntent(game, { from: 'f6', to: 'g8' })!);
  expect(game.getResult()).toBe('DRAW');
}, 20000);

test('tactical-cap fallback scores every root move only within remaining budget', () => {
  const game = createGameFromFEN('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
  const before = snapshotPosition(game);
  const config = { ...options, nodeBudget: 350, evaluation: 'positional' as const };
  const baseline = searchBestMove(game, { ...config, quiescence: false }, deterministic);
  const capped = searchBestMove(game, config, deterministic);
  expect(capped.depthCompleted).toBe(0);
  expect(capped.scoreCp).toBeNull();
  expect(capped.diagnostics.fallback).toBe('static');
  expect(capped.move).toEqual(baseline.move);
  expect(capped.nodes).toBeLessThanOrEqual(config.nodeBudget);
  const starved = searchBestMove(game, { ...config, nodeBudget: 54 }, deterministic);
  expect(starved.diagnostics.fallback).toBe('ordered');
  expect(starved.nodes).toBe(54);
  expect(snapshotPosition(game)).toEqual(before);
});
