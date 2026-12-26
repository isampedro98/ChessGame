import { Team, type Game, type GameResult } from '@/domain/chess';
import { gameToPGN } from '@/domain/chess/pgn';

export const STATS_SCHEMA_VERSION = 1;
export type Termination = 'ENGINE' | 'MOVE_LIMIT' | 'ABANDONED';
export type GameSummary = {
  id: string;
  moves: number;
  capturedWhite: number;
  capturedBlack: number;
  winner: 'WHITE' | 'BLACK' | null;
  startedAt: string;
  endedAt: string | null;
  pgn?: string;
  finalFen?: string;
  terminationReason?: Termination;
};
export type Stats = {
  schemaVersion: number;
  totalGames: number;
  winsWhite: number;
  winsBlack: number;
  games: GameSummary[];
};
export type SessionIdentity = { id: string; startedAt: string };

export const buildEmptyStats = (): Stats => ({
  schemaVersion: STATS_SCHEMA_VERSION, totalGames: 0, winsWhite: 0, winsBlack: 0, games: [],
});
const count = (value: unknown, fallback = 0): number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : fallback;
const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
function validSummary(value: unknown): value is GameSummary {
  const v = record(value);
  return Boolean(v && typeof v.id === 'string' && typeof v.startedAt === 'string' &&
    (v.endedAt === null || typeof v.endedAt === 'string') &&
    [null, 'WHITE', 'BLACK'].includes(v.winner as string | null) &&
    [v.moves, v.capturedWhite, v.capturedBlack].every(n => count(n, -1) >= 0) &&
    (v.pgn === undefined || typeof v.pgn === 'string') &&
    (v.finalFen === undefined || typeof v.finalFen === 'string') &&
    (v.terminationReason === undefined || ['ENGINE', 'MOVE_LIMIT', 'ABANDONED'].includes(String(v.terminationReason))));
}
export function coerceStats(value: unknown): Stats {
  const parsed = record(value);
  if (!parsed) throw new Error('Invalid statistics');
  if (parsed.schemaVersion !== undefined && parsed.schemaVersion !== STATS_SCHEMA_VERSION) throw new Error('Unsupported statistics schema version');
  if (Array.isArray(parsed.games)) {
    if (!parsed.games.every(validSummary)) throw new Error('Invalid game summary in statistics');
    const games = [...new Map(parsed.games.map(game => [game.id, game])).values()];
    return { schemaVersion: STATS_SCHEMA_VERSION, totalGames: count(parsed.totalGames, games.length),
      winsWhite: count(parsed.winsWhite), winsBlack: count(parsed.winsBlack), games };
  }
  if (typeof parsed.gamesPlayed === 'number' && count(parsed.gamesPlayed, -1) >= 0) {
    return { ...buildEmptyStats(), totalGames: parsed.gamesPlayed };
  }
  throw new Error('Invalid statistics');
}

export function appendSummary(stats: Stats, summary: GameSummary): Stats {
  if (stats.games.some(game => game.id === summary.id)) return stats;
  return {
    ...stats, totalGames: stats.totalGames + 1,
    winsWhite: stats.winsWhite + Number(summary.winner === 'WHITE'),
    winsBlack: stats.winsBlack + Number(summary.winner === 'BLACK'),
    games: [...stats.games, summary],
  };
}

export function getTermination(game: Game, maxMoves: number | null): { reason: Termination; result: GameResult } | null {
  const result = game.getResult();
  if (result) return { reason: 'ENGINE', result };
  if (maxMoves !== null && game.moveHistory().length >= maxMoves) return { reason: 'MOVE_LIMIT', result: 'DRAW' };
  return null;
}

export function summarizeGame(game: Game, identity: SessionIdentity, termination: { reason: Termination; result: GameResult }, endedAt: string): GameSummary {
  const history = game.moveHistory();
  let capturedWhite = 0, capturedBlack = 0;
  for (const rec of history) {
    if (rec.resolution.capturedPiece?.team === Team.White) capturedWhite++;
    if (rec.resolution.capturedPiece?.team === Team.Black) capturedBlack++;
  }
  return {
    ...identity, moves: history.length, capturedWhite, capturedBlack,
    winner: termination.result === Team.White ? 'WHITE' : termination.result === Team.Black ? 'BLACK' : null,
    endedAt, terminationReason: termination.reason,
    pgn: gameToPGN(game, termination.result), finalFen: game.toFEN(),
  };
}
