import { test, expect } from 'vitest';
import { createGameFromFEN } from '@/domain/chess/fromFEN';
import { Team } from '@/domain/chess';
import { LEVEL_IDS, LEVELS } from '@/domain/chess-ai/levels';
import { CALIBRATION_POSITIONS, EXPANDED_CALIBRATION_POSITIONS, HOLDOUT_CALIBRATION_POSITIONS, playCalibrationGame, seededRandom, summarizeMatches, summarizeMeasurements, summarizeScoreUncertainty, type CalibrationGame, type MoveMeasurement } from '@/domain/chess-ai/calibration';
import { searchBestMove } from '@/domain/chess-ai/search';
import { resolveIntent } from '@/domain/chess-ai/moveIntent';

test('calibration reports unfinished games and per-color depth without inflating scores', () => {
  const template = { white: 'expert', black: 'advanced', nodes: 20, plies: 2, depths: [3, 2], whiteDepths: [3], blackDepths: [2] } as const;
  const matches: CalibrationGame[] = ([Team.White, Team.Black, 'DRAW', null] as const).map(result => ({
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
    const trap = run('3q4/3r3k/8/8/3Q4/8/8/K7 w - - 0 1');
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

test('expanded calibration reports fallback, timing and unfinished score bounds separately', () => {
  const telemetry: MoveMeasurement[] = [
    { level: 'expert', nodes: 200, depth: 0, limited: true, fallback: true, qDepthLimitHits: 1, elapsedMs: 3 },
    { level: 'expert', nodes: 100, depth: 2, limited: false, fallback: false, qDepthLimitHits: 0, elapsedMs: 6 },
  ];
  expect(summarizeMeasurements(telemetry).expert).toMatchObject({
    moves: 2, meanNodes: 150, meanDepth: 1, limited: 1, fallbacks: 1, medianMs: 3, p95Ms: 6,
  });
  const match: CalibrationGame = { white: 'expert', black: 'advanced', result: Team.White, nodes: 3, plies: 1, depths: [1], whiteDepths: [1], blackDepths: [] };
  const clusters = [[match], [{ ...match, result: null }]];
  expect(summarizeScoreUncertainty('expert', 'advanced', clusters)).toMatchObject({ bounds: [0.5, 1], conditional95: [1, 1], clusters: 2 });
  expect(summarizeScoreUncertainty('expert', 'advanced', [[{ ...match, result: null }]])).toMatchObject({ bounds: [0, 1], conditional95: null });
  const observed: MoveMeasurement[] = [];
  const a = playCalibrationGame(CALIBRATION_POSITIONS[0].fen, 'novice', 'beginner', 123, 4, 100, m => observed.push(m));
  expect(a).toEqual(playCalibrationGame(CALIBRATION_POSITIONS[0].fen, 'novice', 'beginner', 123, 4, 100));
  expect(observed).toHaveLength(a.plies);
});

test('expanded full-preset paired calibration (opt-in)', () => {
  const profile = process.env.CHESS_CALIBRATE;
  if (profile !== 'expanded' && profile !== 'expanded-baseline' && profile !== 'focused' && profile !== 'holdout') return;
  const positions = profile === 'holdout' ? HOLDOUT_CALIBRATION_POSITIONS : profile === 'focused' ? EXPANDED_CALIBRATION_POSITIONS.slice(0, 2) : EXPANDED_CALIBRATION_POSITIONS;
  const noisySeeds = profile === 'holdout' ? [789, 20261228] : [123, 456];
  const staticFallback = profile !== 'expanded-baseline';
  const measurements: MoveMeasurement[] = [];
  const rows = [];
  console.log('EXPANDED_CONFIG', JSON.stringify({ profile, positions, levels: LEVELS, staticFallback, nodeCap: 'preset only', seeds: noisySeeds }));
  for (let i = 1; i < LEVEL_IDS.length; i++) {
    const stronger = LEVEL_IDS[i], weaker = LEVEL_IDS[i - 1];
    // Replicate noisy pairings; zero-noise replicates are identical under node budgets.
    const seeds = LEVELS[stronger].noiseCp || LEVELS[weaker].noiseCp ? noisySeeds : [noisySeeds[0]];
    const clusters = positions.map(({ id, fen, maxPlies }) => {
      const matches = [];
      for (const seed of seeds) for (const strongerWhite of [true, false]) {
        const match = playCalibrationGame(fen, strongerWhite ? stronger : weaker, strongerWhite ? weaker : stronger, seed, maxPlies, Infinity, m => measurements.push(m), { staticFallback });
        matches.push(match);
        console.log('EXPANDED_MATCH', JSON.stringify({ position: id, seed, ...match }));
      }
      return matches;
    });
    const row = { ...summarizeMatches(stronger, weaker, clusters.flat()), ...summarizeScoreUncertainty(stronger, weaker, clusters) };
    rows.push(row);
    console.log('EXPANDED_PAIR', JSON.stringify(row));
    expect(clusters.flat()).toHaveLength(positions.length * seeds.length * 2);
  }
  console.log('EXPANDED_SUMMARY', JSON.stringify(rows));
  console.log('EXPANDED_TELEMETRY', JSON.stringify(summarizeMeasurements(measurements)));
}, 1_800_000);
