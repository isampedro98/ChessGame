import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import type { MoveIntent } from '../src/domain/chess-ai/moveIntent';

export type ReferenceScore = { kind: 'cp' | 'mate'; value: number };
export type ReferenceResult = { move: string; depth: number; nodes: number; score: ReferenceScore };
export type RootSearch = { move: string; exact: ReferenceResult | null };

const UCI_MOVE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
const promotions: Record<string, string> = { QUEEN: 'q', ROOK: 'r', BISHOP: 'b', KNIGHT: 'n' };
export function toUci(move: MoveIntent): string {
  const promotion = move.promotion ? promotions[move.promotion] : '';
  const uci = move.from + move.to + (promotion ?? '');
  if ((move.promotion && !promotion) || !UCI_MOVE.test(uci)) throw new Error('Invalid UCI move intent');
  return uci;
}

/** UCI scores are from the root side to move. Ignore aspiration-window bounds. */
export function parseExactInfo(line: string): ReferenceResult | null {
  if (!line.startsWith('info ') || /\b(?:lowerbound|upperbound)\b/.test(line)) return null;
  const score = line.match(/\bscore (cp|mate) (-?\d+)\b/);
  const depth = line.match(/\bdepth (\d+)\b/);
  const nodes = line.match(/\bnodes (\d+)\b/);
  const pv = line.match(/\bpv ([a-h][1-8][a-h][1-8][qrbn]?)(?:\s|$)/);
  if (!score || !depth || !nodes || !pv) return null;
  return { move: pv[1], depth: Number(depth[1]), nodes: Number(nodes[1]),
    score: { kind: score[1] as ReferenceScore['kind'], value: Number(score[2]) } };
}

/** A finite-node reference is an estimate, not a proof of best play. Mate is not centipawns. */
export function compareReference(best: ReferenceScore | null, chosen: ReferenceScore | null) {
  if (!best || !chosen) return { signedCpDelta: null, lossCp: null, winningMateNotReported: false, newLosingMate: false };
  const signedCpDelta = best.kind === 'cp' && chosen.kind === 'cp' ? best.value - chosen.value : null;
  const winningMateNotReported = best.kind === 'mate' && best.value > 0 && !(chosen.kind === 'mate' && chosen.value > 0);
  const newLosingMate = chosen.kind === 'mate' && chosen.value < 0 && !(best.kind === 'mate' && best.value < 0);
  return { signedCpDelta, lossCp: signedCpDelta === null ? null : Math.max(0, signedCpDelta),
    winningMateNotReported, newLosingMate };
}

/** Offline-only UCI transport; a fresh hash and one thread per reference search. */
export class StockfishReference {
  private readonly child;
  private readonly reader;
  private readonly lines: AsyncIterator<string>;
  private failure: Error | null = null;
  private stderr = '';

  constructor(executable: string, private readonly timeoutMs = 30_000) {
    this.child = spawn(executable, [], { stdio: ['pipe', 'pipe', 'pipe'] });
    this.reader = createInterface({ input: this.child.stdout });
    this.lines = this.reader[Symbol.asyncIterator]();
    this.child.on('error', error => { this.failure = error; });
    this.child.stdin.on('error', error => { this.failure = error; });
    this.child.stderr.on('data', chunk => { this.stderr = (this.stderr + String(chunk)).slice(-2000); });
  }

  private send(command: string) {
    if (this.failure) throw this.failure;
    if (/[\r\n]/.test(command)) throw new Error('Invalid UCI command');
    this.child.stdin.write(command + '\n');
  }

  private async collectUntil(complete: (line: string) => boolean): Promise<string[]> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        (async () => {
          const result: string[] = [];
          for (;;) {
            const next = await this.lines.next();
            if (next.done) throw this.failure ?? new Error('Stockfish closed its output: ' + this.stderr);
            result.push(next.value);
            if (complete(next.value)) return result;
          }
        })(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            this.child.kill();
            reject(new Error('Stockfish UCI response timed out'));
          }, this.timeoutMs);
        }),
      ]);
    } finally { if (timer) clearTimeout(timer); }
  }

  async initialize(): Promise<string> {
    this.send('uci');
    const lines = await this.collectUntil(line => line === 'uciok');
    const name = lines.find(line => line.startsWith('id name '))?.slice(8);
    if (!name?.startsWith('Stockfish')) throw new Error('Expected Stockfish UCI engine');
    this.send('setoption name Threads value 1');
    this.send('setoption name Hash value 16');
    this.send('setoption name MultiPV value 1');
    this.send('setoption name UCI_LimitStrength value false');
    this.send('isready');
    await this.collectUntil(line => line === 'readyok');
    return name;
  }

  async legalMoves(fen: string): Promise<string[]> {
    this.send('position fen ' + fen);
    this.send('go perft 1');
    const lines = await this.collectUntil(line => line.startsWith('Nodes searched:'));
    const moves = lines.flatMap(line => {
      const match = line.match(/^([a-h][1-8][a-h][1-8][qrbn]?):\s+1\s*$/);
      return match ? [match[1]] : [];
    });
    const total = Number(lines.at(-1)?.split(':')[1]);
    if (moves.length !== total || new Set(moves).size !== total) throw new Error('Incomplete Stockfish perft response');
    return moves.sort();
  }

  async evaluate(fen: string, nodes: number, forcedMove?: string): Promise<RootSearch> {
    if (!Number.isSafeInteger(nodes) || nodes < 1 || (forcedMove && !UCI_MOVE.test(forcedMove))) throw new Error('Invalid reference search options');
    this.send('ucinewgame');
    this.send('setoption name Clear Hash');
    this.send('isready');
    await this.collectUntil(line => line === 'readyok');
    this.send('position fen ' + fen);
    this.send('go nodes ' + nodes + (forcedMove ? ' searchmoves ' + forcedMove : ''));
    const lines = await this.collectUntil(line => line.startsWith('bestmove '));
    const move = lines.at(-1)?.split(' ')[1];
    if (!move || !UCI_MOVE.test(move) || (forcedMove && move !== forcedMove)) throw new Error('Invalid Stockfish bestmove');
    const result = lines.map(parseExactInfo).filter((info): info is ReferenceResult => !!info && info.move === move).at(-1);
    // A node-limited search can change bestmove before reporting an exact PV.
    // Keep the move, but never attribute another PV's score to it.
    return { move, exact: result ?? null };
  }

  close() {
    this.reader.close();
    this.child.stdin.end();
    this.child.kill();
  }
}
