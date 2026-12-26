import { Team, type GameResult } from '@/domain/chess';
import { createGameFromFEN } from '@/domain/chess/fromFEN';
import { LEVELS, type BotLevel } from './levels';
import { resolveIntent } from './moveIntent';
import { searchBestMove } from './search';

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
  fen: string, white: BotLevel, black: BotLevel, seed: number, maxPlies = 80, nodeCap = 3000,
): CalibrationGame {
  const game = createGameFromFEN(fen);
  const random = seededRandom(seed);
  let nodes = 0;
  const depths: number[] = [];
  const whiteDepths: number[] = [], blackDepths: number[] = [];
  while (game.getResult() === null && depths.length < maxPlies) {
    const configuration = LEVELS[game.getTurn() === Team.White ? white : black];
    const result = searchBestMove(game, { ...configuration, nodeBudget: Math.min(configuration.nodeBudget, nodeCap) },
      { now: () => 0, random });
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
