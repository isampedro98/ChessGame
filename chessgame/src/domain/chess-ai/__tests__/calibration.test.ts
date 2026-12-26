import { test, expect } from 'vitest';
import { createStandardGame } from '@/domain/chess';
import { LEVEL_IDS } from '@/domain/chess-ai/levels';
import { playCalibrationGame } from '@/domain/chess-ai/calibration';

// Opt-in offline matrix: CHESS_CALIBRATE=1 npx vitest run src/domain/chess-ai/__tests__/calibration.test.ts
test('adjacent-level calibration matrix (opt-in)', () => {
  if (process.env.CHESS_CALIBRATE !== '1') return;
  const positions = [
    createStandardGame().toFEN(),
    'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
  ];
  const rows = [];
  for (let i = 1; i < LEVEL_IDS.length; i++) {
    const stronger = LEVEL_IDS[i], weaker = LEVEL_IDS[i - 1];
    let wins = 0, draws = 0, losses = 0, unfinished = 0;
    for (const [index, fen] of positions.entries()) {
      for (const strongerWhite of [true, false]) {
        const match = playCalibrationGame(fen, strongerWhite ? stronger : weaker, strongerWhite ? weaker : stronger, 123 + index, 60, 1200);
        if (match.result === null) unfinished++;
        else if (match.result === 'DRAW') draws++;
        else if (match.result === (strongerWhite ? 'WHITE' : 'BLACK')) wins++;
        else losses++;
      }
    }
    const finished = wins + draws + losses;
    rows.push({ stronger, weaker, wins, draws, losses, unfinished, score: finished ? (wins + 0.5 * draws) / finished : null });
    expect(finished + unfinished).toBe(4);
  }
  console.table(rows);
}, 600_000);
