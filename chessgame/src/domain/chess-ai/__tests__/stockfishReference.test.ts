import { expect, test } from 'vitest';
import { writeFileSync } from 'node:fs';
import { createGameFromFEN } from '@/domain/chess/fromFEN';
import { createStandardGame, PieceType, type Game } from '@/domain/chess';
import { oppositeTeam } from '@/domain/chess/core/Team';
import { LEVEL_IDS, LEVELS, type BotLevel } from '../levels';
import { EXPANDED_CALIBRATION_POSITIONS, HOLDOUT_CALIBRATION_POSITIONS, seededRandom } from '../calibration';
import { resolveIntent, snapshotPosition, toIntent } from '../moveIntent';
import { searchBestMove } from '../search';
import { compareReference, parseExactInfo, StockfishReference, toUci, type RootSearch } from '../../../../scripts/stockfishReference';

const referenceFixtures = [
  ...EXPANDED_CALIBRATION_POSITIONS,
  ...HOLDOUT_CALIBRATION_POSITIONS,
  { id: 'mate-white', fen: '7k/8/5KQ1/8/8/8/8/8 w - - 0 1' },
  { id: 'mate-black', fen: '8/8/8/8/8/5kq1/8/7K b - - 0 1' },
  { id: 'poisoned-rook-white', fen: '3q4/3r3k/8/8/3Q4/8/8/K7 w - - 0 1' },
  { id: 'poisoned-rook-black', fen: 'k7/8/8/3q4/8/8/3R3K/3Q4 b - - 0 1' },
  { id: 'hanging-queen', fen: '4k3/8/8/8/3q4/8/3R4/4K3 w - - 0 1' },
  { id: 'promotion', fen: '4k3/P7/8/8/8/8/8/4K3 w - - 0 1' },
  { id: 'en-passant', fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1' },
  { id: 'pinned-en-passant', fen: 'k3r3/8/8/3pP3/8/8/8/4K3 w - d6 0 1' },
  { id: 'castling', fen: 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1' },
  { id: 'double-check', fen: 'k3r3/8/8/8/1b6/8/8/4K2R w - - 0 1' },
  { id: 'rook-pawn-complex', fen: '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1' },
  { id: 'black-promotion', fen: '4k3/8/8/8/8/8/p7/4K3 b - - 0 1' },
] as const;

const legal = (game: Game) => game.getBoard().getPiecesByTeam(game.getTurn())
  .flatMap(piece => game.generateMovesFor(piece.id));
test('all offline reference fixtures satisfy the release FEN constraints', () => {
  for (const { fen, id } of referenceFixtures) {
    expect(createGameFromFEN(fen).toFEN(), id).toBe(fen);
  }
});

test('UCI score parser ignores bounds, separates centipawns from mate and retains signed deltas', () => {
  expect(parseExactInfo('info depth 12 score cp -35 nodes 1024 pv e2e4 e7e5')).toEqual({ move: 'e2e4', depth: 12, nodes: 1024, score: { kind: 'cp', value: -35 } });
  expect(parseExactInfo('info depth 4 score mate 1 lowerbound nodes 45 pv g6g7')).toBeNull();
  expect(parseExactInfo('info depth 4 score mate -2 nodes 45 pv a7a8q')?.score).toEqual({ kind: 'mate', value: -2 });
  expect(compareReference({ kind: 'cp', value: 30 }, { kind: 'cp', value: 50 })).toMatchObject({ signedCpDelta: -20, lossCp: 0 });
  expect(compareReference({ kind: 'mate', value: 2 }, { kind: 'cp', value: 800 })).toMatchObject({ lossCp: null, winningMateNotReported: true });
  expect(compareReference(null, { kind: 'cp', value: 20 }).lossCp).toBeNull();
  expect(compareReference({ kind: 'cp', value: -50 }, { kind: 'mate', value: -2 })).toMatchObject({ lossCp: null, newLosingMate: true });
  expect(toUci({ from: 'a7', to: 'a8', promotion: PieceType.Knight })).toBe('a7a8n');
});

test('independent Stockfish root-move and legal-move comparison (opt-in)', async () => {
  const executable = process.env.CHESS_STOCKFISH;
  if (!executable) return;
  const engine = new StockfishReference(executable);
  const referenceNodes = 30_000;
  const seeds = [123, 456, 789];
  type Decision = ReturnType<typeof compareReference> & {
    level: BotLevel; seed: number; move: string; depth: number; nodes: number;
    fallback: 'ordered' | 'static' | null; exactBest: boolean; referenceChosen: RootSearch;
  };
  const rows: { id: string; fen: string; legalMoves: number; reference: RootSearch; referenceBest: RootSearch; decisions: Decision[] }[] = [];
  let legalPositions = 0;
  try {
    const engineName = await engine.initialize();
    async function verifyLegal(game: Game) {
      const moves = legal(game);
      expect(game.isKingInCheck(oppositeTeam(game.getTurn())), 'Side not to move must not be in check: ' + game.toFEN()).toBe(false);
      expect(moves.map(move => toUci(toIntent(move))).sort(), game.toFEN()).toEqual(await engine.legalMoves(game.toFEN()));
      legalPositions++;
      return moves;
    }
    // Separate seeded legal parity sample, including actual make/undo history.
    const random = seededRandom(20261228);
    for (const game of [createStandardGame(), createGameFromFEN(referenceFixtures[1].fen),
      createGameFromFEN(referenceFixtures[17].fen)]) {
      const before = snapshotPosition(game);
      for (let ply = 0; ply < 12 && game.getResult() === null; ply++) {
        const moves = await verifyLegal(game);
        game.executeMove(moves[Math.floor(random() * moves.length)]);
      }
      while (game.moveHistory().length) game.undoLastMove();
      expect(snapshotPosition(game)).toEqual(before);
    }
    for (const { id, fen } of referenceFixtures) {
      const game = createGameFromFEN(fen);
      expect(game.getResult(), id).toBeNull();
      const moves = await verifyLegal(game);
      const uci = new Set(moves.map(move => toUci(toIntent(move))));
      const reference = await engine.evaluate(fen, referenceNodes);
      expect(uci.has(reference.move)).toBe(true);
      // Compare forced-root searches under the same budget, including the
      // unrestricted choice; never compare an incomplete bound as an exact score.
      const referenceBest = await engine.evaluate(fen, referenceNodes, reference.move);
      const forced = new Map([[reference.move, referenceBest]]);
      const decisions: Decision[] = [];
      for (const level of LEVEL_IDS) for (const seed of LEVELS[level].noiseCp ? seeds : [seeds[0]]) {
        const result = searchBestMove(game, LEVELS[level], { now: () => 0, random: seededRandom(seed) });
        expect(resolveIntent(game, result.move!)).toBeTruthy();
        const move = toUci(result.move!);
        if (!forced.has(move)) forced.set(move, await engine.evaluate(fen, referenceNodes, move));
        const chosen = forced.get(move)!;
        decisions.push({ level, seed, move, depth: result.depthCompleted, nodes: result.nodes,
          fallback: result.diagnostics.fallback, exactBest: move === reference.move,
          referenceChosen: chosen, ...compareReference(referenceBest.exact?.score ?? null, chosen.exact?.score ?? null) });
      }
      expect(game.toFEN()).toBe(fen);
      rows.push({ id, fen, legalMoves: uci.size, reference, referenceBest, decisions });
      console.log('REFERENCE_POSITION', id, 'legal', uci.size, 'reference', reference.move);
    }
    const summary = LEVEL_IDS.map(level => {
      const decisions = rows.flatMap(row => row.decisions.map(d => ({ ...d, missingScore: !row.referenceBest.exact || !d.referenceChosen.exact }))).filter(d => d.level === level);
      const cp = decisions.flatMap(d => d.lossCp === null ? [] : [d.lossCp]).sort((a, b) => a - b);
      const median = cp.length ? (cp[Math.floor((cp.length - 1) / 2)] + cp[Math.floor(cp.length / 2)]) / 2 : null;
      return { level, decisions: decisions.length, exactBest: decisions.filter(d => d.exactBest).length,
        cpComparable: cp.length, missingScores: decisions.filter(d => d.missingScore).length, meanLossCp: cp.length ? cp.reduce((a, b) => a + b, 0) / cp.length : null,
        medianLossCp: median, lossOver100Cp: cp.filter(d => d > 100).length,
        negativeReferenceDeltas: decisions.filter(d => d.signedCpDelta !== null && d.signedCpDelta < 0).length,
        winningMateNotReported: decisions.filter(d => d.winningMateNotReported).length,
        newLosingMate: decisions.filter(d => d.newLosingMate).length, fallbacks: decisions.filter(d => d.fallback).length };
    });
    const report = { engineName, referenceNodes, threads: 1, hashMb: 16, seeds, legalPositions, positions: rows, summary };
    console.log('REFERENCE_SUMMARY', JSON.stringify(report.summary));
    console.log('REFERENCE_LEGAL_POSITIONS', legalPositions);
    if (process.env.CHESS_REFERENCE_REPORT) writeFileSync(process.env.CHESS_REFERENCE_REPORT, JSON.stringify(report, null, 2) + '\n');
  } finally { engine.close(); }
}, 300_000);
