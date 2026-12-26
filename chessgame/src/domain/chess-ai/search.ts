import { EnPassantMove, PieceType, PromotionMove, Team, type Game, type Move } from '@/domain/chess';
import { evaluatePosition, VALUES } from './evaluation';
import { intentKey, toIntent, type MoveIntent } from './moveIntent';
import type { SearchOptions } from './levels';

const MATE = 100_000;
const ABORT = Symbol('search budget');
export type SearchResult = {
  move: MoveIntent | null;
  scoreCp: number | null;
  depthCompleted: number;
  nodes: number;
  elapsedMs: number;
  limited: boolean;
};
type Dependencies = { now?: () => number; random?: () => number };
function allMoves(game: Game): Move[] {
  return game.getBoard().getPiecesByTeam(game.getTurn()).flatMap(piece => game.generateMovesFor(piece.id));
}
function movePriority(game: Game, move: Move): number {
  const board = game.getBoard();
  const victim = board.getPiece(move.to);
  const attacker = board.getPiece(move.from);
  const capture = victim ? VALUES[victim.type] : move instanceof EnPassantMove ? VALUES[PieceType.Pawn] : 0;
  const promotion = move instanceof PromotionMove ? VALUES[move.promotionType] : 0;
  return capture * 10 - (capture && attacker ? VALUES[attacker.type] : 0) + promotion * 10;
}
function orderedMoves(game: Game, previous?: string): Move[] {
  return allMoves(game).map(move => ({
    move, key: intentKey(toIntent(move)), priority: movePriority(game, move),
  })).sort((a, b) => Number(b.key === previous) - Number(a.key === previous) || b.priority - a.priority || a.key.localeCompare(b.key))
    .map(entry => entry.move);
}

/**
 * Iterative-deepening negamax with alpha-beta pruning. Every make is paired with
 * an undo, including on timeout. Search a private game in the worker.
 */
export function searchBestMove(game: Game, options: SearchOptions, dependencies: Dependencies = {}): SearchResult {
  const now = dependencies.now ?? (() => performance.now());
  const random = dependencies.random ?? Math.random;
  const start = now();
  const deadline = start + Math.max(0, options.timeBudgetMs);
  const maxDepth = Math.max(1, Math.min(8, Math.floor(options.maxDepth)));
  const nodeBudget = Math.max(1, Math.floor(options.nodeBudget));
  let nodes = 0, depthCompleted = 0, limited = false;
  const terminal = game.getResult();
  if (terminal) return { move: null, scoreCp: terminal === 'DRAW' ? 0 : terminal === game.getTurn() ? MATE : -MATE, depthCompleted, nodes, elapsedMs: now() - start, limited };
  const root = orderedMoves(game);
  let best = root[0] ? toIntent(root[0]) : null;
  let scoreCp: number | null = null;

  const checkBudget = () => {
    if (nodes >= nodeBudget || now() >= deadline) throw ABORT;
  };
  function negamax(depth: number, alpha: number, beta: number, ply: number): number {
    checkBudget();
    nodes++;
    const result = game.getResult();
    if (result === 'DRAW') return 0;
    if (result) return result === game.getTurn() ? MATE - ply : -MATE + ply;
    if (depth === 0) return evaluatePosition(game, options.evaluation) * (game.getTurn() === Team.White ? 1 : -1);
    let bestScore = -Infinity;
    for (const move of orderedMoves(game)) {
      checkBudget();
      game.executeMove(move);
      let value: number;
      try { value = -negamax(depth - 1, -beta, -alpha, ply + 1); }
      finally { game.undoLastMove(); }
      bestScore = Math.max(bestScore, value);
      alpha = Math.max(alpha, value);
      if (alpha >= beta) break;
    }
    return bestScore;
  }

  for (let depth = 1; depth <= maxDepth && best; depth++) {
    try {
      let alpha = -Infinity;
      let iterationBest: MoveIntent = best;
      let iterationScore = -Infinity;
      let bestRank = -Infinity;
      const prior = intentKey(best);
      const iterationMoves = [...root].sort((a, b) => Number(intentKey(toIntent(b)) === prior) - Number(intentKey(toIntent(a)) === prior));
      for (const move of iterationMoves) {
        checkBudget();
        game.executeMove(move);
        let score: number;
        try {
          // Weak levels use exact depth-1 scores plus bounded noise, not unreliable cutoff bounds.
          score = -negamax(depth - 1, -Infinity, depth === 1 && options.noiseCp > 0 ? Infinity : -alpha, 1);
        } finally { game.undoLastMove(); }
        const noise = depth === 1 && Math.abs(score) < MATE / 2 ? (random() * 2 - 1) * options.noiseCp : 0;
        const rank = score + noise;
        if (rank > bestRank) { iterationBest = toIntent(move); iterationScore = score; bestRank = rank; }
        alpha = Math.max(alpha, score);
      }
      best = iterationBest;
      scoreCp = iterationScore;
      depthCompleted = depth;
      if (scoreCp >= MATE - depth) break;
    } catch (error) {
      if (error !== ABORT) throw error;
      limited = true;
      break;
    }
  }
  return { move: best, scoreCp, depthCompleted, nodes, elapsedMs: Math.round(now() - start), limited };
}
