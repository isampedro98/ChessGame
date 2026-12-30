import { expect, test } from 'vitest';
import { PieceType, Team, createStandardGame } from '@/domain/chess';
import { createGameFromFEN } from '@/domain/chess/fromFEN';
import { coachPosition, COACH_OPTIONS, validateCoachReport } from '../coach';
import { intentKey, resolveIntent, snapshotPosition } from '../moveIntent';
import { searchBestMove } from '../search';
import { MATE } from '../transpositionTable';

const now = () => 0;
const fixed = { ...COACH_OPTIONS, maxDepth: 2, nodeBudget: 100000, timeBudgetMs: 10000 };
const shallow = { ...fixed, maxDepth: 1, quiescence: false };
const fen = '3q4/3r3k/8/8/3Q4/8/8/K7 w - - 0 1';

test('root ranking evaluates all legal candidates at the same completed depth and supplies legal replies', () => {
  const game = createGameFromFEN(fen), before = snapshotPosition(game);
  const legalCount = game.getBoard().getPiecesByTeam(game.getTurn()).reduce((n, piece) => n + game.generateMovesFor(piece.id).length, 0);
  const ranked = searchBestMove(game, fixed, { now, rankRoot: true });
  expect(ranked.depthCompleted).toBe(2);
  expect(ranked.rankedMoves).toHaveLength(legalCount);
  expect(ranked.rankedMoves![0].move).toEqual(ranked.move);
  expect(ranked.scoreCp).toBe(searchBestMove(game, fixed, { now }).scoreCp);
  expect(searchBestMove(game, fixed, { now }).rankedMoves).toBeUndefined();
  for (const [i, candidate] of ranked.rankedMoves!.entries()) {
    expect(candidate.scoreCp).toBe(searchBestMove(game, fixed, { now, compareMove: candidate.move }).playedScoreCp);
    if (i) expect(candidate.scoreCp).toBeLessThanOrEqual(ranked.rankedMoves![i-1].scoreCp);
    game.executeMove(resolveIntent(game, candidate.move)!);
    try {
      if (game.getResult() === null) {
        expect(candidate.reply).toBeDefined();
        expect(resolveIntent(game, candidate.reply!)).not.toBeNull();
      } else expect(candidate.reply).toBeUndefined();
    } finally { game.undoLastMove(); }
  }
  expect(snapshotPosition(game)).toEqual(before);
  expect(new Set(ranked.rankedMoves!.map(x=>intentKey(x.move))).size).toBe(legalCount);
});
test('partial root iteration never leaks scores; fallback is not a hint', () => {
  const game = createStandardGame();
  const before = [snapshotPosition(game), game.getZobristHash(), game.getSearchRepetitionContext()];
  const first = searchBestMove(game, { ...shallow, nodeBudget: 12000 }, { rankRoot: true, now });
  const partial = searchBestMove(game, { ...shallow, maxDepth: 3, nodeBudget: first.nodes + 1 }, { rankRoot: true, now });
  expect(partial.limited).toBe(true);
  expect(partial.depthCompleted).toBe(1);
  expect(partial.rankedMoves).toEqual(first.rankedMoves);
  const empty = coachPosition(snapshotPosition(game), { ...fixed, nodeBudget: 1 }, now);
  expect(empty).toMatchObject({ depth: 0, candidates: [], limited: true });
  expect([snapshotPosition(game), game.getZobristHash(), game.getSearchRepetitionContext()]).toEqual(before);
});
test('mate, en passant, promotion and black perspective are grounded in actual legal moves', () => {
  const mate = coachPosition(snapshotPosition(createGameFromFEN('7k/8/5KQ1/8/8/8/8/8 w - - 0 1')), shallow, now);
  expect(mate.candidates[0]).toMatchObject({ objective: 'mate', immediateMate: true, givesCheck: true, scoreCp: MATE-1 });
  const ep = coachPosition(snapshotPosition(createGameFromFEN('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1')), shallow, now);
  expect(ep.candidates[0]).toMatchObject({ move: { from: 'e5', to: 'd6' }, objective: 'capture', captured: PieceType.Pawn, materialDeltaCp: 100 });
  const black = coachPosition(snapshotPosition(createGameFromFEN('4k3/8/8/8/8/8/p7/4K3 b - - 0 1')), shallow, now);
  expect(black.turn).toBe(Team.Black);
  expect(black.candidates[0]).toMatchObject({ objective: 'promotion', move: { promotion: PieceType.Queen }, materialDeltaCp: 800 });
  expect(black.candidates[0].scoreCp).toBeGreaterThan(0);
});
test('check evasion and terminal positions, no move on a drawn game', () => {
  const check = coachPosition(snapshotPosition(createGameFromFEN('4r1k1/8/8/8/8/8/8/4K3 w - - 0 1')), shallow, now);
  expect(check.candidates.every(c => c.objective === 'escape-check')).toBe(true);
  expect(coachPosition(snapshotPosition(createGameFromFEN('4k3/8/8/8/8/8/8/4K3 w - - 0 1')), shallow, now).candidates).toEqual([]);
});
test('worker report rejects illegal moves, partial rankings and replies, recomputes facts', () => {
  const snapshot = snapshotPosition(createGameFromFEN('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1'));
  const report = coachPosition(snapshot, { ...shallow, nodeBudget: 12000 }, now);
  expect(validateCoachReport(snapshot, report)).toEqual(report);
  const clone = structuredClone(report);
  clone.candidates[0].objective = 'mate';
  expect(validateCoachReport(snapshot, clone).candidates[0].objective).toBe('capture');
  clone.candidates[0].move = { from: 'a1', to: 'h8' };
  expect(() => validateCoachReport(snapshot, clone)).toThrow();
  expect(() => validateCoachReport(snapshot, { ...report, candidates: report.candidates.slice(0,1) })).toThrow();
  expect(() => validateCoachReport(snapshot, { ...report, candidates: [{ ...report.candidates[0], reply: { from: 'a1', to: 'a8' } }, ...report.candidates.slice(1)] })).toThrow();
  expect(() => coachPosition({ ...snapshot, expectedFEN: 'bad' }, shallow, now)).toThrow();
});
