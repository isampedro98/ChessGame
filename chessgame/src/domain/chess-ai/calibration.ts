import { Team, type GameResult } from '@/domain/chess';
import { createGameFromFEN } from '@/domain/chess/fromFEN';
import { LEVELS, type BotLevel } from './levels';
import { resolveIntent } from './moveIntent';
import { searchBestMove } from './search';

export type CalibrationGame = {
  white: BotLevel; black: BotLevel; result: GameResult;
  plies: number; nodes: number; depths: number[];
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
  while (game.getResult() === null && depths.length < maxPlies) {
    const configuration = LEVELS[game.getTurn() === Team.White ? white : black];
    const result = searchBestMove(game, { ...configuration, nodeBudget: Math.min(configuration.nodeBudget, nodeCap) },
      { now: () => 0, random });
    if (!result.move) throw new Error('Bot did not return a legal move in a non-terminal position');
    const move = resolveIntent(game, result.move);
    if (!move) throw new Error('Bot returned an illegal move');
    game.executeMove(move);
    nodes += result.nodes;
    depths.push(result.depthCompleted);
  }
  return { white, black, result: game.getResult(), plies: depths.length, nodes, depths };
}
