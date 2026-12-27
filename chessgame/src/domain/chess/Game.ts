import { Team, oppositeTeam } from './core/Team';
import type { Move, MoveResolution } from './core/Move';
import type { Piece } from './core/Piece';
import { Board } from './core/Board';
import { PieceType } from './core/Piece';
import { Position } from './core/Position';
import { CastleMove } from './moves/CastleMove';
import { EnPassantMove } from './moves/EnPassantMove';
import { PromotionMove } from './moves/PromotionMove';
import { hashPosition, pieceHash, stateHash } from './zobrist';

/** Half-moves (plies) since last capture or pawn move; used for 50-move rule. */
const FIFTY_MOVE_THRESHOLD = 100;
const PROMOTIONS = [PieceType.Queen, PieceType.Rook, PieceType.Bishop, PieceType.Knight];
const KNIGHT_OFFSETS = [[-2,-1], [-2,1], [-1,-2], [-1,2], [1,-2], [1,2], [2,-1], [2,1]] as const;
const ATTACK_RAYS = [[1,0], [-1,0], [0,1], [0,-1], [1,1], [1,-1], [-1,1], [-1,-1]] as const;
const inBounds = (row: number, col: number) => row >= 0 && row < 8 && col >= 0 && col < 8;

interface MoveRecord {
  move: Move;
  resolution: MoveResolution;
}

export type GameResult = Team | 'DRAW' | null;

export interface GameFromFENOptions {
  turn?: Team;
  halfMoveClock?: number;
  castlingRights?: string;
  enPassantTarget?: Position | null;
  fullMoveNumber?: number;
}

export class Game {
  private readonly board: Board;
  private turn: Team = Team.White;
  private readonly history: MoveRecord[] = [];
  /** Half-move count for 50-move rule: resets on capture or pawn move. */
  private halfMovesWithoutCaptureOrPawn = 0;
  private castlingRights: string;
  private enPassantTarget: Position | null;
  private fullMoveNumber: number;
  private readonly initialFEN: string;
  private readonly positions: { hash: bigint; exact: string; legalEp: Position | null }[] = [];
  // Exact identity within a hash bucket prevents a Zobrist collision from drawing a game.
  private readonly repetitions = new Map<bigint, Map<string, number>>();
  private readonly stateStack: {
    halfMove: number;
    fullMove: number;
    castling: string;
    enPassant: Position | null;
  }[] = [];

  constructor(pieces: Piece[], options?: GameFromFENOptions) {
    this.board = new Board(pieces);
    if (options?.turn !== undefined) this.turn = options.turn;
    if (options?.halfMoveClock !== undefined) this.halfMovesWithoutCaptureOrPawn = options.halfMoveClock;
    this.fullMoveNumber = options?.fullMoveNumber ?? 1;
    this.enPassantTarget = options?.enPassantTarget ?? null;
    this.castlingRights = options?.castlingRights ?? this.inferCastlingRights();
    this.initialFEN = this.toFEN();
    const legalEp = this.getLegalEnPassantTarget();
    this.recordPosition(hashPosition(this.board, this.turn, this.castlingRights, legalEp), legalEp);
  }

  getInitialFEN(): string {
    return this.initialFEN;
  }

  private inferCastlingRights(): string {
    let rights = '';
    for (const [team, row, kingSide, queenSide] of [
      [Team.White, 0, 'K', 'Q'],
      [Team.Black, 7, 'k', 'q'],
    ] as const) {
      const king = this.board.getPiece(Position.fromCoordinates(row, 4));
      if (king?.type !== PieceType.King || king.team !== team) continue;
      for (const [col, right] of [[7, kingSide], [0, queenSide]] as const) {
        const rook = this.board.getPiece(Position.fromCoordinates(row, col));
        if (rook?.team === team && rook.type === PieceType.Rook) rights += right;
      }
    }
    return rights || '-';
  }

  getBoard(): Board {
    return this.board;
  }

  getTurn(): Team {
    return this.turn;
  }

  /** Half-moves (plies) since last capture or pawn move; for FEN and 50-move rule. */
  getHalfMoveClock(): number {
    return this.halfMovesWithoutCaptureOrPawn;
  }

  /** Full move number (1-based); for FEN. */
  getFullMoveNumber(): number {
    return this.fullMoveNumber;
  }

  /** Whether the given team's king is in check in the current position. */
  isKingInCheck(team: Team): boolean {
    return this.isInCheck(this.board, team);
  }

  /** Canonical piece placement shared by FEN and exact repetition identity. */
  private placementFEN(): string {
    const board = this.board;
    const pieceToChar: Record<PieceType, string> = {
      [PieceType.Pawn]: 'P',
      [PieceType.Knight]: 'N',
      [PieceType.Bishop]: 'B',
      [PieceType.Rook]: 'R',
      [PieceType.Queen]: 'Q',
      [PieceType.King]: 'K',
    };
    const ranks: string[] = [];
    for (let row = 7; row >= 0; row -= 1) {
      let rank = '';
      let empty = 0;
      for (let col = 0; col < 8; col += 1) {
        const piece = board.getPieceAt(row, col);
        if (!piece) {
          empty += 1;
          continue;
        }
        if (empty > 0) {
          rank += String(empty);
          empty = 0;
        }
        const c = pieceToChar[piece.type];
        rank += piece.team === Team.White ? c : c.toLowerCase();
      }
      if (empty > 0) rank += String(empty);
      ranks.push(rank);
    }
    return ranks.join('/');
  }

  /**
   * Returns the current position in standard FEN (Forsyth–Edwards Notation).
   * Format: piecePlacement activeColor castlingRights enPassantTarget halfmoveClock fullMoveNumber
   */
  toFEN(): string {
    const placement = this.placementFEN();
    const activeColor = this.turn === Team.White ? 'w' : 'b';
    const ep = this.enPassantTarget?.toAlgebraic() ?? '-';
    return `${placement} ${activeColor} ${this.castlingRights} ${ep} ${this.getHalfMoveClock()} ${this.getFullMoveNumber()}`;
  }

  // Winner detection helpers
  private kingPosition(board: Board, team: Team): Position | null {
    const king = board.findPiece(team, PieceType.King);
    return king ? king.getPosition() : null;
  }

  /** Geometric attack detection, not legal moves: pinned attackers still attack. */
  private isSquareAttacked(board: Board, square: Position, byTeam: Team): boolean {
    const { row, column } = square;
    const pawnRow = row + (byTeam === Team.White ? -1 : 1);
    for (const pawnColumn of [column - 1, column + 1]) {
      const pawn = board.getPieceAt(pawnRow, pawnColumn);
      if (pawn?.team === byTeam && pawn.type === PieceType.Pawn) return true;
    }
    for (const [dr, dc] of KNIGHT_OFFSETS) {
      const knight = board.getPieceAt(row + dr, column + dc);
      if (knight?.team === byTeam && knight.type === PieceType.Knight) return true;
    }
    for (const [dr, dc] of ATTACK_RAYS) {
      const diagonal = dr !== 0 && dc !== 0;
      for (let distance = 1; ; distance++) {
        const r = row + dr * distance, c = column + dc * distance;
        if (!inBounds(r, c)) break;
        const piece = board.getPieceAt(r, c);
        if (!piece) continue;
        if (piece.team === byTeam && (
          piece.type === PieceType.Queen ||
          piece.type === (diagonal ? PieceType.Bishop : PieceType.Rook) ||
          (distance === 1 && piece.type === PieceType.King)
        )) return true;
        break; // The first occupied square blocks the ray, regardless of color.
      }
    }
    return false;
  }

  private isInCheck(board: Board, team: Team): boolean {
    const kingPos = this.kingPosition(board, team);
    if (!kingPos) {
      return true;
    }
    return this.isSquareAttacked(board, kingPos, oppositeTeam(team));
  }

  private hasLegalMove(team: Team): boolean {
    if (team !== this.turn) return false;
    const king = this.kingPosition(this.board, team);
    return this.board.getPiecesByTeam(team).some((piece) =>
      this.pseudoMovesFor(piece).some(move => this.isLegalCandidate(move, piece, king)));
  }

  private hasInsufficientMaterial(): boolean {
    const nonKings = this.board.allPieces().filter((p) => p.type !== PieceType.King);
    if (nonKings.some((p) => [PieceType.Pawn, PieceType.Rook, PieceType.Queen].includes(p.type))) return false;
    if (nonKings.length <= 1) return true;
    // Only bishops on squares of the same color cannot produce a legal mate.
    return nonKings.every((p) => p.type === PieceType.Bishop &&
      (p.getPosition().row + p.getPosition().column) % 2 ===
      (nonKings[0].getPosition().row + nonKings[0].getPosition().column) % 2);
  }

  private getLegalEnPassantTarget(): Position | null {
    // An EP target distinguishes positions only when a legal capture exists.
    const canCapture = this.enPassantTarget !== null && this.board.getPiecesByTeam(this.turn)
      .some((piece) => this.enPassantMovesFor(piece).some((move) => {
        const clone = this.board.clone();
        move.execute(clone);
        return !this.isInCheck(clone, this.turn);
      }));
    return canCapture ? this.enPassantTarget : null;
  }

  /** Position identity excludes clocks, but includes legal EP and castling rights. */
  getZobristHash(): bigint {
    return this.positions[this.positions.length - 1].hash;
  }

  /** Exact canonical identity for collision-safe search hints. */
  getSearchPositionIdentity(): string {
    return this.positions[this.positions.length - 1].exact;
  }

  /**
   * Draw-sensitive cache context. Positions before the last pawn move or
   * capture cannot recur; retain the entire known reversible history as a
   * multiset, not just the repetition count of the current position.
   */
  getSearchRepetitionContext(): string {
    const start = Math.max(0, this.positions.length - 1 - this.halfMovesWithoutCaptureOrPawn);
    return JSON.stringify([this.halfMovesWithoutCaptureOrPawn,
      this.positions.slice(start).map(position => position.exact).sort()]);
  }

  getRepetitionCount(): number {
    const { hash, exact } = this.positions[this.positions.length - 1];
    return this.repetitions.get(hash)?.get(exact) ?? 0;
  }

  private recordPosition(hash: bigint, legalEp: Position | null): void {
    const exact = `${this.placementFEN()} ${this.turn === Team.White ? 'w' : 'b'} ${this.castlingRights} ${legalEp?.toAlgebraic() ?? '-'}`;
    let bucket = this.repetitions.get(hash);
    if (!bucket) {
      bucket = new Map();
      this.repetitions.set(hash, bucket);
    }
    bucket.set(exact, (bucket.get(exact) ?? 0) + 1);
    this.positions.push({ hash, exact, legalEp });
  }

  private forgetPosition(): void {
    const { hash, exact } = this.positions.pop()!;
    const bucket = this.repetitions.get(hash)!;
    const count = bucket.get(exact)!;
    if (count === 1) bucket.delete(exact);
    else bucket.set(exact, count - 1);
    if (bucket.size === 0) this.repetitions.delete(hash);
  }

  private hasThreefoldRepetition(): boolean {
    return this.getRepetitionCount() >= 3;
  }

  private hasFiftyMoveDraw(): boolean {
    return this.halfMovesWithoutCaptureOrPawn >= FIFTY_MOVE_THRESHOLD;
  }

  private promotionRow(team: Team): number {
    return team === Team.White ? 7 : 0;
  }

  private castlingMovesFor(king: Piece): Move[] {
    if (king.type !== PieceType.King) {
      return [];
    }
    const team = king.team;
    const row = team === Team.White ? 0 : 7;
    if (!king.getPosition().equals(Position.fromCoordinates(row, 4))) return [];
    if (this.isInCheck(this.board, team)) {
      return [];
    }

    const enemy = oppositeTeam(team);
    const moves: Move[] = [];

    const kingSideRookFrom = Position.fromCoordinates(row, 7);
    const kingSideRook = this.board.getPiece(kingSideRookFrom);
    const canCastleKingside = this.castlingRights.includes(team === Team.White ? 'K' : 'k');
    if (
      kingSideRook && kingSideRook.type === PieceType.Rook &&
      kingSideRook.team === team && canCastleKingside
    ) {
      const f = Position.fromCoordinates(row, 5);
      const g = Position.fromCoordinates(row, 6);
      if (
        this.board.isEmpty(f) &&
        this.board.isEmpty(g) &&
        !this.isSquareAttacked(this.board, f, enemy) &&
        !this.isSquareAttacked(this.board, g, enemy)
      ) {
        moves.push(new CastleMove(king.id, king.getPosition(), g, kingSideRook.id, kingSideRookFrom, f));
      }
    }

    const queenSideRookFrom = Position.fromCoordinates(row, 0);
    const queenSideRook = this.board.getPiece(queenSideRookFrom);
    const canCastleQueenside = this.castlingRights.includes(team === Team.White ? 'Q' : 'q');
    if (
      queenSideRook && queenSideRook.type === PieceType.Rook &&
      queenSideRook.team === team && canCastleQueenside
    ) {
      const b = Position.fromCoordinates(row, 1);
      const c = Position.fromCoordinates(row, 2);
      const d = Position.fromCoordinates(row, 3);
      if (
        this.board.isEmpty(b) &&
        this.board.isEmpty(c) &&
        this.board.isEmpty(d) &&
        !this.isSquareAttacked(this.board, d, enemy) &&
        !this.isSquareAttacked(this.board, c, enemy)
      ) {
        moves.push(new CastleMove(king.id, king.getPosition(), c, queenSideRook.id, queenSideRookFrom, d));
      }
    }

    return moves;
  }

  private enPassantMovesFor(pawn: Piece): Move[] {
    const target = this.enPassantTarget;
    if (pawn.type !== PieceType.Pawn || !target || !this.board.isEmpty(target)) return [];
    const from = pawn.getPosition();
    const direction = pawn.team === Team.White ? 1 : -1;
    if (from.row !== (pawn.team === Team.White ? 4 : 3) ||
        target.row !== from.row + direction || Math.abs(target.column - from.column) !== 1) return [];
    const capturedPos = Position.fromCoordinates(from.row, target.column);
    const captured = this.board.getPiece(capturedPos);
    if (captured?.type !== PieceType.Pawn || captured.team === pawn.team) return [];
    return [new EnPassantMove(pawn.id, from, target, capturedPos)];
  }

  getResult(): GameResult {
    const whiteKing = this.kingPosition(this.board, Team.White);
    const blackKing = this.kingPosition(this.board, Team.Black);
    if (!whiteKing || !blackKing) {
      return 'DRAW';
    }

    const current = this.turn;
    if (!this.hasLegalMove(current)) return this.isInCheck(this.board, current) ? oppositeTeam(current) : 'DRAW';
    // Casual policy: automatically accept the claimable threefold/50-move draws.
    if (this.hasInsufficientMaterial() || this.hasThreefoldRepetition() || this.hasFiftyMoveDraw()) return 'DRAW';
    return null;
  }

  getWinner(): Team | null {
    const result = this.getResult();
    return result === Team.White || result === Team.Black ? result : null;
  }

  executeMove(move: Move): void {
    const piece = this.board.getPiece(move.from);
    if (!piece) {
      throw new Error('There is no piece on the source square.');
    }
    if (piece.team !== this.turn) {
      throw new Error('It is not that team\'s turn.');
    }
    if (piece.id !== move.pieceId) {
      throw new Error('The piece specified does not match the move descriptor.');
    }

    // Validate untrusted move intents against the current legal move set.
    // Execute only the canonical move, never externally supplied special-move metadata.
    if (move instanceof PromotionMove) move.validate(this.board);
    // Only matching pseudo-legal candidates need the expensive king-safety check.
    const king = this.kingPosition(this.board, piece.team);
    const legal = this.pseudoMovesFor(piece).find((candidate) =>
      candidate.from.equals(move.from) && candidate.to.equals(move.to) &&
      candidate.constructor === move.constructor &&
      (!(candidate instanceof PromotionMove) ||
        (move instanceof PromotionMove && candidate.promotionType === move.promotionType)) &&
      this.isLegalCandidate(candidate, piece, king));
    if (!legal) throw new Error('Illegal move in the current position.');
    const wasPawn = piece.type === PieceType.Pawn;
    const before = {
      halfMove: this.halfMovesWithoutCaptureOrPawn,
      fullMove: this.fullMoveNumber,
      castling: this.castlingRights,
      enPassant: this.enPassantTarget,
    };
    // Only these squares can change; use the canonical move, not caller metadata.
    const affected = [legal.from, legal.to];
    if (legal instanceof CastleMove) {
      const short = legal.to.column > legal.from.column;
      affected.push(Position.fromCoordinates(legal.from.row, short ? 7 : 0),
        Position.fromCoordinates(legal.from.row, short ? 5 : 3));
    }
    if (legal instanceof EnPassantMove) affected.push(Position.fromCoordinates(legal.from.row, legal.to.column));
    const previous = this.positions[this.positions.length - 1];
    let hash = previous.hash ^ stateHash(this.turn, this.castlingRights, previous.legalEp);
    for (const square of affected) hash ^= pieceHash(this.board.getPiece(square));
    const captured = this.board.getPiece(legal.to);
    const resolution = legal.execute(this.board);
    let rights = this.castlingRights;
    const removeRookRight = (team: Team, square: Position) => {
      if (square.row !== (team === Team.White ? 0 : 7)) return;
      if (square.column === 0) rights = rights.replace(team === Team.White ? 'Q' : 'q', '');
      if (square.column === 7) rights = rights.replace(team === Team.White ? 'K' : 'k', '');
    };
    if (piece.type === PieceType.King) rights = rights.replace(piece.team === Team.White ? /[KQ]/g : /[kq]/g, '');
    if (piece.type === PieceType.Rook) removeRookRight(piece.team, legal.from);
    if (captured?.type === PieceType.Rook) removeRookRight(captured.team, legal.to);
    this.castlingRights = rights || '-';
    this.enPassantTarget = wasPawn && Math.abs(legal.to.row - legal.from.row) === 2
      ? Position.fromCoordinates((legal.from.row + legal.to.row) / 2, legal.to.column)
      : null;
    this.history.push({ move: legal, resolution });
    this.stateStack.push(before);
    if (this.turn === Team.Black) this.fullMoveNumber += 1;
    this.turn = oppositeTeam(this.turn);
    this.halfMovesWithoutCaptureOrPawn = resolution.capturedPiece || wasPawn ? 0 : before.halfMove + 1;
    const legalEp = this.getLegalEnPassantTarget();
    for (const square of affected) hash ^= pieceHash(this.board.getPiece(square));
    this.recordPosition(hash ^ stateHash(this.turn, this.castlingRights, legalEp), legalEp);
  }

  undoLastMove(): void {
    const record = this.history.pop();
    const before = this.stateStack.pop();
    if (!record || !before) return;
    record.move.revert(this.board, record.resolution);
    this.forgetPosition();
    this.halfMovesWithoutCaptureOrPawn = before.halfMove;
    this.fullMoveNumber = before.fullMove;
    this.castlingRights = before.castling;
    this.enPassantTarget = before.enPassant;
    this.turn = oppositeTeam(this.turn);
  }

  moveHistory(): ReadonlyArray<MoveRecord> {
    return this.history.slice();
  }

  private pseudoMovesFor(piece: Piece): Move[] {
    let candidates = piece.generateMoves(this.board);
    if (piece.type === PieceType.Pawn) {
      const promotionRow = this.promotionRow(piece.team);
      candidates = candidates.flatMap((move) =>
        move.to.row === promotionRow ? PROMOTIONS.map((type) => new PromotionMove(piece.id, move.from, move.to, type)) : [move],
      );
      candidates = [...candidates, ...this.enPassantMovesFor(piece)];
    }
    if (piece.type === PieceType.King) {
      candidates = [...candidates, ...this.castlingMovesFor(piece)];
    }

    return candidates;
  }

  private isLegalCandidate(move: Move, piece: Piece, king: Position | null): boolean {
    if (!king || this.board.getPiece(move.to)?.type === PieceType.King) return false;
    const clone = this.board.clone();
    try {
      move.execute(clone);
    } catch {
      return false;
    }
    const kingAfter = piece.type === PieceType.King ? move.to : king;
    return !this.isSquareAttacked(clone, kingAfter, oppositeTeam(piece.team));
  }

  generateMovesFor(pieceId: string): Move[] {
    const piece = this.board.getPieceById(pieceId);
    if (!piece || piece.team !== this.turn) return [];
    const king = this.kingPosition(this.board, piece.team);
    return this.pseudoMovesFor(piece).filter(move => this.isLegalCandidate(move, piece, king));
  }
}
