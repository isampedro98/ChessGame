import { expect, test } from 'vitest';
import { createStandardGame, PieceType, type Game } from '@/domain/chess';
import { createGameFromFEN } from '../fromFEN';
import { resolveIntent } from '@/domain/chess-ai/moveIntent';

function play(game: Game, from: string, to: string, promotion?: PieceType) {
  game.executeMove(resolveIntent(game, { from, to, promotion })!);
}
function verify(game: Game) {
  expect(game.getZobristHash()).toBe(createGameFromFEN(game.toFEN()).getZobristHash());
}
test('Zobrist is deterministic, independent of IDs and clocks, with side and castling included', () => {
  const game = createStandardGame();
  const fen = game.toFEN();
  verify(game);
  expect(createGameFromFEN(fen.replace('0 1', '12 30')).getZobristHash()).toBe(game.getZobristHash());
  expect(createGameFromFEN(fen.replace(' w ', ' b ')).getZobristHash()).not.toBe(game.getZobristHash());
  expect(createGameFromFEN(fen.replace('KQkq', '-')).getZobristHash()).not.toBe(game.getZobristHash());
});
test('only legal en passant affects the position hash, including pinned pawn', () => {
  for (const [fen, distinct] of [
    ['4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', true],
    ['4k3/8/8/3p4/8/8/8/4K3 w - d6 0 1', false],
    ['k3r3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', false],
  ] as const) {
    const a = createGameFromFEN(fen).getZobristHash();
    const b = createGameFromFEN(fen.replace('d6', '-')).getZobristHash();
    expect(a !== b).toBe(distinct);
  }
});
test('incremental make and undo match full recomputation for castle, capture, EP and all promotions', () => {
  const cases = [
    { fen: 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', from: 'e1', to: 'g1' },
    { fen: 'r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1', from: 'e8', to: 'c8' },
    { fen: 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', from: 'a1', to: 'a8' },
    { fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', from: 'e5', to: 'd6' },
    ...[PieceType.Queen, PieceType.Rook, PieceType.Bishop, PieceType.Knight].map(promotion => ({
      fen: '1r2k3/P7/8/8/8/8/8/4K3 w - - 0 1', from: 'a7', to: 'b8', promotion,
    })),
  ];
  for (const c of cases) {
    const game = createGameFromFEN(c.fen);
    const hash = game.getZobristHash();
    play(game, c.from, c.to, 'promotion' in c ? c.promotion : undefined);
    verify(game);
    expect(game.getZobristHash()).not.toBe(hash);
    game.undoLastMove();
    expect(game.getZobristHash()).toBe(hash);
    expect(game.toFEN()).toBe(c.fen);
  }
});
test('repetition counts survive branching, transpositions and undo', () => {
  const game = createStandardGame();
  const initial = game.getZobristHash();
  for (let i = 0; i < 2; i++) {
    play(game, 'g1', 'f3'); play(game, 'g8', 'f6');
    play(game, 'f3', 'g1'); play(game, 'f6', 'g8');
    verify(game);
    expect(game.getZobristHash()).toBe(initial);
    expect(game.getRepetitionCount()).toBe(i + 2);
  }
  expect(game.getResult()).toBe('DRAW');
  game.undoLastMove();
  expect(game.getResult()).toBeNull();
  play(game, 'f6', 'g8');
  expect(game.getRepetitionCount()).toBe(3);
  while (game.moveHistory().length) game.undoLastMove();
  expect(game.getRepetitionCount()).toBe(1);
  expect(game.getZobristHash()).toBe(initial);
});
test('seeded legal playout verifies each incremental hash on make and undo', () => {
  const game = createStandardGame();
  const history = [game.getZobristHash()];
  let seed = 2026;
  for (let i = 0; i < 80 && !game.getResult(); i++) {
    const moves = game.getBoard().getPiecesByTeam(game.getTurn()).flatMap(p => game.generateMovesFor(p.id));
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    game.executeMove(moves[seed % moves.length]);
    verify(game);
    history.push(game.getZobristHash());
  }
  while (history.length > 1) {
    history.pop(); game.undoLastMove();
    expect(game.getZobristHash()).toBe(history[history.length - 1]);
    verify(game);
  }
});
test('different move orders transpose to the same hash', () => {
  const a = createStandardGame(), b = createStandardGame();
  play(a, 'g1', 'f3'); play(a, 'g8', 'f6'); play(a, 'b1', 'c3'); play(a, 'b8', 'c6');
  play(b, 'b1', 'c3'); play(b, 'b8', 'c6'); play(b, 'g1', 'f3'); play(b, 'g8', 'f6');
  expect(a.toFEN()).toBe(b.toFEN());
  expect(a.getZobristHash()).toBe(b.getZobristHash());
  expect(a.getRepetitionCount()).toBe(1);
});
