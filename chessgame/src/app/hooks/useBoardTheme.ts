'use client';

import { useEffect, useState } from 'react';
import { DEFAULT_BOARD_THEME, isBoardTheme, type BoardTheme } from '@/application/chess/boardTheme';
import { getBrowserStorage, readBoardTheme, writeBoardTheme } from '@/infrastructure/storage/chessStorage';

export function useBoardTheme() {
  const [theme, setTheme] = useState<BoardTheme>(DEFAULT_BOARD_THEME);
  const [themeWarning, setThemeWarning] = useState(false);
  useEffect(() => { setTheme(readBoardTheme(getBrowserStorage())); }, []);
  function changeTheme(value: string) {
    if (!isBoardTheme(value)) return;
    setTheme(value);
    setThemeWarning(!writeBoardTheme(getBrowserStorage(), value));
  }
  return { theme, changeTheme, themeWarning };
}
