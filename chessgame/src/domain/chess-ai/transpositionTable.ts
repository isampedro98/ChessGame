/** Search-scoped, bounded table. Scores are safe only for an exact draw context. */
export const MATE = 100_000;
export type Bound = 'EXACT' | 'LOWER' | 'UPPER';
type Entry = {
  identity: string;
  context: string;
  depth: number;
  score: number;
  bound: Bound;
  bestMove: string;
};

function encodeMate(score: number, ply: number): number {
  return score > MATE / 2 ? score + ply : score < -MATE / 2 ? score - ply : score;
}
function decodeMate(score: number, ply: number): number {
  return score > MATE / 2 ? score - ply : score < -MATE / 2 ? score + ply : score;
}

export class TranspositionTable {
  private readonly entries = new Map<bigint, Entry>();
  constructor(private readonly capacity: number) {}
  get size(): number { return this.entries.size; }

  probe(hash: bigint, identity: string, context: () => string, depth: number,
    alpha: number, beta: number, ply: number): { bestMove?: string; score?: number } {
    const entry = this.entries.get(hash);
    if (!entry || entry.identity !== identity) return {};
    const hint = { bestMove: entry.bestMove };
    // Require equal depth for fixed-horizon parity; other depths and contexts
    // are useful for ordering only. No quiescence scores are stored here.
    if (entry.depth !== depth || entry.context !== context()) return hint;
    const score = decodeMate(entry.score, ply);
    if (entry.bound === 'EXACT' || (entry.bound === 'LOWER' && score >= beta) ||
      (entry.bound === 'UPPER' && score <= alpha)) return { ...hint, score };
    return hint;
  }

  store(hash: bigint, entry: Entry, ply: number): void {
    if (this.capacity <= 0) return;
    const previous = this.entries.get(hash);
    if (previous?.identity === entry.identity && previous.context === entry.context &&
      (previous.depth > entry.depth || (previous.depth === entry.depth &&
        previous.bound === 'EXACT' && entry.bound !== 'EXACT'))) return;
    // Bounded FIFO with refreshed replacement age.
    this.entries.delete(hash);
    if (this.entries.size >= this.capacity) this.entries.delete(this.entries.keys().next().value!);
    this.entries.set(hash, { ...entry, score: encodeMate(entry.score, ply) });
  }
}
