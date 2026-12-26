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
