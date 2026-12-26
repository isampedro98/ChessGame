'use client';

import { useState } from 'react';
import { useTranslation } from '@/app/i18n/TranslationProvider';
import type { Stats } from '@/application/chess/statistics';

export function StatsPanel({ stats, onExport }: { stats: Stats; onExport: () => void }) {
  const { t } = useTranslation();
  const [copyStatus, setCopyStatus] = useState<string | null>(null);
  const lastGames = [...stats.games].slice(-5).reverse();
  const totals = [
    { title: t('stats.totalGames'), value: stats.totalGames },
    { title: t('stats.whiteWins'), value: stats.winsWhite },
    { title: t('stats.blackWins'), value: stats.winsBlack },
  ];
  async function copyPgn(pgn: string) {
    try {
      await navigator.clipboard.writeText(pgn);
      setCopyStatus(t('workspace.copied'));
    } catch {
      setCopyStatus(t('workspace.copyFailed'));
    }
  }
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{t('stats.title')}</h3>
        <button type="button" onClick={onExport} className="cg-button cg-button--small">{t('menu.exportStats')}</button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {totals.map(item => <div key={item.title} className="rounded-lg bg-background p-2.5">
          <p className="text-xs leading-tight text-muted">{item.title}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{item.value}</p>
        </div>)}
      </div>
      <h4 className="mb-2 mt-5 text-sm font-semibold">{t('stats.recentGames')}</h4>
      {lastGames.length === 0 ? <p className="rounded-lg bg-background p-3 text-sm text-muted">{t('stats.empty')}</p> : (
        <ul className="space-y-2">
          {lastGames.map(g => {
            const outcome = g.terminationReason === 'ABANDONED' ? t('stats.abandoned') :
              g.winner === 'WHITE' ? t('info.winner.whites') :
              g.winner === 'BLACK' ? t('info.winner.blacks') :
              g.terminationReason ? t('info.winner.draw') : t('workspace.unknownResult');
            return <li key={g.id} className="rounded-lg bg-background p-3">
              <div className="flex flex-wrap items-center justify-between gap-1 text-sm">
                <span className="font-semibold">{outcome}</span>
                <time dateTime={g.startedAt} className="text-xs text-muted">{g.startedAt.slice(0,10)}</time>
              </div>
              <p className="mt-1 text-xs text-muted">{g.moves} {t('stats.moves')} · {t('team.white')}: {g.capturedWhite} / {t('team.black')}: {g.capturedBlack}</p>
              {g.pgn && <div className="mt-2 space-y-2">
                <button type="button" className="cg-button cg-button--small" onClick={() => void copyPgn(g.pgn!)}>{t('stats.pgn.copy')}</button>
                <details><summary className="cursor-pointer text-xs text-accent">{t('stats.pgn.show')}</summary>
                  <pre className="mt-2 max-h-32 overflow-auto whitespace-pre-wrap break-all text-xs text-muted">{g.pgn}</pre>
                </details>
              </div>}
            </li>;
          })}
        </ul>
      )}
      {copyStatus && <p role="status" className="mt-2 text-xs text-muted">{copyStatus}</p>}
    </section>
  );
}
