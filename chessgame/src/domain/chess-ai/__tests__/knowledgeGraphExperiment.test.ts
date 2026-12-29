import { expect, test } from 'vitest';
import { createStandardGame } from '@/domain/chess';
import { createGameFromFEN } from '@/domain/chess/fromFEN';
import { LEVELS } from '../levels';
import { resolveIntent, snapshotPosition, type SearchPosition } from '../moveIntent';
import { restorePosition } from '../moveIntent';
import { searchBestMove } from '../search';

import { graphOrdering } from './kgOrdering';
const cases=[
 ['initial','rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'],
 ['kiwipete','r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'],
 ['open-knights','r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3'],
 ['castled-midgame','r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 1'],
 ['rook-endgame','8/5pk1/6p1/8/8/4P1P1/5PK1/3R3r w - - 0 1'],
 ['minor-endgame','8/5pk1/6p1/8/2N1P3/6P1/5PK1/4b3 w - - 0 1'],
 ['locked-pawns','8/8/5k2/4p3/3pP3/3P4/5K2/8 w - - 0 1'],
 ['opposite-rooks','8/6k1/6p1/3r4/4P3/5K2/5P2/3R4 b - - 0 1'],
] as const;
const pgn='d2d4 b8c6 e2e3 g8f6 g1f3 f6d5 b1c3 d5c3 b2c3 d7d5 c3c4 c6d4 e3d4 c8e6 c4d5 e6d5 f3e5 a7a5 f1c4 f7f5 c4b3 d5g2 h1g1 g2e4 f2f3 e4d5 c2c4 d5e6 d4d5 e6d5 c4d5 b7b5 e5c6 d8d6 c6d4 d6d5 b3d5 e8c8 d5e6 c8b8 d1d3 d8d4 d3d4 c7c5 d4c5 g7g5 c5b5 b8a8 e6d5 a8a7 b5b7'.split(' ');
test('opt-in paired graph-ordering mini experiment',()=>{
 if(process.env.CHESS_KG_EXPERIMENT!=='1')return;
 const positions:{id:string;snapshot:SearchPosition}[]=cases.map(([id,fen])=>({id,snapshot:snapshotPosition(createGameFromFEN(fen))}));
 const game=createStandardGame();
 for(let i=0;i<pgn.length;i++){const c=pgn[i];game.executeMove(resolveIntent(game,{from:c.slice(0,2),to:c.slice(2)})!);
  if([10,20,30,40].includes(i+1)) positions.push({id:'user-game-ply-'+(i+1),snapshot:snapshotPosition(game)});
 }
 const median=(a:number[])=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)];
 for(const quiescence of [false,true]){
  const options={...LEVELS.expert, maxDepth:3, nodeBudget:100000, timeBudgetMs:10000, maxQuiescenceDepth:12,quiescence};
  const measure=(snapshot:SearchPosition, graph:boolean)=>{
    const g=restorePosition(snapshot), before=snapshotPosition(g), hash=g.getZobristHash(), context=g.getSearchRepetitionContext();
    const start=performance.now();
    const r=searchBestMove(g, options,{now:()=>0,experimentalOrdering:graph?graphOrdering:undefined});
    const ms=performance.now()-start;
    expect(snapshotPosition(g)).toEqual(before);expect(g.getZobristHash()).toBe(hash);expect(g.getSearchRepetitionContext()).toBe(context);
    if(r.move) expect(resolveIntent(g,r.move)).not.toBeNull();
    return {r,ms};
  };
  for(const {id,snapshot} of positions){
   measure(snapshot,false);measure(snapshot,true); // warm both
   const runs:[ReturnType<typeof measure>[],ReturnType<typeof measure>[]]=[[],[]];
   for(let i=0;i<3;i++){for(const j of (i%2?[1,0]:[0,1]) as (0|1)[])runs[j].push(measure(snapshot,j===1));}
   const [a,b]=runs.map(rs=>({nodes:rs[0].r.nodes,score:rs[0].r.scoreCp,depth:rs[0].r.depthCompleted,move:rs[0].r.move,limited:rs[0].r.limited,fallback:rs[0].r.diagnostics.fallback,ms:median(rs.map(x=>x.ms)),times:rs.map(x=>x.ms)}));
   for(const rs of runs)for(const x of rs)expect(x.r).toEqual(rs[0].r);
   if(a.depth===3 && b.depth===3 && !a.limited && !b.limited) expect(a.score).toBe(b.score);
   console.log('KG',JSON.stringify({id,quiescence,a,b}));
  }
 }
},240000);
