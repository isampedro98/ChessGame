import { PieceType, Team, type Game, type Piece } from '@/domain/chess';

export const VALUES: Record<PieceType, number> = {
  [PieceType.Pawn]: 100, [PieceType.Knight]: 320, [PieceType.Bishop]: 330,
  [PieceType.Rook]: 500, [PieceType.Queen]: 900, [PieceType.King]: 0,
};
export type EvaluationMode = 'material' | 'positional';

function centerDistance(piece: Piece): number {
  const { row, column } = piece.getPosition();
  return Math.abs(row - 3.5) + Math.abs(column - 3.5);
}
function positionalBonus(piece: Piece, endgame: boolean): number {
  const { row, column } = piece.getPosition();
  const advance = piece.team === Team.White ? row : 7 - row;
  const centrality = 7 - centerDistance(piece);
  switch (piece.type) {
    case PieceType.Pawn: return advance * (endgame ? 12 : 6) + (column === 3 || column === 4 ? centrality * 4 : 0);
    case PieceType.Knight: return centrality * 12 - 35;
    case PieceType.Bishop: return centrality * 7 + (advance > 0 ? 10 : 0);
    case PieceType.Rook: return advance === 6 ? 25 : centrality * 2;
    case PieceType.Queen: return centrality * (endgame ? 5 : 2);
    case PieceType.King: return endgame ? centrality * 12 : (advance === 0 && (column === 2 || column === 6) ? 30 : 0) - advance * 12 - centrality * 4;
  }
}
/** Centipawns, positive for White. Terminal outcomes are scored by search. */
export function evaluatePosition(game: Game, mode: EvaluationMode = 'positional'): number {
  const pieces = game.getBoard().allPieces();
  const endgame = pieces.reduce((total, piece) => total + (piece.type === PieceType.Pawn ? 0 : VALUES[piece.type]), 0) <= 2600;
  let score = 0;
  for (const team of [Team.White, Team.Black]) {
    const own = pieces.filter(p => p.team === team);
    let value = own.reduce((total, p) => total + VALUES[p.type] + (mode === 'positional' ? positionalBonus(p, endgame) : 0), 0);
    if (mode === 'positional') {
      if (own.filter(p => p.type === PieceType.Bishop).length >= 2) value += 25;
      const pawns = Array<number>(8).fill(0);
      for (const pawn of own.filter(p => p.type === PieceType.Pawn)) pawns[pawn.getPosition().column]++;
      for (let file = 0; file < 8; file++) {
        if (pawns[file] > 1) value -= (pawns[file] - 1) * 15;
        if (pawns[file] && !pawns[file - 1] && !pawns[file + 1]) value -= pawns[file] * 12;
      }
    }
    score += team === Team.White ? value : -value;
  }
  return Math.round(score);
}
