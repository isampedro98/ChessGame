'use client';

import { useTranslation } from '@/app/i18n/TranslationProvider';
import { Team, type GameResult } from '@/domain/chess';

interface GameStatusPanelProps {
  movesCount: number; maxMoves: number | null;
  onChangeMaxMoves: (value: number | null) => void; inCheck: boolean; isCheckmate: boolean; result: GameResult;
}

export function GameStatusPanel({ movesCount, maxMoves, onChangeMaxMoves, inCheck, isCheckmate, result }: GameStatusPanelProps) {
  const { t } = useTranslation();
  const status = result === Team.White ? t('info.winner.whites') : result === Team.Black ? t('info.winner.blacks')
    : result === 'DRAW' ? t('status.state.draw') : inCheck ? t('status.state.check') : t('status.state.active');
  const stateColor = isCheckmate ? 'text-red-200 bg-red-500/10' : result === 'DRAW' ? 'text-muted bg-raised'
    : inCheck ? 'text-amber-200 bg-amber-500/10' : 'text-accent bg-accent/10';
  return (
    <section className="cg-panel p-4 sm:p-5" aria-label={t('status.title')}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{t('status.title')}</h2>
        <span role="status" className={`rounded-md px-2 py-1 text-xs font-semibold ${stateColor}`}>{status}</span>
      </div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-end gap-3">
        <div className="min-w-[85px] rounded-lg bg-background p-3">
          <p className="cg-label">{t('status.moves')}</p>
          <p className="mt-1 font-semibold tabular-nums">{movesCount}{maxMoves !== null && <span className="text-muted"> / {maxMoves}</span>}</p>
        </div>
        <label className="block cg-label">{t('status.maxMoves')}
          <select value={maxMoves ?? ''} onChange={e => onChangeMaxMoves(e.target.value === '' ? null : Number(e.target.value))} className="cg-input mt-1">
            <option value="">{t('status.unlimited')}</option>
            {[40, 50, 60, 80].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      </div>
    </section>
  );
}
