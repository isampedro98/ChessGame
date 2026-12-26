export const BOARD_THEMES = ['olive', 'classic', 'wood'] as const;
export type BoardTheme = typeof BOARD_THEMES[number];
export const DEFAULT_BOARD_THEME: BoardTheme = 'olive';

export function isBoardTheme(value: unknown): value is BoardTheme {
  return typeof value === 'string' && BOARD_THEMES.some(theme => theme === value);
}
