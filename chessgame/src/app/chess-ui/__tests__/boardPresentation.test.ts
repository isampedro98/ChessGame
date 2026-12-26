import { expect, test } from 'vitest';
import { orientSquares, adjacentSquareIndex } from '../boardPresentation';

test('flipping preserves the coordinate identities and does not mutate the original order', () => {
  const squares = Array.from({ length: 64 }, (_, index) => ({ key: `${7 - Math.floor(index / 8)},${index % 8}` }));
  const reversed = orientSquares(squares, true);
  expect(reversed[0]).toBe(squares[63]);
  expect(reversed[63]).toBe(squares[0]);
  expect(orientSquares(squares, false)).toBe(squares);
  expect(squares[0].key).toBe('7,0');
});
test('keyboard navigation is bounded by visual rank and file', () => {
  expect(adjacentSquareIndex(0, 'ArrowLeft')).toBe(0);
  expect(adjacentSquareIndex(7, 'ArrowRight')).toBe(7);
  expect(adjacentSquareIndex(63, 'ArrowDown')).toBe(63);
  expect(adjacentSquareIndex(0, 'ArrowUp')).toBe(0);
  expect(adjacentSquareIndex(27, 'ArrowRight')).toBe(28);
  expect(adjacentSquareIndex(27, 'ArrowUp')).toBe(19);
  expect(adjacentSquareIndex(27, 'Home')).toBe(24);
  expect(adjacentSquareIndex(27, 'End')).toBe(31);
  expect(adjacentSquareIndex(27, 'Enter')).toBeNull();
});

import { crossedDragThreshold, pieceTransitions } from '../boardPresentation';

test('drag threshold tolerates small tap movement and includes diagonal displacement', () => {
  expect(crossedDragThreshold({ x: 10, y: 10 }, { x: 13, y: 14 })).toBe(false);
  expect(crossedDragThreshold({ x: 10, y: 10 }, { x: 14, y: 15 })).toBe(true);
});

test('visual snapshots detect castling, en passant, and promotion without deriving rules', () => {
  const king = { id: 'k', square: 'e1', type: 'KING', team: 'WHITE' };
  const rook = { id: 'r', square: 'h1', type: 'ROOK', team: 'WHITE' };
  expect(pieceTransitions([king, rook], [{ ...king, square: 'g1' }, { ...rook, square: 'f1' }]).moved).toHaveLength(2);
  const pawn = { id: 'p', square: 'e5', type: 'PAWN', team: 'WHITE' };
  const victim = { id: 'v', square: 'd5', type: 'PAWN', team: 'BLACK' };
  const ep = pieceTransitions([pawn, victim], [{ ...pawn, square: 'd6' }]);
  expect(ep.captured).toEqual([victim]);
  expect(ep.moved[0].after.square).toBe('d6');
  const promotion = pieceTransitions([{ ...pawn, square: 'a7' }], [{ ...pawn, square: 'a8', type: 'QUEEN' }]);
  expect(promotion.moved[0].promoted).toBe(true);
  expect(promotion.captured).toEqual([]);
});
