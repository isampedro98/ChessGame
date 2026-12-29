import { expect,test } from 'vitest';
import { readFileSync,writeFileSync } from 'node:fs';
import { createStandardGame, type Game } from '@/domain/chess';
import { createGameFromFEN } from '@/domain/chess/fromFEN';
import { seededRandom } from '../calibration';
import { LEVELS } from '../levels';
import { intentKey, resolveIntent, snapshotPosition, restorePosition, toIntent, type SearchPosition } from '../moveIntent';
import { searchBestMove } from '../search';
import { graphOrdering } from './kgOrdering';
import { TacticalGraph } from './kgIncremental';

const legal=(g:Game)=>g.getBoard().getPiecesByTeam(g.getTurn()).flatMap(p=>g.generateMovesFor(p.id)).sort((a,b)=>intentKey(toIntent(a)).localeCompare(intentKey(toIntent(b))));
const SEED=20261230;
type Fixture={id:string;category:string;position:SearchPosition;legal:number;captures:number;checks:number};
function fixture(id:string,category:string,g:Game):Fixture{
 const moves=legal(g);let checks=0;
 const captures=moves.filter(m=>g.getBoard().getPiece(m.to)).length;
 for(const m of moves){g.executeMove(m);if(g.isKingInCheck(g.getTurn()))checks++;g.undoLastMove();}
 return {id,category,position:snapshotPosition(g),legal:moves.length,captures,checks};
}
// Canonical special-move fixtures are only used for correctness, not timing.
const special=[
 ['castling','r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'],
 ['en-passant','4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1'],
 ['pinned-en-passant','k3r3/8/8/3pP3/8/8/8/4K3 w - d6 0 1'],
 ['promotion-capture','1r2k3/P7/8/8/8/8/8/4K3 w - - 0 1'],
 ['double-check','k3r3/8/8/8/1b6/8/8/4K2R w - - 0 1'],
 ['discovered-ray','k3q3/8/8/8/8/8/4B3/4R2K w - - 0 1'],
 ['absolute-pin','k3r3/8/8/8/8/8/4N3/4K3 w - - 0 1'],
 ['complex-castling','r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'],
] as const;
const userMoves='d2d4 b8c6 e2e3 g8f6 g1f3 f6d5 b1c3 d5c3 b2c3 d7d5 c3c4 c6d4 e3d4 c8e6 c4d5 e6d5 f3e5 a7a5 f1c4 f7f5 c4b3 d5g2 h1g1 g2e4 f2f3 e4d5 c2c4 d5e6 d4d5 e6d5 c4d5 b7b5 e5c6 d8d6 c6d4 d6d5 b3d5 e8c8 d5e6 c8b8 d1d3 d8d4 d3d4 c7c5 d4c5 g7g5 c5b5 b8a8 e6d5 a8a7 b5b7'.split(' ');
function stress():Fixture[]{
 const out:Fixture[]=[];const seen=new Set<string>();
 const key=(g:Game)=>g.toFEN().split(' ').slice(0,4).join(' ');
 const add=(f:Fixture)=>{const k=f.position.expectedFEN.split(' ').slice(0,4).join(' ');if(seen.has(k))return;seen.add(k);out.push(f);};
 const user=createStandardGame();
 for(let i=0;i<userMoves.length;i++){
  const c=userMoves[i];user.executeMove(resolveIntent(user,{from:c.slice(0,2),to:c.slice(2)})!);
  // Positions just before the player's tactical misses and the bot's material drops.
  if([11,21,22,24,29,35,41,45].includes(i+1))add(fixture('user-ply-'+(i+1),'user-tactical',user));
 }
 // New seeded trajectories, selected only by predeclared tactical pressure criteria.
 // At least 18 legal moves, 5 captures+checks and 16 pieces; no speed/result selection.
 let accepted=0;
 for(let attempt=0;accepted<24&&attempt<500;attempt++){
  const rng=seededRandom(SEED+attempt),g=createStandardGame(),plies=18+Math.floor(rng()*21);
  for(let i=0;i<plies&&g.getResult()===null;i++){
   const ms=legal(g),cap=ms.filter(m=>g.getBoard().getPiece(m.to));
   const pool=cap.length&&rng()<0.55?cap:ms;g.executeMove(pool[Math.floor(rng()*pool.length)]);
  }
  if(g.getResult()!==null||seen.has(key(g))||g.getBoard().allPieces().length<16)continue;
  const f=fixture('stress-seed-'+(SEED+attempt),'synthetic-tactical',g);
  if(f.legal<18||f.captures+f.checks<5)continue;
  add(f);accepted++;
 }
 expect(accepted).toBe(24);
 return out;
}
function assertGraph(g:Game,graph:TacticalGraph){
 expect(graph.fingerprint()).toEqual(new TacticalGraph(g).fingerprint());
 const direct=graphOrdering(g),incremental=graph.ordering(g);
 for(const m of legal(g))expect(incremental(m),g.toFEN()+':'+intentKey(toIntent(m))).toBe(direct(m));
}
test('incremental graph exact make/undo, special moves, and tactical walks',()=>{
 for(const [id,fen] of special){
  const g=createGameFromFEN(fen),graph=new TacticalGraph(g,true),before=snapshotPosition(g);
  assertGraph(g,graph);
  for(const m of legal(g)){
   g.executeMove(m);graph.enter(g,m);assertGraph(g,graph);
   g.undoLastMove();graph.leave();assertGraph(g,graph);
  }
  expect(graph.pending,id).toBe(0);expect(snapshotPosition(g),id).toEqual(before);
 }
 const rng=seededRandom(SEED),g=createStandardGame(),graph=new TacticalGraph(g,true),before=snapshotPosition(g);
 let count=0;
 for(;count<60&&g.getResult()===null;count++){
  const ms=legal(g),m=ms[Math.floor(rng()*ms.length)];g.executeMove(m);graph.enter(g,m);assertGraph(g,graph);
 }
 for(let i=0;i<count;i++){g.undoLastMove();graph.leave();assertGraph(g,graph);}
 expect(graph.pending).toBe(0);expect(snapshotPosition(g)).toEqual(before);
});
const variants=['original','rebuild','incremental','cached'] as const;
type Variant=typeof variants[number];
function run(f:Fixture,v:Variant,depth:number,budget:number,clock?:number){
 const g=restorePosition(f.position),hash=g.getZobristHash(),context=g.getSearchRepetitionContext();
 const t=performance.now();
 const graph=v==='original'?null:new TacticalGraph(g,v==='cached');
 const r=searchBestMove(g,{...LEVELS.expert,maxDepth:depth,nodeBudget:budget,timeBudgetMs:clock??100000,maxQuiescenceDepth:12},{
  now:clock===undefined?()=>0:undefined,
  experimentalOrdering:v==='original'?graphOrdering:v==='rebuild'?(game=>{graph!.rebuild(game);return graph!.ordering(game);}):graph!.ordering,
  experimentalTraversal:v==='incremental'||v==='cached'?{enter:graph!.enter,leave:graph!.leave}:undefined,
 });
 const ms=performance.now()-t;
 expect(snapshotPosition(g)).toEqual(f.position);expect(g.getZobristHash()).toBe(hash);expect(g.getSearchRepetitionContext()).toBe(context);
 if(r.move)expect(resolveIntent(g,r.move)).not.toBeNull();
 if(graph&&v!=='rebuild'){expect(graph.pending).toBe(0);expect(graph.fingerprint()).toEqual(new TacticalGraph(g).fingerprint());}
 return {r,ms,stats:graph?.stats??null};
}
test('incremental and cached graph: fixed-node tactical stress benchmark',()=>{
 if(process.env.CHESS_KG_INCREMENTAL!=='1')return;
 const fs=stress();
 // Add twelve predeclared holdout controls (every eighth case, first 12).
 const hold=(JSON.parse(readFileSync(process.env.CHESS_KG_REPORT??'/tmp/kg-holdout.json','utf8')).fixtures as {id:string;position:SearchPosition}[]).filter((_,i)=>i%8===0).slice(0,12);
 for(const f of hold)fs.push(fixture(f.id,'holdout-control',restorePosition(f.position)));
 const output=process.env.CHESS_KG_INCREMENTAL_REPORT??'/tmp/kg-incremental.json';
 const rows:unknown[]=[];
 const save=()=>writeFileSync(output,JSON.stringify({seed:SEED,node:process.version,fixtures:fs,rows},null,2)+'\n');
 save();
 for(const v of variants)run(fs[0],v,3,6000);
 for(const [i,f] of fs.entries()){
  const g=restorePosition(f.position),graph=new TacticalGraph(g,true);assertGraph(g,graph);
  for(const m of legal(g)){g.executeMove(m);graph.enter(g,m);assertGraph(g,graph);g.undoLastMove();graph.leave();assertGraph(g,graph);}
  const configs=[{depth:3,budget:6000}];
  if(i%4===0)configs.push({depth:4,budget:14000});
  for(const {depth,budget} of configs){
   const runs={} as Record<Variant,ReturnType<typeof run>[]>;
   // Two paired runs, reversed ordering for second; compare averaged wall time.
   for(const v of variants)runs[v]=[];
   const order=[...variants.slice(i%4),...variants.slice(0,i%4)];
   for(let repeat=0;repeat<2;repeat++)for(const v of repeat===0?order:[...order].reverse())runs[v].push(run(f,v,depth,budget));
   const results=Object.fromEntries(variants.map(v=>{
    const samples=runs[v];expect(samples[1].r,f.id+v).toEqual(samples[0].r);
    return [v,{...samples[0].r,ms:(samples[0].ms+samples[1].ms)/2,times:samples.map(s=>s.ms),stats:samples[0].stats}];
   }));
   for(const v of variants)expect(runs[v][0].r,f.id+':'+v).toEqual(runs.original[0].r);
   rows.push({id:f.id,category:f.category,depth,budget,results});
  }
  save();console.log('KG_INCREMENTAL_PROGRESS',i+1,fs.length);
 }
},600000);
