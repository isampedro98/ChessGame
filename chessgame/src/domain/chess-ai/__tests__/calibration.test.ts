import { test, expect } from 'vitest';
import { createGameFromFEN } from '@/domain/chess/fromFEN';
import { Team } from '@/domain/chess';
import { LEVEL_IDS, LEVELS } from '@/domain/chess-ai/levels';
import { CALIBRATION_POSITIONS, playCalibrationGame, seededRandom, summarizeMatches, type CalibrationGame } from '@/domain/chess-ai/calibration';
import { searchBestMove } from '@/domain/chess-ai/search';
import { resolveIntent } from '@/domain/chess-ai/moveIntent';

test('calibration reports unfinished games and per-color depth without inflating scores', () => {
  const template = { white: 'expert', black: 'advanced', nodes: 20, plies: 2, depths: [3, 2], whiteDepths: [3], blackDepths: [2] } as const;
  const matches: CalibrationGame[] = [Team.White, Team.Black, 'DRAW', null].map(result => ({
    ...template, result, depths: [3, 2], whiteDepths: [3], blackDepths: [2],
  }));
  const summary = summarizeMatches('expert', 'advanced', matches);
  expect([summary.wins, summary.losses, summary.draws, summary.unfinished]).toEqual([1, 1, 1, 1]);
  expect(summary.score).toBe(0.5);
  expect(summary.completion).toBe(0.75);
  expect(summary.strongerMeanDepth).toBe(3);
  expect(summarizeMatches('expert', 'advanced', [matches[3]]).score).toBeNull();
  const swapped = summarizeMatches('expert', 'advanced', [{ ...matches[0], white: 'advanced', black: 'expert' }]);
  expect(swapped.losses).toBe(1);
  expect(swapped.strongerMeanDepth).toBe(2);
});

test('tactical calibration smoke: mate and poisoned rook by level', () => {
  const rows = LEVEL_IDS.map(level => {
    const run = (fen: string) => {
      const game = createGameFromFEN(fen);
      const result = searchBestMove(game, LEVELS[level], { now: () => 0, random: seededRandom(123) });
      game.executeMove(resolveIntent(game, result.move!)!);
      return { game, result };
    };
    const mate = run('7k/8/5KQ1/8/8/8/8/8 w - - 0 1');
    const trap = run('3q3k/3r4/8/8/3Q4/8/8/K7 w - - 0 1');
    expect(mate.game.getResult()).toBe(Team.White);
    return { level, mateInOne: true, avoidsPoisonedRook: trap.result.move?.to !== 'd7', trapDepth: trap.result.depthCompleted };
  });
  expect(rows[2].avoidsPoisonedRook).toBe(true);
  console.log('TACTICS', JSON.stringify(rows));
}, 20_000); // Deterministic node budgets, not a wall-clock benchmark; tolerate slow CI hosts.

// CHESS_CALIBRATE=quick|endgames|full npm run calibrate
test('paired adjacent-level calibration matrix (opt-in)', () => {
  const profile = process.env.CHESS_CALIBRATE;
  if (profile !== 'quick' && profile !== 'endgames' && profile !== 'full' && profile !== '1') return;
  const full = profile === 'full';
  const seeds = full ? [123, 456, 789] : [123];
  const maxPlies = full ? 160 : profile === 'endgames' ? 100 : 24;
  const nodeCap = full ? 16000 : profile === 'endgames' ? 1200 : 600;
  const positions = full ? CALIBRATION_POSITIONS : CALIBRATION_POSITIONS.filter(p => p.id.endsWith('endgame'));
  const rows = [];
  console.log('CALIBRATION_CONFIG', JSON.stringify({ profile, positions, seeds, maxPlies, nodeCap, levels: LEVELS }));
  for (let i = 1; i < LEVEL_IDS.length; i++) {
    const stronger = LEVEL_IDS[i], weaker = LEVEL_IDS[i - 1];
    const matches: CalibrationGame[] = [];
    for (const { id, fen } of positions) for (const seed of seeds) {
      for (const strongerWhite of [true, false]) {
        const match = playCalibrationGame(fen, strongerWhite ? stronger : weaker, strongerWhite ? weaker : stronger, seed, maxPlies, nodeCap);
        console.log('CALIBRATION_MATCH', JSON.stringify({ position: id, seed, ...match }));
        matches.push(match);
      }
    }
    const summary = summarizeMatches(stronger, weaker, matches);
    rows.push(summary);
    expect(summary.wins + summary.losses + summary.draws + summary.unfinished).toBe(positions.length * seeds.length * 2);
  }
  console.log('CALIBRATION_SUMMARY', JSON.stringify(rows));
}, 1_800_000);
