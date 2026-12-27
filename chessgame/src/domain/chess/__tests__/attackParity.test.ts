import { expect, test } from 'vitest';
import { createStandardGame, PieceType, Position, Team, type Game, type Move } from '@/domain/chess';
import { Board } from '../core/Board';
import { oppositeTeam } from '../core/Team';
import { createGameFromFEN } from '../fromFEN';
import { CastleMove, EnPassantMove, PromotionMove } from '../moves';
import { intentKey, snapshotPosition, toIntent } from '@/domain/chess-ai/moveIntent';
import { seededRandom } from '@/domain/chess-ai/calibration';

/** Old, deliberately allocation-heavy attack oracle, independent of target rays. */
function referenceKingInCheck(board: Board, team: Team): boolean {
  const king = board.getPiecesByTeam(team).find(p => p.type === PieceType.King);
  if (!king) return true;
  const square = king.getPosition();
  return board.getPiecesByTeam(oppositeTeam(team)).some(piece => {
    if (piece.type === PieceType.Pawn) {
      const dir = piece.team === Team.White ? 1 : -1;
      return [-1, 1].some(dc => piece.getPosition().shift(dir, dc)?.equals(square));
    }
    return piece.generateMoves(board).some(move => move.to.equals(square));
  });
}

function ordinary(move: Move): boolean {
  return !(move instanceof CastleMove || move instanceof EnPassantMove || move instanceof PromotionMove);
}

function checkAgainstReference(game: Game): Move[] {
  const board = game.getBoard();
  for (const team of [Team.White, Team.Black]) {
    expect(game.isKingInCheck(team)).toBe(referenceKingInCheck(board, team));
  }
  const legal: Move[] = [];
  for (const piece of board.getPiecesByTeam(game.getTurn())) {
    const expected = piece.generateMoves(board).filter(move => {
      if (board.getPiece(move.to)?.type === PieceType.King) return false;
      if (piece.type === PieceType.Pawn && (move.to.row === 0 || move.to.row === 7)) return false;
      const clone = board.clone();
      move.execute(clone);
      return !referenceKingInCheck(clone, piece.team);
    }).map(move => intentKey(toIntent(move))).sort();
    const actual = game.generateMovesFor(piece.id);
    expect(actual.filter(ordinary).map(move => intentKey(toIntent(move))).sort()).toEqual(expected);
    legal.push(...actual);
  }
  return legal;
}

test('direct attack detection and ordinary legality match the legacy oracle over seeded paths', () => {
  const random = seededRandom(20261227);
  const games = [
    createStandardGame(),
    createGameFromFEN('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'),
    createGameFromFEN('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1'),
    createGameFromFEN('4k3/P7/8/3pP3/8/8/8/4K3 w - d6 0 1'),
  ];
  let positions = 0;
  for (const game of games) {
    const before = snapshotPosition(game);
    const hash = game.getZobristHash();
    for (let i = 0; i < 32; i++) {
      const moves = checkAgainstReference(game);
      positions++;
      if (game.getResult() !== null || !moves.length) break;
      game.executeMove(moves[Math.floor(random() * moves.length)]);
      expect(game.getZobristHash()).toBe(createGameFromFEN(game.toFEN()).getZobristHash());
    }
    while (game.moveHistory().length) game.undoLastMove();
    expect(snapshotPosition(game)).toEqual(before);
    expect(game.getZobristHash()).toBe(hash);
  }
  expect(positions).toBeGreaterThanOrEqual(80);
}, 20_000);

test('pinned knight still attacks a king destination; pawn attacks empty castling transit', () => {
  const pinned = createGameFromFEN('4k3/4n3/8/7K/8/8/8/4R3 w - - 0 1');
  const king = pinned.getBoard().getPiece(Position.fromAlgebraic('h5'))!;
  expect(pinned.generateMovesFor(king.id).some(move => move.to.toAlgebraic() === 'g6')).toBe(false);
  const pawnAttack = createGameFromFEN('4k3/8/8/8/8/8/4p3/4K2R w K - 0 1');
  const whiteKing = pawnAttack.getBoard().getPiece(Position.fromAlgebraic('e1'))!;
  expect(pawnAttack.generateMovesFor(whiteKing.id).some(move => move instanceof CastleMove)).toBe(false);
});

test('numeric square lookup has no out-of-bounds alias and preserves clone isolation', () => {
  const board = createStandardGame().getBoard();
  for (let row = 0; row < 8; row++) for (let column = 0; column < 8; column++) {
    expect(board.getPieceAt(row, column)).toBe(board.getPiece(Position.fromCoordinates(row, column)));
  }
  expect(board.getPieceAt(0, 8)).toBeUndefined();
  expect(board.getPieceAt(1, -1)).toBeUndefined();
  expect(board.getPieceAt(-1, 8)).toBeUndefined();
  expect(board.getPieceAt(0.5, 0)).toBeUndefined();
  const clone = board.clone();
  clone.movePiece(Position.fromAlgebraic('a2'), Position.fromAlgebraic('a4'));
  expect(board.getPieceAt(1, 0)?.type).toBe(PieceType.Pawn);
  expect(board.getPieceAt(3, 0)).toBeUndefined();
});
