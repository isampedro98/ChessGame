'use client';
import { useState } from 'react';
import { Team } from '@/domain/chess';
import { MAX_ANALYSIS_PLIES, summarizeAnalysis, type AnalysisReport, type EvalScore } from '@/domain/chess-ai/gameAnalysis';
import type { MoveIntent } from '@/domain/chess-ai/moveIntent';
import { useTranslation } from '@/app/i18n/TranslationProvider';
import type { useGameAnalysis } from '@/app/hooks/useGameAnalysis';
import { downloadJson } from '@/infrastructure/storage/downloadJson';

const moveLabel = (move: MoveIntent | null) => move ? move.from + '–' + move.to + (move.promotion ? '=' + move.promotion : '') : '—';
const number = (value: number | null, suffix = '') => value === null ? '—' : value.toFixed(1) + suffix;

export function AnalysisPanel({ analysis, blocked, plies }: { analysis: ReturnType<typeof useGameAnalysis>; blocked: boolean; plies: number }) {
  const { t, locale } = useTranslation();
  const [side, setSide] = useState('all');
  const [quality, setQuality] = useState('all');
  const [resultFilter, setResultFilter] = useState('all');
  const team = (value: Team) => t('team.' + value.toLowerCase());
  const score = (value: EvalScore | null) => value === null ? '—' : value.kind === 'mate'
    ? t('analysis.mateScore', { team: team(value.winner), plies: value.plies })
    : (value.whiteCp > 0 ? '+' : '') + (value.whiteCp / 100).toFixed(2);
  const report = analysis.report;
  const current = report?.positions.at(-1);
  const pct = current?.score?.kind === 'cp' ? 50 + 50 * Math.tanh(current.score.whiteCp / 400)
    : current?.score?.kind === 'mate' ? (current.score.winner === Team.White ? 100 : 0) : null;
  const rows = report?.positions.filter(row => row.assessment && (side === 'all' || row.turn === side) && (quality === 'all' || row.assessment.quality === quality)) ?? [];
  const records = analysis.records.filter(record => resultFilter === 'all' || resultFilter === record.result);
  return <div className="space-y-4">
    <div>
      <h3 className="font-semibold">{t('analysis.title')}</h3>
      <p className="mt-1 text-xs text-muted">{t('analysis.intro')}</p>
    </div>
    {analysis.progress !== undefined ? <div className="space-y-2" role="status">
      <p className="text-sm">{t('analysis.progress', { done: analysis.progress, total: analysis.total ?? 0 })}</p>
      <progress className="w-full" value={analysis.progress} max={analysis.total} />
      <button className="cg-button w-full" onClick={analysis.cancel}>{t('analysis.cancel')}</button>
    </div> : <button className="cg-button cg-button--primary w-full" disabled={blocked || plies === 0 || plies > MAX_ANALYSIS_PLIES} onClick={analysis.start}>{t('analysis.run')}</button>}
    {plies > MAX_ANALYSIS_PLIES && <p className="text-xs text-amber-300">{t('analysis.tooLong', { max: MAX_ANALYSIS_PLIES })}</p>}
    {analysis.error && <p role="alert" className="text-sm text-amber-300">{t('analysis.error')}</p>}
    {report && current && <>
      <div className="space-y-2">
        <div className="flex justify-between gap-2 text-sm"><span>{t('analysis.advantage')}</span><strong>{score(current.score)}</strong></div>
        {pct !== null && <div className="flex h-4 overflow-hidden rounded border border-muted bg-[#212722]" role="img" aria-label={t('analysis.advantage') + ': ' + score(current.score)}>
          <div className="bg-[#f2ebd8]" style={{ width: pct + '%' }} />
        </div>}
        <p className="text-xs text-muted">{t('analysis.scale')} · {current.terminal ? t('analysis.terminal') : t('analysis.depth', { depth: current.depth })}</p>
        <EvaluationChart report={report} label={t('analysis.chart')} />
        <p className="text-xs text-muted">{t('analysis.chartNote')}</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {[Team.White, Team.Black].map(color => {
          const summary = summarizeAnalysis(report, color);
          return <div key={color} className="min-w-0 rounded-lg border border-line p-2">
            <h4 className="font-semibold text-sm">{team(color)}</h4>
            <p className="mt-2 text-2xl font-bold tabular-nums">{number(summary.accuracy, '%')}</p>
            <p className="text-xs text-muted">{t('analysis.accuracy')}</p>
            <p className="mt-2 text-sm tabular-nums">{t('analysis.acpl')}: {number(summary.acpl)}</p>
            <p className="text-xs text-muted">{t('analysis.coverage', { scored: summary.scored, total: summary.total })}</p>
            <p className="text-xs text-muted">{t('analysis.exclusions', { forced: summary.forced, mate: summary.mate, missing: summary.unavailable, limited: summary.limited })}</p>
            <dl className="mt-2 space-y-1 text-xs">{Object.entries(summary.counts).map(([key, count]) => <div className="flex justify-between gap-1" key={key}><dt>{t('analysis.' + key)}</dt><dd>{count}</dd></div>)}</dl>
          </div>;
        })}
      </div>
      <p className="text-xs text-muted">{t('analysis.method')}</p>
      <div className="flex flex-wrap gap-2">
        <select className="cg-input min-w-0 flex-1" aria-label={t('analysis.sideFilter')} value={side} onChange={event => setSide(event.target.value)}>
          <option value="all">{t('analysis.both')}</option><option value={Team.White}>{team(Team.White)}</option><option value={Team.Black}>{team(Team.Black)}</option>
        </select>
        <select className="cg-input min-w-0 flex-1" aria-label={t('analysis.qualityFilter')} value={quality} onChange={event => setQuality(event.target.value)}>
          <option value="all">{t('analysis.all')}</option>{['best','excellent','good','inaccuracy','mistake','blunder','forced','mate','unavailable'].map(q => <option key={q} value={q}>{t('analysis.' + q)}</option>)}
        </select>
      </div>
      <div className="max-h-72 overflow-auto">
        <table className="w-full text-left text-xs">
          <thead><tr className="text-muted"><th scope="col">{t('analysis.move')}</th><th scope="col">{t('analysis.qualityFilter')}</th><th scope="col">Δ cp</th><th scope="col">D</th></tr></thead>
          <tbody>{rows.map(row => <tr key={row.ply} className="border-t border-line">
            <td className="py-2 pr-1"><span>{row.ply + 1}. {moveLabel(row.assessment!.move)}</span><div className="text-muted">{team(row.turn)} · {score(row.score)}</div><div className="text-muted">{t('analysis.best')}: {moveLabel(row.assessment!.best)}</div><div className="text-muted">{t('analysis.played')}: {score(row.assessment!.playedScore)}</div></td>
            <td>{t('analysis.' + row.assessment!.quality)}</td><td>{row.assessment!.lossCp ?? '—'}</td><td>{row.depth || '—'}{row.limited ? '*' : ''}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <button className="cg-button w-full" onClick={() => downloadJson('chess-analysis-v1.json', report)}>{t('analysis.export')}</button>
    </>}
    <div className="border-t border-line pt-3 space-y-2">
      <h3 className="font-semibold text-sm">{t('analysis.archive')}</h3>
      <p className="text-xs text-muted">{t('analysis.archiveNote')}</p>
      {analysis.storageWarning && <p role="status" className="text-xs text-amber-300">{t('stats.storageWarning')}</p>}
      {analysis.records.length > 0 && <>
        <select className="cg-input w-full" aria-label={t('analysis.resultFilter')} value={resultFilter} onChange={event => setResultFilter(event.target.value)}>
          <option value="all">{t('analysis.all')}</option><option value={Team.White}>{team(Team.White)}</option><option value={Team.Black}>{team(Team.Black)}</option><option value="DRAW">{t('info.winner.draw')}</option>
        </select>
        <div className="max-h-48 overflow-auto"><table className="w-full text-xs text-left">
          <thead><tr><th>{t('analysis.resultFilter')}</th><th>{team(Team.White)}</th><th>{team(Team.Black)}</th></tr></thead>
          <tbody>{records.map(record => <tr className="border-t border-line" key={record.id}>
            <td className="py-2">{record.result === 'DRAW' ? t('info.winner.draw') : team(record.result)}<div className="text-muted">{new Date(record.date).toLocaleDateString(locale)}</div></td>
            {[record.white, record.black].map((m, i) => <td key={i}>{number(m.accuracy, '%')}<div className="text-muted">{m.scored}/{m.total} · {number(m.acpl)} cp</div></td>)}
          </tr>)}</tbody>
        </table></div>
      </>}
    </div>
  </div>;
}

function EvaluationChart({ report, label }: { report: AnalysisReport; label: string }) {
  const { positions } = report;
  const cap = Math.max(200, ...positions.flatMap(row => row.score?.kind === 'cp' ? [Math.abs(row.score.whiteCp)] : []));
  const x = (ply: number) => 32 + 252 * ply / Math.max(1, positions.length - 1);
  const y = (cp: number) => 62 - 48 * cp / cap;
  const segments: string[][] = [];
  let segment: string[] = [];
  for (const row of positions) {
    if (row.score?.kind === 'cp') segment.push(x(row.ply) + ',' + y(row.score.whiteCp));
    else if (segment.length) { segments.push(segment); segment = []; }
  }
  if (segment.length) segments.push(segment);
  return <svg viewBox="0 0 296 130" role="img" aria-label={label} className="w-full rounded-lg border border-line">
    <title>{label}</title>
    <path d="M32 62H284 M32 14V110H284" fill="none" stroke="currentColor" opacity=".25"/>
    <g fill="currentColor" fontSize="9"><text x="3" y="17">+{(cap / 100).toFixed(1)}</text><text x="14" y="65">0</text><text x="3" y="113">−{(cap / 100).toFixed(1)}</text><text x="32" y="124">0</text><text x="284" y="124" textAnchor="end">{positions.length - 1}</text></g>
    {segments.map((points, i) => points.length > 1 ? <polyline key={i} points={points.join(' ')} fill="none" stroke="#69b9a0" strokeWidth="1.8" strokeLinejoin="round"/> : <circle key={i} cx={points[0].split(',')[0]} cy={points[0].split(',')[1]} r="2" fill="#69b9a0"/>)}
    {positions.filter(row => row.score?.kind === 'mate').map(row => <path key={row.ply} d={`M${x(row.ply)-3} ${row.score?.kind === 'mate' && row.score.winner === Team.White ? 10 : 110}h6l-3 5z`} fill="#eab308"/>)}
  </svg>;
}
