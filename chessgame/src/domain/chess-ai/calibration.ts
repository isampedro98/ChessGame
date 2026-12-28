import { Team, type GameResult } from '@/domain/chess';
import { createGameFromFEN } from '@/domain/chess/fromFEN';
import { LEVELS, type BotLevel, type SearchOptions } from './levels';
import { resolveIntent } from './moveIntent';
import { searchBestMove } from './search';

export type MoveMeasurement = {
  level: BotLevel; nodes: number; depth: number; limited: boolean;
  elapsedMs: number; fallback: boolean; qDepthLimitHits: number; fallbackKind?: 'ordered' | 'static' | null;
};
export type CalibrationGame = {
  white: BotLevel; black: BotLevel; result: GameResult;
  plies: number; nodes: number; depths: number[]; whiteDepths: number[]; blackDepths: number[];
};

/** Repeatable pseudo-random source for tests and offline bot tournaments. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** No clocks: node cap is deterministic. Null result is unfinished, not a draw. */
export function playCalibrationGame(
  fen: string, white: BotLevel, black: BotLevel, seed: number, maxPlies = 80, nodeCap = 3000, observe?: (measurement: MoveMeasurement) => void,
  comparison?: Pick<SearchOptions, 'staticFallback'>,
): CalibrationGame {
  const game = createGameFromFEN(fen);
  const random = seededRandom(seed);
  let nodes = 0;
  const depths: number[] = [];
  const whiteDepths: number[] = [], blackDepths: number[] = [];
  while (game.getResult() === null && depths.length < maxPlies) {
    const level = game.getTurn() === Team.White ? white : black;
    const configuration = LEVELS[level];
    const started = observe ? performance.now() : 0;
    const result = searchBestMove(game, { ...configuration, ...comparison, nodeBudget: Math.min(configuration.nodeBudget, nodeCap) },
      { now: () => 0, random });
    observe?.({
      level, nodes: result.nodes, depth: result.depthCompleted, limited: result.limited,
      fallback: result.depthCompleted === 0, fallbackKind: result.diagnostics.fallback, qDepthLimitHits: result.diagnostics.qDepthLimitHits,
      elapsedMs: performance.now() - started,
    });
    if (!result.move) throw new Error('Bot did not return a legal move in a non-terminal position');
    const move = resolveIntent(game, result.move);
    if (!move) throw new Error('Bot returned an illegal move');
    (game.getTurn() === Team.White ? whiteDepths : blackDepths).push(result.depthCompleted);
    game.executeMove(move);
    nodes += result.nodes;
    depths.push(result.depthCompleted);
  }
  return { white, black, result: game.getResult(), plies: depths.length, nodes, depths, whiteDepths, blackDepths };
}

export type CalibrationSummary = {
  stronger: BotLevel; weaker: BotLevel; wins: number; draws: number; losses: number;
  unfinished: number; score: number | null; completion: number;
  strongerMeanDepth: number | null; weakerMeanDepth: number | null; totalNodes: number;
};
export function summarizeMatches(stronger: BotLevel, weaker: BotLevel, matches: CalibrationGame[]): CalibrationSummary {
  let wins = 0, draws = 0, losses = 0, unfinished = 0, totalNodes = 0;
  const strongerDepths: number[] = [], weakerDepths: number[] = [];
  for (const match of matches) {
    if (!((match.white === stronger && match.black === weaker) || (match.black === stronger && match.white === weaker))) {
      throw new Error('Calibration match does not belong to the pair');
    }
    if (match.result === null) unfinished++;
    else if (match.result === 'DRAW') draws++;
    else if (match.result === (match.white === stronger ? Team.White : Team.Black)) wins++;
    else losses++;
    totalNodes += match.nodes;
    strongerDepths.push(...(match.white === stronger ? match.whiteDepths : match.blackDepths));
    weakerDepths.push(...(match.white === weaker ? match.whiteDepths : match.blackDepths));
  }
  const finished = wins + draws + losses;
  const mean = (values: number[]) => values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
  return {
    stronger, weaker, wins, draws, losses, unfinished,
    score: finished ? (wins + draws / 2) / finished : null,
    completion: matches.length ? finished / matches.length : 0,
    strongerMeanDepth: mean(strongerDepths), weakerMeanDepth: mean(weakerDepths), totalNodes,
  };
}

/** Exact positions and settings are included in reports for independent reruns. */
export const CALIBRATION_POSITIONS = [
  { id: 'initial', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' },
  { id: 'midgame', fen: 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1' },
  { id: 'rook-endgame', fen: '8/5pk1/6p1/8/8/4P1P1/5PK1/3R3r w - - 0 1' },
  { id: 'pawn-endgame', fen: '8/5pk1/6p1/8/4P3/6P1/5PK1/8 w - - 0 1' },
] as const;

/** Actual wall-clock telemetry is descriptive; it never controls the deterministic match. */
export function summarizeMeasurements(measurements: MoveMeasurement[]) {
  return Object.fromEntries([...new Set(measurements.map(move => move.level))].map(level => {
    const moves = measurements.filter(move => move.level === level);
    const times = moves.map(move => move.elapsedMs).sort((a, b) => a - b);
    const percentile = (p: number) => times[Math.ceil(times.length * p) - 1];
    return [level, {
      moves: moves.length, meanDepth: moves.reduce((sum, m) => sum + m.depth, 0) / moves.length,
      meanNodes: moves.reduce((sum, m) => sum + m.nodes, 0) / moves.length,
      limited: moves.filter(m => m.limited).length, fallbacks: moves.filter(m => m.fallback).length,
      staticFallbacks: moves.filter(m => m.fallbackKind === 'static').length,
      orderedFallbacks: moves.filter(m => m.fallbackKind === 'ordered').length,
      qDepthLimitHits: moves.reduce((sum, m) => sum + m.qDepthLimitHits, 0),
      medianMs: percentile(0.5), p95Ms: percentile(0.95),
      overTimeBudget: moves.filter(m => m.elapsedMs >= LEVELS[level].timeBudgetMs).length,
    }];
  }));
}

/**
 * Resample distinct starting positions as whole clusters, retaining swapped colors
 * and seeds together. Descriptive interval for this corpus, not a population Elo CI.
 * Unfinished games are excluded from conditional score, with separate worst/best bounds.
 */
export function summarizeScoreUncertainty(stronger: BotLevel, weaker: BotLevel, clusters: CalibrationGame[][]) {
  const summary = summarizeMatches(stronger, weaker, clusters.flat());
  const total = summary.wins + summary.draws + summary.losses + summary.unfinished;
  const points = summary.wins + summary.draws / 2;
  const bounds = total ? [points / total, (points + summary.unfinished) / total] : null;
  if (clusters.length < 2 || summary.score === null) return { bounds, conditional95: null, clusters: clusters.length };
  const random = seededRandom(20261227);
  const scores: number[] = [];
  for (let i = 0; i < 2000; i++) {
    const sample = clusters.flatMap(() => clusters[Math.floor(random() * clusters.length)]);
    const score = summarizeMatches(stronger, weaker, sample).score;
    if (score !== null) scores.push(score);
  }
  scores.sort((a, b) => a - b);
  const quantile = (p: number) => scores[Math.floor((scores.length - 1) * p)];
  return { bounds, conditional95: scores.length ? [quantile(0.025), quantile(0.975)] : null, clusters: clusters.length };
}

/** Diverse compact endgames and two deliberately short opening/middlegame probes. */
export const EXPANDED_CALIBRATION_POSITIONS = [
  ...CALIBRATION_POSITIONS.map(p => ({ ...p, maxPlies: p.id.endsWith('endgame') ? 100 : 12 })),
  { id: 'minor-endgame', fen: '8/5pk1/6p1/8/2N1P3/6P1/5PK1/4b3 w - - 0 1', maxPlies: 100 },
  { id: 'promotion-endgame', fen: '8/4k1P1/8/8/8/8/1p2K3/8 w - - 0 1', maxPlies: 100 },
] as const;

/** Predeclared holdout: none of these starting positions were in the 72-game baseline. */
export const HOLDOUT_CALIBRATION_POSITIONS = [
  { id: 'open-knights', fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', maxPlies: 12 },
  { id: 'castled-midgame', fen: 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 1', maxPlies: 12 },
  { id: 'locked-pawns', fen: '8/8/5k2/4p3/3pP3/3P4/5K2/8 w - - 0 1', maxPlies: 100 },
  { id: 'opposite-rooks', fen: '8/6k1/6p1/3r4/4P3/5K2/5P2/3R4 b - - 0 1', maxPlies: 100 },
  { id: 'extra-pawn', fen: '8/8/3k4/1p3p2/1P3P2/3K4/6P1/8 w - - 0 1', maxPlies: 100 },
  { id: 'bishop-knight', fen: '8/2k5/2p5/8/3P4/3K4/2B5/6n1 b - - 0 1', maxPlies: 100 },
] as const;
