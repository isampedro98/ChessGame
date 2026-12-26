'use client';

import { BOARD_THEMES, type BoardTheme } from '@/application/chess/boardTheme';
import { ANIMATION_SPEEDS, PIECE_STYLES, isAnimationSpeed, isPieceStyle, type UiPreferences } from '@/application/chess/uiPreferences';
import { useTranslation } from '@/app/i18n/TranslationProvider';
import { ChessPieceIcon } from '@/app/components/ChessPieceIcon';
import { PieceType, Team } from '@/domain/chess';

export function AppearanceSettings({ theme, changeTheme, preferences, update, warning, unlockSound }: {
  theme: BoardTheme; changeTheme: (value: string) => void;
  preferences: UiPreferences; update: (patch: Partial<Omit<UiPreferences, 'schemaVersion'>>) => void;
  warning: boolean; unlockSound: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="space-y-4">
      <label className="block cg-label">
        {t('theme.title')}
        <select className="cg-input mt-1" value={theme} onChange={event => changeTheme(event.target.value)}>
          {BOARD_THEMES.map(value => <option key={value} value={value}>{t('theme.' + value)}</option>)}
        </select>
      </label>
      <fieldset>
        <legend className="mb-2 cg-label">{t('settings.pieces')}</legend>
        <div className="grid grid-cols-3 gap-2">
          {PIECE_STYLES.map(style => (
            <button type="button" key={style} className="cg-button flex-col gap-1 px-1" aria-pressed={preferences.pieceStyle === style}
              onClick={() => { if (isPieceStyle(style)) update({ pieceStyle: style }); }}>
              <span className="flex">
                <ChessPieceIcon type={PieceType.Knight} team={Team.White} style={style} className="h-8 w-8" />
                <ChessPieceIcon type={PieceType.Knight} team={Team.Black} style={style} className="h-8 w-8" />
              </span>
              <span className="text-xs">{t('settings.pieces.' + style)}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <label className="block cg-label">
        {t('settings.animation')}
        <select className="cg-input mt-1" value={preferences.animationSpeed} onChange={event => {
          if (isAnimationSpeed(event.target.value)) update({ animationSpeed: event.target.value });
        }}>
          {ANIMATION_SPEEDS.map(speed => <option key={speed} value={speed}>{t('settings.animation.' + speed)}</option>)}
        </select>
      </label>
      <p className="text-xs text-muted">{t('settings.reducedMotion')}</p>
      <div className="space-y-3 border-t border-line pt-3">
        <label className="flex items-center justify-between gap-2 text-sm font-semibold">
          {t('settings.sound')}
          <input type="checkbox" className="h-5 w-5 accent-accent" checked={preferences.sound}
            onChange={event => { if (event.target.checked) unlockSound(); update({ sound: event.target.checked }); }} />
        </label>
        <label className="block cg-label">
          {t('settings.volume')} · {Math.round(preferences.volume * 100)}%
          <input type="range" className="mt-2 w-full accent-accent" min={0} max={100} step={5}
            value={Math.round(preferences.volume * 100)} onChange={event => update({ volume: Number(event.target.value) / 100 })} />
        </label>
      </div>
      {warning && <p role="status" className="text-xs text-amber-300">{t('theme.storageWarning')}</p>}
    </div>
  );
}
