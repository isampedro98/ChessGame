'use client';

import { HUMAN_SIDES, isHumanSide, type HumanSide } from '@/application/chess/trainingSide';
import type { Team } from '@/domain/chess';
import { LEVEL_IDS, DEFAULT_LEVEL, isBotLevel, type BotLevel } from '@/domain/chess-ai/levels';
import type { SearchResult } from '@/domain/chess-ai/search';
import { useTranslation } from '@/app/i18n/TranslationProvider';

interface InfoPanelProps {
  trainingFeedback?: { tone: 'good' | 'ok' | 'warn' | 'bad'; text: string } | null;
  onExportGame: () => void;
  onImportGame: () => void;
  onPlayBot: () => void;
  botEnabled?: boolean;
  botLevel?: BotLevel;
  onBotLevelChange?: (level: BotLevel) => void;
  botThinking?: boolean;
  botFallback?: boolean;
  botSearch?: SearchResult | null;
  finished?: boolean;
  humanSideChoice: HumanSide;
  botSide: Team;
  onHumanSideChange: (choice: HumanSide) => void;
}

export function InfoPanel({ trainingFeedback, onExportGame, onImportGame, onPlayBot,
  botEnabled = false, botLevel = DEFAULT_LEVEL, onBotLevelChange, botThinking = false,
  botFallback = false, botSearch, finished = false, humanSideChoice, botSide, onHumanSideChange,
}: InfoPanelProps) {
  const { t } = useTranslation();
  return (
    <div className="space-y-5">
      <section>
        <h3 className="mb-3 text-sm font-semibold">{t('actions.group.training')}</h3>
        <label className="mb-3 block cg-label">
          {t('bot.humanSide')}
          <select className="cg-input mt-1" value={humanSideChoice} disabled={botEnabled || finished}
            onChange={event => { if (isHumanSide(event.target.value)) onHumanSideChange(event.target.value); }}>
            {HUMAN_SIDES.map(side => <option key={side} value={side}>{t('bot.side.' + side.toLowerCase())}</option>)}
          </select>
        </label>
        <button type="button" onClick={onPlayBot} aria-pressed={botEnabled} disabled={finished} className="cg-button w-full">
          {botEnabled ? t('menu.playBotOn') : t('menu.playBot')}
        </button>
        {botEnabled && <p className="mt-2 text-xs text-muted" role="status">{t('bot.activeSide', { team: t(botSide === 'WHITE' ? 'team.black' : 'team.white') })}</p>}
        <label className="mt-3 block cg-label">
          {t('bot.level')}
          <select value={botLevel} onChange={event => { if (isBotLevel(event.target.value)) onBotLevelChange?.(event.target.value); }}
            className="cg-input mt-1">{LEVEL_IDS.map(level => <option key={level} value={level}>{t(`bot.level.${level}`)}</option>)}</select>
        </label>
        {botEnabled && botThinking && <p role="status" className="mt-3 text-sm text-accent">{t('bot.thinking')}</p>}
        {botEnabled && botFallback && <p role="status" className="mt-3 text-sm text-amber-300">{t('bot.fallback')}</p>}
        {botEnabled && !botThinking && botSearch && (
          <p className="mt-3 text-xs tabular-nums text-muted">{t('bot.searchStats', { depth: botSearch.depthCompleted, nodes: botSearch.nodes, ms: botSearch.elapsedMs })}</p>
        )}
        {trainingFeedback && (
          <p role="status" className={`mt-3 rounded-lg border border-line p-3 text-sm ${trainingFeedback.tone === 'good' ? 'text-accent' : trainingFeedback.tone === 'warn' ? 'text-amber-200' : trainingFeedback.tone === 'bad' ? 'text-red-200' : 'text-muted'}`}>
            {trainingFeedback.text}
          </p>
        )}
      </section>
      <section className="border-t border-line pt-4">
        <h3 className="mb-3 text-sm font-semibold">{t('actions.group.data')}</h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button type="button" className="cg-button" onClick={onImportGame}>{t('menu.import')}</button>
          <button type="button" className="cg-button" onClick={onExportGame}>{t('menu.exportGame')}</button>
        </div>
      </section>
    </div>
  );
}
