import { describe, expect, test } from 'vitest';
import { createStandardGame, Position, SimpleMove, PromotionMove, PieceType } from '@/domain/chess';
import { createGameFromFEN } from '@/domain/chess/fromFEN';
import { gameToPGN, gameToSANMoves } from '@/domain/chess/pgn';

const pos = Position.fromAlgebraic;
const play = (game: ReturnType<typeof createStandardGame>, from: string, to: string) => {
  const piece = game.getBoard().getPiece(pos(from))!;
  game.executeMove(new SimpleMove(piece.id, pos(from), pos(to)));
};

describe('engine state integrity', () => {
  test('rejects illegal moves without changing state', () => {
    const game = createStandardGame();
    const before = game.toFEN();
    expect(() => play(game, 'e2', 'e5')).toThrow('Illegal move');
    expect(() => play(game, 'a1', 'a4')).toThrow('Illegal move');
    expect(game.toFEN()).toBe(before);
    expect(game.moveHistory()).toHaveLength(0);
  });

  test('restores all six FEN fields after undoing en passant', () => {
    const fen = '4k3/8/8/3pP3/8/8/8/4K3 w - d6 12 17';
    const game = createGameFromFEN(fen);
    expect(game.toFEN()).toBe(fen);
    const pawn = game.getBoard().getPiece(pos('e5'))!;
    const capture = game.generateMovesFor(pawn.id).find((m) => m.to.equals(pos('d6')))!;
    expect(capture).toBeDefined();
    game.executeMove(capture);
    expect(game.getBoard().getPiece(pos('d5'))).toBeUndefined();
    game.undoLastMove();
    expect(game.toFEN()).toBe(fen);
  });

  test('preserves missing castling rights and restores captured-rook rights on undo', () => {
    const noRights = 'r3k2r/8/8/8/8/8/8/R3K2R w - - 0 1';
    expect(createGameFromFEN(noRights).toFEN()).toBe(noRights);
    const fen = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
    const game = createGameFromFEN(fen);
    play(game, 'a1', 'a8');
    expect(game.toFEN().split(' ')[2]).toBe('Kk');
    game.undoLastMove();
    expect(game.toFEN()).toBe(fen);
    play(game, 'e1', 'e2');
    game.undoLastMove();
    expect(game.toFEN()).toBe(fen);
  });

  test('generates all four promotions and accepts underpromotion', () => {
    const game = createGameFromFEN('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
    const pawn = game.getBoard().getPiece(pos('a7'))!;
    const moves = game.generateMovesFor(pawn.id).filter((m): m is PromotionMove => m instanceof PromotionMove);
    expect(moves.map((m) => m.promotionType)).toEqual([PieceType.Queen, PieceType.Rook, PieceType.Bishop, PieceType.Knight]);
    game.executeMove(moves[3]);
    expect(game.getBoard().getPiece(pos('a8'))?.type).toBe(PieceType.Knight);
  });

  test('does not confuse two knights or opposite-color bishops with dead positions', () => {
    expect(createGameFromFEN('7k/8/8/8/8/8/NN6/K7 w - - 0 1').getResult()).toBeNull();
    expect(createGameFromFEN('4k3/8/8/8/8/8/4b3/2B1K3 w - - 0 1').getResult()).toBeNull();
  });

  test('unfinished PGN and SAN support arbitrary initial turn and full move number', () => {
    const fen = '4k3/8/8/8/8/8/4P3/4K3 b - - 0 17';
    const game = createGameFromFEN(fen);
    play(game, 'e8', 'd8');
    expect(gameToSANMoves(game)).toEqual(['Kd8']);
    const pgn = gameToPGN(game);
    expect(pgn).toContain('[Result "*"]');
    expect(pgn).toContain('[SetUp "1"]');
    expect(pgn).toContain(`[FEN "${fen}"]`);
    expect(pgn).toContain('17... Kd8 *');
  });

  test('checkmate takes precedence over the half-move draw threshold', () => {
    const game = createGameFromFEN('7k/8/5KQ1/8/8/8/8/8 w - - 99 1');
    play(game, 'g6', 'g7');
    expect(game.getResult()).toBe('WHITE');
  });

  test('rejects malformed FEN state fields', () => {
    const placement = '4k3/8/8/8/8/8/4P3/4K3';
    expect(() => createGameFromFEN(placement + ' w KZ - 0 1')).toThrow('castling');
    expect(() => createGameFromFEN(placement + ' w K - 0 1')).toThrow('castling');
    expect(() => createGameFromFEN(placement + ' w - d6 0 1')).toThrow('en passant');
    expect(() => createGameFromFEN(placement + ' w - a3 0 1')).toThrow('en passant');
    expect(() => createGameFromFEN(placement + ' w - - 0 0')).toThrow('fullmove');
  });
});
