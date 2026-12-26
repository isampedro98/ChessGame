import { Position, PromotionMove, type Game, type Move, type PieceType } from '@/domain/chess';
import { createGameFromFEN } from '@/domain/chess/fromFEN';

export type MoveIntent = { from: string; to: string; promotion?: PieceType };
export type SearchPosition = { initialFEN: string; moves: MoveIntent[]; expectedFEN: string };

export function toIntent(move: Move): MoveIntent {
  return {
    from: move.from.toAlgebraic(), to: move.to.toAlgebraic(),
    ...(move instanceof PromotionMove ? { promotion: move.promotionType } : {}),
  };
}
export function intentKey(intent: MoveIntent): string {
  return intent.from + intent.to + (intent.promotion ?? '');
}
export function resolveIntent(game: Game, intent: MoveIntent): Move | null {
  const from = Position.fromAlgebraic(intent.from);
  const to = Position.fromAlgebraic(intent.to);
  const piece = game.getBoard().getPiece(from);
  if (!piece) return null;
  return game.generateMovesFor(piece.id).find(move => move.to.equals(to) &&
    (move instanceof PromotionMove ? move.promotionType === intent.promotion : intent.promotion === undefined)) ?? null;
}
export function snapshotPosition(game: Game): SearchPosition {
  return {
    initialFEN: game.getInitialFEN(),
    moves: game.moveHistory().map(record => toIntent(record.move)),
    expectedFEN: game.toFEN(),
  };
}
export function restorePosition(snapshot: SearchPosition): Game {
  const game = createGameFromFEN(snapshot.initialFEN);
  for (const intent of snapshot.moves) {
    const move = resolveIntent(game, intent);
    if (!move) throw new Error('Invalid search history');
    game.executeMove(move);
  }
  if (game.toFEN() !== snapshot.expectedFEN) throw new Error('Search position mismatch');
  return game;
}
