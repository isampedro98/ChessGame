import { Team } from '@/domain/chess';
import { summarizeAnalysis, type AnalysisReport } from '@/domain/chess-ai/gameAnalysis';
import type { StoragePort } from './chessStorage';

const KEY = 'chess.analysis.v1';
type Metrics = { accuracy: number | null; acpl: number | null; scored: number; total: number };
export type AnalysisRecord = { id: string; date: string; result: Team | 'DRAW'; white: Metrics; black: Metrics };
function validMetrics(value: unknown): value is Metrics {
  if (!value || typeof value !== 'object') return false;
  const m = value as Metrics;
  return Number.isSafeInteger(m.scored) && Number.isSafeInteger(m.total) && m.scored >= 0 && m.total >= m.scored &&
    (m.scored === 0 ? m.accuracy === null && m.acpl === null : typeof m.accuracy === 'number' && m.accuracy >= 0 && m.accuracy <= 100 && typeof m.acpl === 'number' && Number.isFinite(m.acpl) && m.acpl >= 0);
}
function parse(raw: string | null): AnalysisRecord[] {
  if (raw === null) return [];
  const data = JSON.parse(raw);
  if (data?.version !== 1 || !Array.isArray(data.records) || data.records.length > 100 ||
    !data.records.every((r: AnalysisRecord) => r && typeof r.id === 'string' && typeof r.date === 'string' &&
      Number.isFinite(Date.parse(r.date)) && [Team.White, Team.Black, 'DRAW'].includes(r.result) && validMetrics(r.white) && validMetrics(r.black)))
    throw new Error('Invalid analysis archive');
  return data.records;
}
export function readAnalysisArchive(storage: StoragePort | null): AnalysisRecord[] {
  try { return parse(storage?.getItem(KEY) ?? null); } catch { return []; }
}
export function saveAnalysisRecord(storage: StoragePort | null, id: string, result: AnalysisRecord['result'], report: AnalysisReport): boolean {
  if (!storage) return false;
  try {
    const previous = parse(storage.getItem(KEY));
    const metrics = (team: Team) => {
      const { accuracy, acpl, scored, total } = summarizeAnalysis(report, team);
      return { accuracy, acpl, scored, total };
    };
    const record = { id, date: new Date().toISOString(), result, white: metrics(Team.White), black: metrics(Team.Black) };
    storage.setItem(KEY, JSON.stringify({ version: 1, records: [record, ...previous.filter(r => r.id !== id)].slice(0, 100) }));
    return true;
  } catch { return false; }
}
