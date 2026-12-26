import type { BotLevel } from '@/domain/chess-ai/levels';
import type { SearchPosition } from '@/domain/chess-ai/moveIntent';
import type { SearchResult } from '@/domain/chess-ai/search';
export type SearchRequest = { id: number; position: SearchPosition; level: BotLevel };
export type SearchResponse = { id: number; result: SearchResult } | { id: number; error: string };
