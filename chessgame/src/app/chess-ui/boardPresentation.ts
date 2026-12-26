/** Presentation only: reversing the visual order never changes a square's coordinates. */
export function orientSquares<T>(squares: readonly T[], flipped: boolean): readonly T[] {
  return flipped ? [...squares].reverse() : squares;
}

/** Keyboard movement stays inside the visual rank/file; Home and End stay on the rank. */
export function adjacentSquareIndex(index: number, key: string): number | null {
  if (!Number.isInteger(index) || index < 0 || index >= 64) return null;
  const col = index % 8;
  switch (key) {
    case 'ArrowLeft': return col > 0 ? index - 1 : index;
    case 'ArrowRight': return col < 7 ? index + 1 : index;
    case 'ArrowUp': return index >= 8 ? index - 8 : index;
    case 'ArrowDown': return index < 56 ? index + 8 : index;
    case 'Home': return index - col;
    case 'End': return index - col + 7;
    default: return null;
  }
}

export type BoardPoint = { x: number; y: number };
export function crossedDragThreshold(start: BoardPoint, end: BoardPoint, threshold = 6): boolean {
  return Math.hypot(end.x - start.x, end.y - start.y) >= threshold;
}

/** Immutable visual snapshots (never retain mutable domain Piece references). */
export type VisualPiece = { id: string; square: string; type: string; team: string };
export function pieceTransitions(before: readonly VisualPiece[], after: readonly VisualPiece[]) {
  const previous = new Map(before.map(piece => [piece.id, piece]));
  const current = new Set(after.map(piece => piece.id));
  return {
    moved: after.flatMap(piece => {
      const old = previous.get(piece.id);
      return old && (old.square !== piece.square || old.type !== piece.type)
        ? [{ before: old, after: piece, promoted: old.type !== piece.type }] : [];
    }),
    captured: before.filter(piece => !current.has(piece.id)),
  };
}
