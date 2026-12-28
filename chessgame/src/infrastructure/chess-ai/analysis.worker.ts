import { analyzeGame, type AnalysisReport } from '@/domain/chess-ai/gameAnalysis';
import type { SearchPosition } from '@/domain/chess-ai/moveIntent';

export type AnalysisMessage = { progress: number; total: number } | { report: AnalysisReport } | { error: string };
const worker = self as unknown as {
  onmessage: ((event: MessageEvent<SearchPosition>) => void) | null;
  postMessage: (message: AnalysisMessage) => void;
};
worker.onmessage = ({ data }) => {
  try {
    const report = analyzeGame(data, (progress, total) => worker.postMessage({ progress, total }));
    worker.postMessage({ report });
  } catch (error) {
    worker.postMessage({ error: error instanceof Error ? error.message : 'Analysis failed' });
  }
};
