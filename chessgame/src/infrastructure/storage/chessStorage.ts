import { DEFAULT_UI_PREFERENCES, isUiPreferences, type UiPreferences } from "@/application/chess/uiPreferences";
import { DEFAULT_BOARD_THEME, isBoardTheme, type BoardTheme } from "@/application/chess/boardTheme";
import { buildEmptyStats, coerceStats, type Stats } from '@/application/chess/statistics';

const STATS_KEY = 'chess.stats';
const MAX_MOVES_KEY = 'chess.maxMoves';
export type StoragePort = Pick<Storage, 'getItem' | 'setItem'>;
export function getBrowserStorage(): StoragePort | null {
  try { return typeof window === 'undefined' ? null : window.localStorage; } catch { return null; }
}
export function readStats(storage: StoragePort | null): Stats {
  try {
    const raw = storage?.getItem(STATS_KEY);
    return raw ? coerceStats(JSON.parse(raw)) : buildEmptyStats();
  } catch { return buildEmptyStats(); }
}
export function writeStats(storage: StoragePort | null, stats: Stats): boolean {
  if (!storage) return false;
  try {
    const existing = storage.getItem(STATS_KEY);
    // Preserve unreadable or newer data instead of silently overwriting it.
    if (existing) coerceStats(JSON.parse(existing));
    storage.setItem(STATS_KEY, JSON.stringify(stats));
    return true;
  } catch { return false; }
}
export function readMaxMoves(storage: StoragePort | null): number | null {
  try {
    const number = Number(storage?.getItem(MAX_MOVES_KEY));
    return Number.isSafeInteger(number) && number > 0 ? number : null;
  } catch { return null; }
}
export function writeMaxMoves(storage: StoragePort | null, value: number | null): boolean {
  if (!storage) return false;
  try { storage.setItem(MAX_MOVES_KEY, String(value ?? '')); return true; } catch { return false; }
}

const BOARD_THEME_KEY = 'chess.boardTheme';

export function readBoardTheme(storage: StoragePort | null): BoardTheme {
  try {
    const value = storage?.getItem(BOARD_THEME_KEY);
    return isBoardTheme(value) ? value : DEFAULT_BOARD_THEME;
  } catch { return DEFAULT_BOARD_THEME; }
}

export function writeBoardTheme(storage: StoragePort | null, theme: BoardTheme): boolean {
  if (!storage || !isBoardTheme(theme)) return false;
  try {
    const previous = storage.getItem(BOARD_THEME_KEY);
    if (previous !== null && !isBoardTheme(previous)) return false;
    storage.setItem(BOARD_THEME_KEY, theme);
    return true;
  } catch { return false; }
}

const UI_PREFERENCES_KEY = 'chess.uiPreferences';

export function readUiPreferences(storage: StoragePort | null): UiPreferences {
  try {
    const raw = storage?.getItem(UI_PREFERENCES_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return isUiPreferences(parsed) ? parsed : { ...DEFAULT_UI_PREFERENCES };
  } catch { return { ...DEFAULT_UI_PREFERENCES }; }
}
export function writeUiPreferences(storage: StoragePort | null, value: UiPreferences): boolean {
  if (!storage || !isUiPreferences(value)) return false;
  try {
    const raw = storage.getItem(UI_PREFERENCES_KEY);
    if (raw !== null && !isUiPreferences(JSON.parse(raw))) return false;
    storage.setItem(UI_PREFERENCES_KEY, JSON.stringify(value));
    return true;
  } catch { return false; }
}
