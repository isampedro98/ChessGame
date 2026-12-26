import type { Board } from './core/Board';
import { PieceType, type Piece } from './core/Piece';
import type { Position } from './core/Position';
import { Team } from './core/Team';

// Deterministic SplitMix64 table; BigInt constructors preserve the ES2017 TS target.
const mask = BigInt('0xffffffffffffffff');
let seed = BigInt('0x243f6a8885a308d3');
function nextKey(): bigint {
  seed = (seed + BigInt('0x9e3779b97f4a7c15')) & mask;
  let z = seed;
  z = ((z ^ (z >> BigInt(30))) * BigInt('0xbf58476d1ce4e5b9')) & mask;
  z = ((z ^ (z >> BigInt(27))) * BigInt('0x94d049bb133111eb')) & mask;
  return z ^ (z >> BigInt(31));
}
const types = [PieceType.Pawn, PieceType.Knight, PieceType.Bishop, PieceType.Rook, PieceType.Queen, PieceType.King];
const squares = Array.from({ length: 12 * 64 }, nextKey);
const blackTurn = nextKey();
const rights = Array.from({ length: 4 }, nextKey);
const epFiles = Array.from({ length: 8 }, nextKey);
export const EMPTY_HASH = BigInt(0);

export function pieceHash(piece: Piece | undefined): bigint {
  if (!piece) return EMPTY_HASH;
  const { row, column } = piece.getPosition();
  const kind = types.indexOf(piece.type) + (piece.team === Team.Black ? 6 : 0);
  return squares[kind * 64 + row * 8 + column];
}

/** EP must already be normalized to a legally capturable target. */
export function stateHash(turn: Team, castling: string, legalEp: Position | null): bigint {
  let hash = turn === Team.Black ? blackTurn : EMPTY_HASH;
  for (let i = 0; i < 4; i++) if (castling.includes('KQkq'[i])) hash ^= rights[i];
  if (legalEp) hash ^= epFiles[legalEp.column];
  return hash;
}

/** Full recomputation, used at initialization and as a regression oracle. */
export function hashPosition(board: Board, turn: Team, castling: string, legalEp: Position | null): bigint {
  return board.allPieces().reduce((hash, piece) => hash ^ pieceHash(piece), stateHash(turn, castling, legalEp));
}
