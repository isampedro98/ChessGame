import { describe, expect, test } from 'vitest';
import { createStandardGame, Position, PromotionMove, PieceType, type Game } from '@/domain/chess';
import { createGameFromFEN } from '@/domain/chess/fromFEN';
import { exportGame, importGame } from '@/application/chess/gameArchive';

function play(game: Game, from: string, to: string, promotion?: PieceType) {
  const piece = game.getBoard().getPiece(Position.fromAlgebraic(from))!;
  const move = game.generateMovesFor(piece.id).find(m => m.to.equals(Position.fromAlgebraic(to)) &&
    (promotion === undefined || (m instanceof PromotionMove && m.promotionType === promotion)))!;
  game.executeMove(move);
}
describe('game archive', () => {
  test('round-trips a new standard game and its moves', () => {
    const game = createStandardGame();
    play(game, 'e2', 'e4'); play(game, 'e7', 'e5'); play(game, 'g1', 'f3');
    const archive = exportGame(game);
    const restored = importGame(JSON.parse(JSON.stringify(archive)));
    expect(restored.toFEN()).toBe(game.toFEN());
    expect(exportGame(restored)).toEqual(archive);
  });
  test('round-trips a custom FEN with black to move', () => {
    const initial = '4k3/8/8/8/8/8/4P3/4K3 b - - 0 17';
    const game = createGameFromFEN(initial);
    play(game, 'e8', 'd8');
    const restored = importGame(exportGame(game));
    expect(restored.getInitialFEN()).toBe(initial);
    expect(restored.toFEN()).toBe(game.toFEN());
  });
  test('round-trips en passant, castling and underpromotion', () => {
    const ep = createGameFromFEN('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1');
    play(ep, 'e5', 'd6');
    const castle = createGameFromFEN('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    play(castle, 'e1', 'g1');
    const promotion = createGameFromFEN('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
    play(promotion, 'a7', 'a8', PieceType.Knight);
    for (const game of [ep, castle, promotion]) expect(importGame(exportGame(game)).toFEN()).toBe(game.toFEN());
  });
  test('supports legal legacy coordinates and ignores old generated piece IDs', () => {
    const game = importGame({ schemaVersion: 2, moves: [{ from: { row: 1, column: 4 }, to: 'E4', pieceId: 'old-id' }] });
    expect(game.getBoard().getPiece(Position.fromAlgebraic('e4'))?.type).toBe(PieceType.Pawn);
  });
  test('rejects illegal moves, tampered FEN, unsupported versions and malformed archives', () => {
    expect(() => importGame({ moves: [{ from: 'e2', to: 'e5' }] })).toThrow('Illegal move');
    const game = createStandardGame();
    play(game, 'e2', 'e4');
    const archive = exportGame(game);
    archive.moves[0].fen = 'tampered';
    expect(() => importGame(archive)).toThrow('Move FEN does not match replay');
    expect(() => importGame({ schemaVersion: 4, moves: [] })).toThrow('Unsupported');
    expect(() => importGame({ schemaVersion: 3, moves: [] })).toThrow('Missing initial FEN');
    expect(() => importGame({ moves: [null] })).toThrow('Move 1');
  });
});
