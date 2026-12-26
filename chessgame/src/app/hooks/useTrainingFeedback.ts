'use client';

import { useCallback, useState } from 'react';
import { analyzeTrainingMove } from '@/app/chess-ui/training';
import { type MoveEvent } from '@/app/hooks/useChessUI';
import { useTranslation } from '@/app/i18n/TranslationProvider';
import { Team } from '@/domain/chess';

export type TrainingFeedback = { tone: 'good' | 'ok' | 'warn' | 'bad'; text: string };

export function useTrainingFeedback(botEnabled: boolean, botSide: Team) {
  const { t } = useTranslation();
  const [trainingFeedback, setTrainingFeedback] = useState<TrainingFeedback | null>(null);
  const clearFeedback = useCallback(() => setTrainingFeedback(null), []);
  const onMove = useCallback((event: MoveEvent) => {
    if (!botEnabled) return;
    const analysis = analyzeTrainingMove({
      board: event.boardBefore, move: event.move, legalMoves: event.legalMoves,
      turn: event.turn, moveIndex: event.moveIndex,
    });
    const isBotMove = event.turn === botSide;
    const preferNegative = analysis.delta > 1.4;
    const reasonKeys = isBotMove ? analysis.positiveReasons : preferNegative ? analysis.negativeReasons : analysis.positiveReasons;
    const reasonText = reasonKeys.length > 0
      ? reasonKeys.map(key => t(`training.reason.${key}`)).join(', ')
      : t(preferNegative ? 'training.reason.missed' : 'training.reason.quiet');
    if (isBotMove) {
      setTrainingFeedback({ tone: 'ok', text: t('training.bot', { reasons: reasonText }) });
      return;
    }
    const delta = analysis.delta;
    const [label, tone] = delta <= 0.3 ? ['excellent', 'good'] as const
      : delta <= 0.9 ? ['good', 'good'] as const
      : delta <= 1.5 ? ['ok', 'ok'] as const
      : delta <= 2.3 ? ['inaccuracy', 'warn'] as const
      : delta <= 3.2 ? ['mistake', 'warn'] as const
      : ['blunder', 'bad'] as const;
    setTrainingFeedback({ tone, text: t(`training.player.${label}`, { reasons: reasonText }) });
  }, [botEnabled, botSide, t]);
  return { trainingFeedback, clearFeedback, onMove };
}
