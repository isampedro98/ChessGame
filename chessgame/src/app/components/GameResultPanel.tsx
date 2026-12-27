'use client';

import { useId } from 'react';
import type { GameSummary } from '@/application/chess/statistics';
import { useTranslation } from '@/app/i18n/TranslationProvider';

interface GameResultPanelProps {
  summary: GameSummary;
  botEnabled: boolean;
  onRematch: () => void;
  onNewGame: () => void;
  onKeepViewing: () => void;
}

/** Shared presentation of the recorded result. The session owns every action. */
export function GameResultPanel({ summary, botEnabled, onRematch, onNewGame, onKeepViewing }: GameResultPanelProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const result = summary.winner === 'WHITE' ? t('info.winner.whites')
    : summary.winner === 'BLACK' ? t('info.winner.blacks') : t('info.winner.draw');
  const reason = summary.terminationReason === 'MOVE_LIMIT' ? t('workspace.result.moveLimit')
    : summary.terminationReason === 'ENGINE' && summary.winner ? t('status.state.checkmate') : null;

  return (
    <section className="cg-result-panel" aria-labelledby={titleId} data-testid="game-result-panel">
      <p className="cg-label">{t('workspace.finished')}</p>
      <h3 id={titleId} className="mt-1 text-lg font-bold leading-tight sm:text-xl">{result}</h3>
      <p className="mt-1 text-xs text-muted">
        {reason && <>{reason} · </>}{t('workspace.result.moves', { count: summary.moves })}
      </p>
      <div className="cg-result-actions mt-3">
        <button type="button" className="cg-button cg-button--primary" onClick={onRematch}>
          {t(botEnabled ? 'workspace.rematch' : 'workspace.result.rematchLocal')}
        </button>
        <button type="button" className="cg-button" onClick={onNewGame}>{t('menu.newGame')}</button>
        <button type="button" className="cg-button cg-button--ghost" onClick={onKeepViewing}>{t('workspace.keepViewing')}</button>
      </div>
    </section>
  );
}
