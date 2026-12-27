import type { EvaluationMode } from './evaluation';
export const LEVEL_IDS = ['novice', 'beginner', 'intermediate', 'advanced', 'expert'] as const;
export type BotLevel = typeof LEVEL_IDS[number];
export type SearchOptions = {
  maxDepth: number;
  timeBudgetMs: number;
  nodeBudget: number;
  evaluation: EvaluationMode;
  noiseCp: number;
  /** Optional switches for controlled comparisons with the original search. */
  quiescence?: boolean;
  maxQuiescenceDepth?: number;
  transpositionTable?: boolean;
  ttMaxEntries?: number;
  /** Disable only for comparison with the pre-calibration fallback. */
  staticFallback?: boolean;
};
export const DEFAULT_LEVEL: BotLevel = 'intermediate';
/** Relative difficulty presets, not measured Elo ratings. */
export const LEVELS: Record<BotLevel, SearchOptions> = {
  novice: { maxDepth: 1, timeBudgetMs: 100, nodeBudget: 200, evaluation: 'material', noiseCp: 80, quiescence: false },
  beginner: { maxDepth: 1, timeBudgetMs: 180, nodeBudget: 350, evaluation: 'positional', noiseCp: 25 },
  intermediate: { maxDepth: 2, timeBudgetMs: 350, nodeBudget: 1800, evaluation: 'positional', noiseCp: 0 },
  advanced: { maxDepth: 3, timeBudgetMs: 800, nodeBudget: 5000, evaluation: 'positional', noiseCp: 0 },
  expert: { maxDepth: 4, timeBudgetMs: 1800, nodeBudget: 16000, evaluation: 'positional', noiseCp: 0 },
};
export function isBotLevel(value: unknown): value is BotLevel {
  return typeof value === 'string' && (LEVEL_IDS as readonly string[]).includes(value);
}
