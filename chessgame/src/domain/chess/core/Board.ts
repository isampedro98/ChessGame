import { Team } from './Team';
import { Piece, PieceType } from './Piece';
import { Position } from './Position';

export class Board {
  // Numeric square keys avoid allocating coordinate strings on every lookup.
  // Map preserves the existing insertion order through make/undo.
  private readonly squares = new Map<number, Piece>();

  private static key(position: Position): number {
    return position.row * 8 + position.column;
  }

  constructor(pieces: Piece[] = []) {
    pieces.forEach((piece) => this.placePiece(piece));
  }

  getPiece(position: Position): Piece | undefined {
    return this.squares.get(Board.key(position));
  }

  /** Fast coordinate lookup, with out-of-board squares treated as empty. */
  getPieceAt(row: number, column: number): Piece | undefined {
    if (!Number.isInteger(row) || !Number.isInteger(column) || row < 0 || row >= 8 || column < 0 || column >= 8) return undefined;
    return this.squares.get(row * 8 + column);
  }

  findPiece(team: Team, type: PieceType): Piece | undefined {
    for (const piece of this.squares.values()) {
      if (piece.team === team && piece.type === type) return piece;
    }
    return undefined;
  }

  getPieceById(id: string): Piece | undefined {
    for (const piece of this.squares.values()) {
      if (piece.id === id) {
        return piece;
      }
    }
    return undefined;
  }

  getPiecesByTeam(team: Team): Piece[] {
    const pieces: Piece[] = [];
    for (const piece of this.squares.values()) if (piece.belongsTo(team)) pieces.push(piece);
    return pieces;
  }

  placePiece(piece: Piece): void {
    const position = piece.getPosition();
    this.squares.set(Board.key(position), piece);
  }

  removePiece(position: Position): Piece | undefined {
    const key = Board.key(position);
    const piece = this.squares.get(key);
    if (piece) {
      this.squares.delete(key);
    }
    return piece;
  }

  movePiece(from: Position, to: Position): Piece | undefined {
    const piece = this.getPiece(from);
    if (!piece) {
      throw new Error('There is no piece on the source square.');
    }

    const capturedPiece = this.removePiece(to);
    this.squares.delete(Board.key(from));
    piece.updatePosition(to);
    this.squares.set(Board.key(to), piece);
    return capturedPiece;
  }

  clone(): Board {
    const pieces = Array.from(this.squares.values()).map((piece) => piece.clone());
    return new Board(pieces);
  }

  isEmpty(position: Position): boolean {
    return !this.squares.has(Board.key(position));
  }

  allPieces(): Piece[] {
    return Array.from(this.squares.values());
  }
}
