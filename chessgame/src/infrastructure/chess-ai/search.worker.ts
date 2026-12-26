import { LEVELS } from '@/domain/chess-ai/levels';
import { restorePosition } from '@/domain/chess-ai/moveIntent';
import { searchBestMove } from '@/domain/chess-ai/search';
import type { SearchRequest, SearchResponse } from './protocol';

const worker = self as unknown as {
  onmessage: ((event: MessageEvent<SearchRequest>) => void) | null;
  postMessage: (data: SearchResponse) => void;
};
worker.onmessage = ({ data }) => {
  try {
    const game = restorePosition(data.position);
    const result = searchBestMove(game, LEVELS[data.level]);
    worker.postMessage({ id: data.id, result });
  } catch (error) {
    worker.postMessage({ id: data.id, error: error instanceof Error ? error.message : 'Search failed' });
  }
};
