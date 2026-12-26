import { describe, expect, it } from 'vitest';
import { BOARD_THEMES, isBoardTheme, DEFAULT_BOARD_THEME } from '@/application/chess/boardTheme';
import { readBoardTheme, writeBoardTheme, type StoragePort } from '@/infrastructure/storage/chessStorage';

function memoryStorage(initial?: string): StoragePort {
  const values = new Map(initial === undefined ? [] : [['chess.boardTheme', initial]]);
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); } };
}

describe('board theme preference', () => {
  it('round trips every supported choice', () => {
    const storage = memoryStorage();
    expect(readBoardTheme(storage)).toBe(DEFAULT_BOARD_THEME);
    for (const theme of BOARD_THEMES) {
      expect(writeBoardTheme(storage, theme)).toBe(true);
      expect(readBoardTheme(storage)).toBe(theme);
    }
  });
  it('rejects unsupported values and preserves unknown stored data', () => {
    const storage = memoryStorage('future-theme');
    expect(isBoardTheme('future-theme')).toBe(false);
    expect(isBoardTheme(null)).toBe(false);
    expect(readBoardTheme(storage)).toBe(DEFAULT_BOARD_THEME);
    expect(writeBoardTheme(storage, 'wood')).toBe(false);
    expect(storage.getItem('chess.boardTheme')).toBe('future-theme');
  });
  it('falls back safely when browser storage is unavailable', () => {
    const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    expect(readBoardTheme(null)).toBe(DEFAULT_BOARD_THEME);
    expect(readBoardTheme(blocked)).toBe(DEFAULT_BOARD_THEME);
    expect(writeBoardTheme(null, 'classic')).toBe(false);
    expect(writeBoardTheme(blocked, 'classic')).toBe(false);
  });
});
