import { CastleMove, PieceType, Team, type Game } from '@/domain/chess';
import { intentKey, resolveIntent, restorePosition, type MoveIntent, type SearchPosition } from './moveIntent';
import { searchBestMove, type RankedRootMove } from './search';
import { evaluatePosition } from './evaluation';
import { MATE } from './transpositionTable';
import type { SearchOptions } from './levels';

export const COACH_OPTIONS: SearchOptions = {
  maxDepth: 3, timeBudgetMs: 1200, nodeBudget: 12000, evaluation: 'positional',
  noiseCp: 0, maxQuiescenceDepth: 8,
};
export type CoachObjective = 'mate' | 'mate-search' | 'escape-check' | 'promotion' | 'capture' | 'check' | 'castle' | 'develop' | 'centralize' | 'position';
export type CoachCandidate = RankedRootMove & {
  piece: PieceType; objective: CoachObjective; captured?: PieceType;
  givesCheck: boolean; immediateMate: boolean; materialDeltaCp: number;
  positionalDeltaCp: number;
};
export type CoachReport = {
  turn: Team; depth: number; nodes: number; elapsedMs: number; limited: boolean;
  candidates: CoachCandidate[];
};
const distance = (row: number, column: number) => Math.abs(row - 3.5) + Math.abs(column - 3.5);
function describe(game: Game, ranked: RankedRootMove): CoachCandidate {
  const move = resolveIntent(game, ranked.move);
  if (!move) throw new Error('Illegal coach move');
  const piece = game.getBoard().getPiece(move.from)!.type;
  const turn = game.getTurn(), sign = turn === Team.White ? 1 : -1;
  const inCheck = game.isKingInCheck(turn);
  const material = evaluatePosition(game, 'material');
  const positional = evaluatePosition(game, 'positional') - material;
  const minor = piece === PieceType.Knight || piece === PieceType.Bishop;
  const develop = minor && move.from.row === (turn === Team.White ? 0 : 7) && move.to.row !== move.from.row;
  const centralize = minor && distance(move.to.row, move.to.column) < distance(move.from.row, move.from.column);
  game.executeMove(move);
  try {
    const captured = game.moveHistory().at(-1)?.resolution.capturedPiece?.type;
    const givesCheck = game.isKingInCheck(game.getTurn());
    const immediateMate = givesCheck && game.getResult() === turn;
    const materialAfter = evaluatePosition(game, 'material');
    const objective: CoachObjective = immediateMate ? 'mate' : ranked.scoreCp > MATE / 2 ? 'mate-search' : inCheck ? 'escape-check' : ranked.move.promotion ? 'promotion' :
      captured ? 'capture' : givesCheck ? 'check' : move instanceof CastleMove ? 'castle' : develop ? 'develop' : centralize ? 'centralize' : 'position';
    if (ranked.reply && (game.getResult() !== null || !resolveIntent(game, ranked.reply))) throw new Error('Illegal coach reply');
    return { ...ranked, piece, objective, ...(captured ? { captured } : {}), givesCheck, immediateMate,
      materialDeltaCp: sign * (materialAfter - material),
      positionalDeltaCp: sign * (evaluatePosition(game, 'positional') - materialAfter - positional) };
  } finally { game.undoLastMove(); }
}

/** Rank every legal root at the same completed depth, not a mixture of cutoff bounds. */
export function coachPosition(snapshot: SearchPosition, options: SearchOptions = COACH_OPTIONS, now?: () => number): CoachReport {
  const game = restorePosition(snapshot);
  const turn = game.getTurn();
  const result = searchBestMove(game, options, { rankRoot: true, now });
  return { turn, depth: result.depthCompleted, nodes: result.nodes, elapsedMs: result.elapsedMs, limited: result.limited,
    candidates: result.depthCompleted > 0 ? (result.rankedMoves ?? []).slice(0, 3).map(row => describe(game, row)) : [] };
}

/** Worker boundary: reject invalid or inconsistent move intents and recompute all factual reasons. */
export function validateCoachReport(snapshot: SearchPosition, report: CoachReport): CoachReport {
  const game = restorePosition(snapshot);
  if (!report || report.turn !== game.getTurn() || !Number.isInteger(report.depth) || report.depth < 0 || report.depth > COACH_OPTIONS.maxDepth ||
      !Number.isInteger(report.nodes) || report.nodes < 0 || report.nodes > COACH_OPTIONS.nodeBudget ||
      !Number.isFinite(report.elapsedMs) || report.elapsedMs < 0 || typeof report.limited !== 'boolean' ||
      !Array.isArray(report.candidates) || report.candidates.length > 3 ||
      (report.depth === 0 && report.candidates.length !== 0) || (report.depth > 0 && report.candidates.length === 0)) throw new Error('Invalid coach report');
  const legalCount = game.getBoard().getPiecesByTeam(game.getTurn()).reduce((n, p) => n + game.generateMovesFor(p.id).length, 0);
  if (report.depth > 0 && (game.getResult() !== null || report.candidates.length !== Math.min(legalCount, 3))) throw new Error('Incomplete coach ranking');
  const keys = new Set<string>();
  let previous = Infinity;
  const candidates = report.candidates.map(row => {
    if (!row || !row.move || !Number.isFinite(row.scoreCp) || Math.abs(row.scoreCp) > MATE || row.scoreCp > previous ||
        keys.has(intentKey(row.move)) || (row.reply && report.depth < 2)) throw new Error('Invalid coach candidate');
    previous = row.scoreCp; keys.add(intentKey(row.move));
    return describe(game, { move: row.move, scoreCp: row.scoreCp, ...(row.reply ? { reply: row.reply } : {}) });
  });
  return { turn: report.turn, depth: report.depth, nodes: report.nodes, elapsedMs: report.elapsedMs, limited: report.limited, candidates };
}
export const formatCoachMove = (move: MoveIntent) => move.from + ' → ' + move.to;
