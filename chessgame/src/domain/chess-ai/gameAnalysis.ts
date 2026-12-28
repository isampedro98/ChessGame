import { Team } from '@/domain/chess';
import { createGameFromFEN } from '@/domain/chess/fromFEN';
import { resolveIntent, restorePosition, type MoveIntent, type SearchPosition } from './moveIntent';
import { searchBestMove } from './search';
import { LEVELS, type SearchOptions } from './levels';
import { MATE } from './transpositionTable';

export const ANALYSIS_VERSION = 1;
export const MAX_ANALYSIS_PLIES = 500;
export const ANALYSIS_OPTIONS: SearchOptions = { ...LEVELS.intermediate };
export type EvalScore = { kind: 'cp'; whiteCp: number } | { kind: 'mate'; winner: Team; plies: number };
export type Quality = 'best' | 'excellent' | 'good' | 'inaccuracy' | 'mistake' | 'blunder' | 'forced' | 'mate' | 'unavailable';
export type MoveAssessment = { move: MoveIntent; best: MoveIntent | null; playedScore: EvalScore | null; quality: Quality; lossCp: number | null };
export type PositionEvaluation = { ply: number; fen: string; turn: Team; score: EvalScore | null; depth: number; nodes: number; limited: boolean; terminal: boolean; assessment?: MoveAssessment };
export type AnalysisReport = { version: 1; method: 'exp-loss-150-v1'; options: SearchOptions; position: SearchPosition; positions: PositionEvaluation[] };
export function whiteScore(score: number | null, side: Team): EvalScore | null {
  if (score === null) return null;
  const white = score * (side === Team.White ? 1 : -1);
  return Math.abs(white) > MATE / 2
    ? { kind: 'mate', winner: white > 0 ? Team.White : Team.Black, plies: MATE - Math.abs(white) }
    : { kind: 'cp', whiteCp: white === 0 ? 0 : white };
}
export function assessMove(move: MoveIntent, best: MoveIntent | null, bestScore: number | null, playedScore: number | null, turn: Team, forced: boolean): MoveAssessment {
  const played = whiteScore(playedScore, turn);
  const result = { move, best, playedScore: played, lossCp: null };
  if (bestScore === null || playedScore === null) return { ...result, quality: 'unavailable' };
  if (forced) return { ...result, quality: 'forced' };
  if (Math.abs(bestScore) > MATE / 2 || Math.abs(playedScore) > MATE / 2) return { ...result, quality: 'mate' };
  const lossCp = Math.max(0, bestScore - playedScore);
  const quality = lossCp === 0 ? 'best' : lossCp <= 15 ? 'excellent' : lossCp <= 50 ? 'good' : lossCp <= 100 ? 'inaccuracy' : lossCp <= 200 ? 'mistake' : 'blunder';
  return { ...result, quality, lossCp };
}
export function analyzeGame(position: SearchPosition, progress: (done: number, total: number) => void = () => {}, options = ANALYSIS_OPTIONS): AnalysisReport {
  if (position.moves.length > MAX_ANALYSIS_PLIES) throw new Error('Analysis length exceeds limit');
  restorePosition(position);
  const game = createGameFromFEN(position.initialFEN);
  const positions: PositionEvaluation[] = [];
  for (let ply = 0; ply <= position.moves.length; ply++) {
    const turn = game.getTurn();
    const intent = position.moves[ply];
    const terminal = game.getResult() !== null;
    const result = searchBestMove(game, options, { compareMove: intent });
    const available = terminal || result.depthCompleted > 0;
    const score = available ? result.scoreCp : null;
    const row: PositionEvaluation = { ply, fen: game.toFEN(), turn, score: whiteScore(score, turn), depth: result.depthCompleted, nodes: result.nodes, limited: result.limited, terminal };
    if (intent) {
      const legal = game.getBoard().getPiecesByTeam(turn).flatMap(piece => game.generateMovesFor(piece.id));
      const move = resolveIntent(game, intent);
      if (!move) throw new Error('Invalid replay move');
      row.assessment = assessMove(intent, available ? result.move : null, score, available ? result.playedScoreCp ?? null : null, turn, legal.length === 1);
      game.executeMove(move);
    }
    positions.push(row);
    progress(ply + 1, position.moves.length + 1);
  }
  return { version: ANALYSIS_VERSION, method: 'exp-loss-150-v1', options: { ...options }, position, positions };
}
export function summarizeAnalysis(report: AnalysisReport, team: Team) {
  const rows = report.positions.filter(row => row.turn === team && row.assessment);
  const moves = rows.map(row => row.assessment!);
  const losses = moves.flatMap(move => move.lossCp === null ? [] : [move.lossCp]);
  const count = (quality: Quality) => moves.filter(move => move.quality === quality).length;
  return {
    total: moves.length, scored: losses.length, forced: count('forced'), mate: count('mate'), unavailable: count('unavailable'),
    limited: rows.filter(row => row.limited).length,
    accuracy: losses.length ? losses.reduce((sum, loss) => sum + 100 * Math.exp(-loss / 150), 0) / losses.length : null,
    acpl: losses.length ? losses.reduce((sum, loss) => sum + loss, 0) / losses.length : null,
    counts: { best: count('best'), excellent: count('excellent'), good: count('good'), inaccuracy: count('inaccuracy'), mistake: count('mistake'), blunder: count('blunder') },
  };
}
