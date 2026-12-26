import { CastleMove, EnPassantMove, PromotionMove, PieceType, Position, createStandardGame, type Game } from '@/domain/chess';
import { createGameFromFEN } from '@/domain/chess/fromFEN';
import { buildMoveForBoard } from '@/domain/chess/pgn';

export const GAME_SCHEMA_VERSION = 3;
type ArchiveMove = {
  from: string;
  to: string;
  fen: string;
  pieceName: string;
  team: string;
  type?: 'castle' | 'enPassant' | 'promotion';
  promotion?: PieceType;
};
export type GameArchive = { schemaVersion: 3; initialFEN: string; moves: ArchiveMove[] };

export function exportGame(game: Game): GameArchive {
  const replay = createGameFromFEN(game.getInitialFEN());
  const moves = game.moveHistory().map((record): ArchiveMove => {
    const move = buildMoveForBoard(replay.getBoard(), record);
    if (!move) throw new Error('Cannot reconstruct game history');
    replay.executeMove(move);
    const { resolution } = record;
    const [team = 'unknown', pieceName = 'piece'] = record.move.pieceId.split('-');
    const data: ArchiveMove = {
      team, pieceName, from: move.from.toAlgebraic().toUpperCase(),
      to: move.to.toAlgebraic().toUpperCase(), fen: replay.toFEN(),
    };
    if (move instanceof CastleMove) data.type = 'castle';
    else if (move instanceof EnPassantMove) data.type = 'enPassant';
    else if (move instanceof PromotionMove) {
      data.type = 'promotion';
      data.promotion = resolution.promotedPiece?.type ?? move.promotionType;
    }
    return data;
  });
  if (replay.toFEN() !== game.toFEN()) throw new Error('Game history does not match current position');
  return { schemaVersion: GAME_SCHEMA_VERSION, initialFEN: game.getInitialFEN(), moves };
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid game archive');
  return value as Record<string, unknown>;
}
function readPosition(value: unknown): Position {
  if (typeof value === 'string') return Position.fromAlgebraic(value);
  const coords = asRecord(value);
  if (typeof coords.row !== 'number' || typeof coords.column !== 'number') throw new Error('Invalid move coordinates');
  return Position.fromCoordinates(coords.row, coords.column);
}

export function importGame(value: unknown): Game {
  const archive = asRecord(value);
  const schema = archive.schemaVersion ?? 1;
  if (schema !== 1 && schema !== 2 && schema !== 3) throw new Error('Unsupported game schema version');
  if (!Array.isArray(archive.moves)) throw new Error('Missing game moves');
  if (schema === 3 && typeof archive.initialFEN !== 'string') throw new Error('Missing initial FEN');
  const game = typeof archive.initialFEN === 'string' ? createGameFromFEN(archive.initialFEN) : createStandardGame();
  for (const [index, entry] of archive.moves.entries()) {
    try {
      const data = asRecord(entry);
      const from = readPosition(data.from);
      const to = readPosition(data.to);
      const piece = game.getBoard().getPiece(from);
      if (!piece) throw new Error('No piece on source square');
      const type = typeof data.type === 'string' ? data.type.toLowerCase() :
        typeof data.promotion === 'string' ? 'promotion' : 'simple';
      const promotion = typeof data.promotion === 'string' ? data.promotion.toUpperCase() : PieceType.Queen;
      const move = game.generateMovesFor(piece.id).find(candidate => {
        if (!candidate.to.equals(to)) return false;
        if (candidate instanceof PromotionMove) return type === 'promotion' && candidate.promotionType === promotion;
        if (candidate instanceof CastleMove) return type === 'castle';
        if (candidate instanceof EnPassantMove) return type === 'enpassant';
        return type === 'simple';
      });
      if (!move) throw new Error('Illegal move or invalid move type');
      game.executeMove(move);
      if (schema === 3 && data.fen !== game.toFEN()) throw new Error('Move FEN does not match replay');
    } catch (error) {
      throw new Error(`Move ${index + 1}: ${error instanceof Error ? error.message : 'Invalid move'}`);
    }
  }
  return game;
}
