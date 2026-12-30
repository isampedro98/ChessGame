'use client';
import { useTranslation } from '@/app/i18n/TranslationProvider';
import type { useCoach } from '@/app/hooks/useCoach';
import { formatCoachMove, type CoachCandidate } from '@/domain/chess-ai/coach';
import type { MoveIntent } from '@/domain/chess-ai/moveIntent';
import { MATE } from '@/domain/chess-ai/transpositionTable';

export function CoachPanel({ coach, blocked }: { coach: ReturnType<typeof useCoach>; blocked: boolean }) {
  const { t } = useTranslation();
  const report = coach.report;
  const best = report?.candidates[0];
  const stage = coach.stage ?? 1;
  const next = report?.candidates[1];
  const pieceName = (piece: string) => t('piece.' + piece.toLowerCase());
  const moveText = (move: MoveIntent) => formatCoachMove(move) + (move.promotion ? ' = ' + pieceName(move.promotion) : '');
  const scoreText = (score: number) => Math.abs(score) > MATE / 2
    ? t(score > 0 ? 'coach.mateFor' : 'coach.mateAgainst', { plies: MATE - Math.abs(score) })
    : (score >= 0 ? '+' : '') + (score / 100).toFixed(2);
  const delta = (score: number) => (score >= 0 ? '+' : '') + (score / 100).toFixed(2);
  const facts = (candidate: CoachCandidate) => [
    candidate.immediateMate ? t('coach.factMate') : candidate.givesCheck ? t('coach.factCheck') : null,
    candidate.captured ? t('coach.factCapture', { piece: pieceName(candidate.captured) }) : null,
    candidate.move.promotion ? t('coach.factPromotion', { piece: pieceName(candidate.move.promotion) }) : null,
  ].filter(Boolean).join(' · ');
  return (
    <section className="mt-3 rounded-xl border border-line p-3" aria-labelledby="coach-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="coach-heading" className="text-sm font-semibold">{t('coach.title')}</h3>
        {!report && !coach.busy && <button type="button" className="cg-button cg-button--small" onClick={coach.start} disabled={blocked}>{t('coach.request')}</button>}
        {(report || coach.busy) && <button type="button" className="cg-button cg-button--small cg-button--ghost" onClick={coach.cancel}>{t(coach.busy ? 'coach.cancel' : 'coach.hide')}</button>}
      </div>
      {coach.busy && <p className="mt-2 text-xs text-muted" role="status">{t('coach.thinking')}</p>}
      {coach.error && <p className="mt-2 text-sm text-amber-300" role="status">{t('coach.error')}</p>}
      {report && !best && <p className="mt-2 text-sm text-muted" role="status">{t('coach.unavailable')}</p>}
      {report && best && (
        <div className="mt-3 space-y-3 text-sm" aria-live="polite">
          <p className="font-medium">{t('coach.objective.' + best.objective)}</p>
          {stage >= 2 && <p>{t('coach.piece', { piece: pieceName(best.piece), square: best.move.from })}</p>}
          {stage >= 3 && <>
            <p className="text-base font-semibold text-accent">{moveText(best.move)}</p>
            <p className="text-xs text-muted">{t('coach.ranking', { depth: report.depth, score: scoreText(best.scoreCp) })}</p>
            {next && Math.abs(best.scoreCp) <= MATE / 2 && Math.abs(next.scoreCp) <= MATE / 2 &&
              <p className="text-xs text-muted">{t(best.scoreCp === next.scoreCp ? 'coach.tied' : 'coach.margin', { margin: ((best.scoreCp - next.scoreCp) / 100).toFixed(2) })}</p>}
            {!next && <p className="text-xs text-muted">{t('coach.forced')}</p>}
            {facts(best) && <p>{facts(best)}</p>}
            <p className="text-xs text-muted">{t('coach.deltas', { material: delta(best.materialDeltaCp), positional: delta(best.positionalDeltaCp) })}</p>
            {best.reply && <p>{t('coach.reply', { move: moveText(best.reply) })}</p>}
            {!best.reply && <p className="text-xs text-muted">{t('coach.noReply')}</p>}
            {report.limited && <p className="text-xs text-amber-300">{t('coach.limited')}</p>}
          </>}
          {stage >= 4 && <>
            <h4 className="font-semibold">{t('coach.alternatives')}</h4>
            <ul className="space-y-2">
              {report.candidates.map((candidate, i) => (
                <li key={candidate.move.from + candidate.move.to + (candidate.move.promotion ?? '')} className="rounded-lg border border-line p-2">
                  <p className="font-medium">{i + 1}. {moveText(candidate.move)} <span className="ml-1 text-muted tabular-nums">{scoreText(candidate.scoreCp)}</span></p>
                  <p className="text-xs text-muted">{t('coach.objective.' + candidate.objective)}</p>
                  {facts(candidate) && <p className="text-xs">{facts(candidate)}</p>}
                  {candidate.reply && <p className="text-xs">{t('coach.reply', { move: moveText(candidate.reply) })}</p>}
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted">{t('coach.note')}</p>
          </>}
          {stage < 4 && <button type="button" className="cg-button cg-button--small w-full" onClick={coach.reveal}>{t(['coach.revealPiece', 'coach.revealMove', 'coach.revealAlternatives'][stage - 1])}</button>}
        </div>
      )}
    </section>
  );
}
