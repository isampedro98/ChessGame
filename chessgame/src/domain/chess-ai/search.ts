import { EnPassantMove, PieceType, PromotionMove, Team, type Game, type Move } from '@/domain/chess';
import { evaluatePosition, VALUES } from './evaluation';
import { intentKey, toIntent, type MoveIntent } from './moveIntent';
import type { SearchOptions } from './levels';

import { MATE, TranspositionTable } from './transpositionTable';
const ABORT = Symbol('search budget');
const Q_ABORT = Symbol('unresolved check at tactical cap');
export type RankedRootMove = { move: MoveIntent; scoreCp: number; reply?: MoveIntent };
export type SearchResult = {
  move: MoveIntent | null;
  scoreCp: number | null;
  playedScoreCp?: number | null;
  /** Exact full-window root values at the last fully completed iteration; opt-in only. */
  rankedMoves?: RankedRootMove[];
  depthCompleted: number;
  nodes: number;
  elapsedMs: number;
  limited: boolean;
  diagnostics: {
    qNodes: number;
    qDepthLimitHits: number;
    ttHits: number;
    ttCutoffs: number;
    ttSize: number;
    /** Explicitly distinguish a static fallback from a completed tactical iteration. */
    fallback: 'ordered' | 'static' | null;
  };
};
type Dependencies = { now?: () => number; random?: () => number; compareMove?: MoveIntent; rankRoot?: boolean };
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
function orderedMoves(game: Game, previous?: string, tacticalOnly = false): Move[] {
  return allMoves(game).filter(move => !tacticalOnly || move instanceof EnPassantMove ||
    move instanceof PromotionMove || game.getBoard().getPiece(move.to)).map(move => ({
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
  const qEnabled = options.quiescence !== false;
  const qDepthCap = Math.max(0, Math.min(12, Math.floor(options.maxQuiescenceDepth ?? 6)));
  const tt = options.transpositionTable === false ? null :
    new TranspositionTable(Math.max(0, Math.min(65536, Math.floor(options.ttMaxEntries ?? 8192))));
  const diagnostics: SearchResult['diagnostics'] = { qNodes: 0, qDepthLimitHits: 0, ttHits: 0, ttCutoffs: 0, ttSize: 0, fallback: null };
  const terminal = game.getResult();
  if (terminal) return { move: null, scoreCp: terminal === 'DRAW' ? 0 : terminal === game.getTurn() ? MATE : -MATE, depthCompleted, nodes, elapsedMs: now() - start, limited, diagnostics };
  const root = orderedMoves(game);
  const compareKey = dependencies.compareMove && intentKey(dependencies.compareMove);
  if (compareKey && (options.noiseCp !== 0 || !root.some(move => intentKey(toIntent(move)) === compareKey)))
    throw new Error('Comparison requires a legal move and noise-free search');
  if (dependencies.rankRoot && options.noiseCp !== 0) throw new Error('Root ranking requires noise-free search');
  let rankedMoves: RankedRootMove[] = [];
  let rootReply: MoveIntent | undefined;
  let playedScoreCp: number | null = null;
  let best = root[0] ? toIntent(root[0]) : null;
  let scoreCp: number | null = null;

  const checkBudget = () => {
    if (nodes >= nodeBudget || now() >= deadline) throw ABORT;
  };
  const staticScore = () => evaluatePosition(game, options.evaluation) * (game.getTurn() === Team.White ? 1 : -1);
  function terminalScore(ply: number): number | null {
    const result = game.getResult();
    if (result === 'DRAW') return 0;
    return result ? result === game.getTurn() ? MATE - ply : -MATE + ply : null;
  }

  function quiescence(alpha: number, beta: number, ply: number, tacticalDepth: number): number {
    checkBudget();
    nodes++;
    diagnostics.qNodes++;
    const terminal = terminalScore(ply);
    if (terminal !== null) return terminal;
    const inCheck = game.isKingInCheck(game.getTurn());
    let bestScore = -Infinity;
    if (!inCheck) {
      bestScore = staticScore();
      if (bestScore >= beta) return bestScore;
      alpha = Math.max(alpha, bestScore);
    }
    if (tacticalDepth >= qDepthCap) {
      diagnostics.qDepthLimitHits++;
      // Never pretend that a position in check is quiet. Discard this
      // iteration if a forced evasion cannot be searched within the cap.
      if (inCheck) throw Q_ABORT;
      return bestScore;
    }
    for (const move of orderedMoves(game, undefined, !inCheck)) {
      checkBudget();
      game.executeMove(move);
      let value: number;
      try { value = -quiescence(-beta, -alpha, ply + 1, tacticalDepth + 1); }
      finally { game.undoLastMove(); }
      bestScore = Math.max(bestScore, value);
      alpha = Math.max(alpha, value);
      if (alpha >= beta) break;
    }
    return bestScore;
  }

  function negamax(depth: number, alpha: number, beta: number, ply: number, extendTactics = qEnabled): number {
    if (depth === 0 && extendTactics) return quiescence(alpha, beta, ply, 0);
    checkBudget();
    nodes++;
    const terminal = terminalScore(ply);
    if (terminal !== null) return terminal;
    if (depth === 0) return staticScore();

    const originalAlpha = alpha;
    const hash = game.getZobristHash();
    const identity = game.getSearchPositionIdentity();
    let context: string | undefined;
    const drawContext = () => context ??= game.getSearchRepetitionContext();
    const cached = tt?.probe(hash, identity, drawContext, depth, alpha, beta, ply);
    if (cached?.bestMove) diagnostics.ttHits++;
    if (cached?.score !== undefined) {
      diagnostics.ttCutoffs++;
      if (dependencies.rankRoot && ply === 1 && cached.bestMove) {
        const reply = allMoves(game).find(move => intentKey(toIntent(move)) === cached.bestMove);
        if (reply) rootReply = toIntent(reply);
      }
      return cached.score;
    }
    let bestScore = -Infinity;
    let bestMove = '';
    for (const move of orderedMoves(game, cached?.bestMove)) {
      checkBudget();
      game.executeMove(move);
      let value: number;
      try { value = -negamax(depth - 1, -beta, -alpha, ply + 1); }
      finally { game.undoLastMove(); }
      if (value > bestScore) {
        bestScore = value;
        bestMove = intentKey(toIntent(move));
        if (dependencies.rankRoot && ply === 1) rootReply = toIntent(move);
      }
      alpha = Math.max(alpha, value);
      if (alpha >= beta) break;
    }
    if (tt && bestMove) {
      tt.store(hash, {
        identity, context: drawContext(), depth, score: bestScore, bestMove,
        bound: bestScore <= originalAlpha ? 'UPPER' : bestScore >= beta ? 'LOWER' : 'EXACT',
      }, ply);
      diagnostics.ttSize = tt.size;
    }
    return bestScore;
  }

  for (let depth = 1; depth <= maxDepth && best; depth++) {
    try {
      let alpha = -Infinity;
      let iterationBest: MoveIntent = best;
      let iterationScore = -Infinity;
      let bestRank = -Infinity;
      let iterationPlayed: number | null = null;
      const iterationRanked: RankedRootMove[] = [];
      const prior = intentKey(best);
      const iterationMoves = [...root].sort((a, b) => Number(intentKey(toIntent(b)) === prior) - Number(intentKey(toIntent(a)) === prior));
      for (const move of iterationMoves) {
        checkBudget();
        game.executeMove(move);
        let score: number;
        rootReply = undefined;
        try {
          // Weak levels use exact depth-1 scores plus bounded noise, not unreliable cutoff bounds.
          score = -negamax(depth - 1, -Infinity, dependencies.rankRoot || intentKey(toIntent(move)) === compareKey || (depth === 1 && options.noiseCp > 0) ? Infinity : -alpha, 1);
        } finally { game.undoLastMove(); }
        if (dependencies.rankRoot) iterationRanked.push({ move: toIntent(move), scoreCp: score, ...(rootReply ? { reply: rootReply } : {}) });
        if (intentKey(toIntent(move)) === compareKey) iterationPlayed = score;
        const noise = depth === 1 && Math.abs(score) < MATE / 2 ? (random() * 2 - 1) * options.noiseCp : 0;
        const rank = score + noise;
        if (rank > bestRank) { iterationBest = toIntent(move); iterationScore = score; bestRank = rank; }
        alpha = Math.max(alpha, score);
      }
      best = iterationBest;
      scoreCp = iterationScore;
      playedScoreCp = iterationPlayed;
      if (dependencies.rankRoot) rankedMoves = iterationRanked.sort((a, b) => b.scoreCp - a.scoreCp);
      depthCompleted = depth;
      if (scoreCp >= MATE - depth) break;
    } catch (error) {
      if (error !== ABORT && error !== Q_ABORT) throw error;
      limited = true;
      // A tactical cap can fail long before exhausting the budget. If no
      // iteration finished, spend remaining budget on a complete static
      // one-ply fallback, rather than returning the first ordered move.
      // Never publish its score/depth as a completed quiescence iteration.
      if (depthCompleted === 0 && error === Q_ABORT && options.staticFallback !== false) {
        try {
          let fallback: MoveIntent | null = null;
          let fallbackScore = -Infinity;
          for (const move of root) {
            checkBudget();
            game.executeMove(move);
            let value: number;
            try { value = -negamax(0, -Infinity, Infinity, 1, false); }
            finally { game.undoLastMove(); }
            if (value > fallbackScore) {
              fallbackScore = value;
              fallback = toIntent(move);
            }
          }
          if (fallback) {
            best = fallback;
            diagnostics.fallback = 'static';
          }
        } catch (fallbackError) {
          if (fallbackError !== ABORT) throw fallbackError;
        }
      }
      break;
    }
  }
  if (best && depthCompleted === 0 && diagnostics.fallback === null) diagnostics.fallback = 'ordered';
  return { move: best, scoreCp, ...(dependencies.rankRoot ? { rankedMoves } : {}), ...(compareKey ? { playedScoreCp } : {}), depthCompleted, nodes, elapsedMs: Math.round(now() - start), limited, diagnostics };
}
