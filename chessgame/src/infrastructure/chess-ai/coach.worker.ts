import { coachPosition, type CoachReport } from '@/domain/chess-ai/coach';
import type { SearchPosition } from '@/domain/chess-ai/moveIntent';

export type CoachMessage = { report: CoachReport } | { error: string };
const worker = self as unknown as {
  onmessage: ((event: MessageEvent<SearchPosition>) => void) | null;
  postMessage: (message: CoachMessage) => void;
};
worker.onmessage = ({ data }) => {
  try { worker.postMessage({ report: coachPosition(data) }); }
  catch (error) { worker.postMessage({ error: error instanceof Error ? error.message : 'Coach failed' }); }
};
