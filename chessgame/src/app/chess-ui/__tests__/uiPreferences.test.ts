import { describe, expect, it } from 'vitest';
import { ANIMATION_SPEEDS, DEFAULT_UI_PREFERENCES, isUiPreferences, PIECE_STYLES, type UiPreferences } from '@/application/chess/uiPreferences';
import { readUiPreferences, writeUiPreferences, type StoragePort } from '@/infrastructure/storage/chessStorage';
import { isHumanSide, resolveBotSide } from '@/application/chess/trainingSide';
import { Team } from '@/domain/chess';

function storage(initial: string | null = null): StoragePort {
  let value = initial;
  return { getItem: () => value, setItem: (_, next) => { value = next; } };
}

describe('appearance preference', () => {
  it('round trips all supported styles and animation speeds', () => {
    const port = storage();
    expect(readUiPreferences(port)).toEqual(DEFAULT_UI_PREFERENCES);
    for (const pieceStyle of PIECE_STYLES) for (const animationSpeed of ANIMATION_SPEEDS) {
      const value: UiPreferences = { schemaVersion: 1, pieceStyle, animationSpeed, sound: true, volume: .75 };
      expect(writeUiPreferences(port, value)).toBe(true);
      expect(readUiPreferences(port)).toEqual(value);
    }
  });
  it('rejects invalid values and preserves future/malformed preferences', () => {
    for (const invalid of [{ ...DEFAULT_UI_PREFERENCES, volume: 2 }, { ...DEFAULT_UI_PREFERENCES, sound: 'true' }, { ...DEFAULT_UI_PREFERENCES, animationSpeed: 'normalish' }, { ...DEFAULT_UI_PREFERENCES, schemaVersion: 2 }]) {
      expect(isUiPreferences(invalid)).toBe(false);
      const port = storage(JSON.stringify(invalid));
      expect(readUiPreferences(port)).toEqual(DEFAULT_UI_PREFERENCES);
      expect(writeUiPreferences(port, DEFAULT_UI_PREFERENCES)).toBe(false);
      expect(port.getItem('chess.uiPreferences')).toBe(JSON.stringify(invalid));
    }
    const invalid = storage('{');
    expect(readUiPreferences(invalid)).toEqual(DEFAULT_UI_PREFERENCES);
    expect(writeUiPreferences(invalid, DEFAULT_UI_PREFERENCES)).toBe(false);
    expect(readUiPreferences(null)).toEqual(DEFAULT_UI_PREFERENCES);
  });
});
describe('training side', () => {
  it('resolves the opponent according to the explicit human choice', () => {
    expect(resolveBotSide('WHITE')).toBe(Team.Black);
    expect(resolveBotSide('BLACK')).toBe(Team.White);
    expect(resolveBotSide('RANDOM', () => .1)).toBe(Team.White);
    expect(resolveBotSide('RANDOM', () => .9)).toBe(Team.Black);
    expect(isHumanSide('red')).toBe(false);
  });
});
