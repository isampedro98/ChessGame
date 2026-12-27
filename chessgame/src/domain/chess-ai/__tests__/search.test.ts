import { describe, expect, test } from 'vitest';
import { createStandardGame, Team, Position, PieceType, type Game } from '@/domain/chess';
import { createGameFromFEN } from '@/domain/chess/fromFEN';
import { evaluatePosition } from '@/domain/chess-ai/evaluation';
import { DEFAULT_LEVEL, LEVELS, LEVEL_IDS, isBotLevel } from '@/domain/chess-ai/levels';
import { resolveIntent, snapshotPosition, restorePosition } from '@/domain/chess-ai/moveIntent';
import { searchBestMove } from '@/domain/chess-ai/search';
import { playCalibrationGame, seededRandom } from '@/domain/chess-ai/calibration';

const testOptions = { ...LEVELS.expert, maxDepth: 2, nodeBudget: 10000, noiseCp: 0 };
const deterministic = { now: () => 0, random: () => 0.5 };
function play(game: Game, from: string, to: string) {
  const move = resolveIntent(game, { from, to });
  expect(move).toBeDefined();
  game.executeMove(move!);
}
describe('chess AI search', () => {
  test('material and positional evaluation start balanced', () => {
    expect(evaluatePosition(createStandardGame())).toBe(0);
    expect(evaluatePosition(createGameFromFEN('4k3/8/8/8/8/8/4Q3/4K3 w - - 0 1'), 'material')).toBe(900);
  });
  test('finds mate in one and scores it above material gains', () => {
    const game = createGameFromFEN('7k/8/5KQ1/8/8/8/8/8 w - - 0 1');
    const before = game.toFEN();
    const result = searchBestMove(game, testOptions, deterministic);
    expect(game.toFEN()).toBe(before);
    expect(game.moveHistory()).toHaveLength(0);
    expect(result.scoreCp).toBeGreaterThan(90000);
    game.executeMove(resolveIntent(game, result.move!)!);
    expect(game.getResult()).toBe(Team.White);
  });
  test('two-ply search avoids the poisoned rook a greedy bot captures', () => {
    const game = createGameFromFEN('3q3k/3r4/8/8/3Q4/8/8/K7 w - - 0 1');
    const greedy = searchBestMove(game, { ...testOptions, maxDepth: 1, evaluation: 'material', quiescence: false }, deterministic);
    const tactical = searchBestMove(game, { ...testOptions, evaluation: 'material' }, deterministic);
    expect(greedy.move).toEqual({ from: 'd4', to: 'd7' });
    expect(tactical.move).not.toEqual(greedy.move);
    expect(tactical.depthCompleted).toBe(2);
  });
  test('returns no move in a terminal draw', () => {
    const game = createGameFromFEN('4k3/8/8/8/8/8/8/4K3 w - - 0 1');
    const result = searchBestMove(game, testOptions, deterministic);
    expect(result.move).toBeNull();
    expect(result.scoreCp).toBe(0);
  });
  test('node and time limits preserve position, history and legal fallback', () => {
    const game = createStandardGame();
    play(game, 'e2', 'e4');
    const before = snapshotPosition(game);
    const limited = searchBestMove(game, { ...testOptions, nodeBudget: 1 }, deterministic);
    expect(limited.nodes).toBe(1);
    expect(limited.limited).toBe(true);
    expect(resolveIntent(game, limited.move!)).toBeDefined();
    let time = 0;
    const timeout = searchBestMove(game, { ...testOptions, timeBudgetMs: 2 }, { now: () => time++ });
    expect(timeout.limited).toBe(true);
    expect(resolveIntent(game, timeout.move!)).toBeDefined();
    expect(snapshotPosition(game)).toEqual(before);
  });
  test('worker snapshots keep repetition history and use coordinates, not object IDs', () => {
    const game = createStandardGame();
    for(let i=0;i<2;i++) {
      play(game, 'g1', 'f3'); play(game, 'g8', 'f6'); play(game, 'f3', 'g1'); play(game, 'f6', 'g8');
    }
    const restored = restorePosition(snapshotPosition(game));
    expect(restored.getResult()).toBe('DRAW');
    expect(restored.toFEN()).toBe(game.toFEN());
    expect(restorePosition(snapshotPosition(game)).moveHistory()).toHaveLength(8);
    expect(() => restorePosition({ ...snapshotPosition(game), expectedFEN: 'bad' })).toThrow('mismatch');
  });
  test('special moves resolve across reconstructed games', () => {
    const game = createGameFromFEN('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
    const move = resolveIntent(game, { from: 'a7', to: 'a8', promotion: PieceType.Knight })!;
    game.executeMove(move);
    const restored = restorePosition(snapshotPosition(game));
    expect(restored.getBoard().getPiece(Position.fromAlgebraic('a8'))?.type).toBe(PieceType.Knight);
    expect(restored.toFEN()).toBe(game.toFEN());
  });
  test('each difficulty yields legal output and bounded resource usage', () => {
    expect(isBotLevel(DEFAULT_LEVEL)).toBe(true);
    expect(isBotLevel('unknown')).toBe(false);
    for (const level of LEVEL_IDS) {
      const game = createStandardGame();
      const config = { ...LEVELS[level], nodeBudget: Math.min(LEVELS[level].nodeBudget, 250) };
      const result = searchBestMove(game, config, { now: () => 0, random: seededRandom(7) });
      expect(resolveIntent(game, result.move!)).toBeDefined();
      expect(result.nodes <= config.nodeBudget).toBe(true);
      expect(result.depthCompleted <= config.maxDepth).toBe(true);
    }
  });
  test('bot-vs-bot calibration is reproducible and counts unfinished games separately', () => {
    const fen = createStandardGame().toFEN();
    const first = playCalibrationGame(fen, 'novice', 'intermediate', 17, 4, 100);
    expect(playCalibrationGame(fen, 'novice', 'intermediate', 17, 4, 100)).toEqual(first);
    expect(first.plies).toBe(4);
    expect(first.result).toBeNull();
  });
});
