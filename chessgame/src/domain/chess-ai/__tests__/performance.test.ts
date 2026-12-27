import { expect, test } from 'vitest';
import { Session } from 'node:inspector/promises';
import { writeFileSync } from 'node:fs';
import { createGameFromFEN } from '@/domain/chess/fromFEN';
import type { Game } from '@/domain/chess';
import { searchBestMove } from '../search';
import { LEVELS } from '../levels';
import { snapshotPosition } from '../moveIntent';

const cases = [
  { id: 'initial', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', depth: 3 },
  { id: 'kiwipete', fen: 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', depth: 2 },
  { id: 'rook-endgame', fen: '8/5pk1/6p1/8/8/4P1P1/5PK1/3R3r w - - 0 1', depth: 3 },
  { id: 'open-midgame', fen: 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 1', depth: 2 },
] as const;
function perft(game: Game, depth: number): number {
  if (depth === 0) return 1;
  let total = 0;
  for (const piece of game.getBoard().getPiecesByTeam(game.getTurn())) {
    for (const move of game.generateMovesFor(piece.id)) {
      game.executeMove(move);
      total += perft(game, depth - 1);
      game.undoLastMove();
    }
  }
  return total;
}

test('fixed-work engine benchmark (opt-in)', async () => {
  if (process.env.CHESS_BENCH !== '1') return;
  const profilePath = process.env.CHESS_PROFILE;
  const samples = profilePath ? 1 : 5;
  const profiler = profilePath ? new Session() : null;
  if (profiler) {
    profiler.connect();
    await profiler.post('Profiler.enable');
    await profiler.post('Profiler.start');
  }
  try {
    for (const fixture of cases) {
      const run = () => {
        const game = createGameFromFEN(fixture.fen);
        const before = snapshotPosition(game);
        const startPerft = performance.now();
        const leaves = perft(game, fixture.depth);
        const perftMs = performance.now() - startPerft;
        const startSearch = performance.now();
        const result = searchBestMove(game, { ...LEVELS.expert, maxDepth: 4 }, { now: () => 0, random: () => 0.5 });
        const searchMs = performance.now() - startSearch;
        expect(snapshotPosition(game)).toEqual(before);
        return { leaves, perftMs, searchMs, result };
      };
      const warm = run();
      const runs = Array.from({ length: samples }, run);
      for (const r of runs) {
        expect(r.leaves).toBe(warm.leaves);
        expect(r.result).toEqual(warm.result);
      }
      console.log('BENCH', JSON.stringify({ ...fixture, samples, leaves: warm.leaves,
        result: warm.result, perftMs: runs.map(r => r.perftMs), searchMs: runs.map(r => r.searchMs) }));
    }
  } finally {
    if (profiler && profilePath) {
      const { profile } = await profiler.post('Profiler.stop');
      writeFileSync(profilePath, JSON.stringify(profile));
      profiler.disconnect();
    }
  }
}, 120_000);
