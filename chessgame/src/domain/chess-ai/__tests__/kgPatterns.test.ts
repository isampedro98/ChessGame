import { expect,test } from 'vitest';
import { readFileSync,writeFileSync } from 'node:fs';
import { createGameFromFEN } from '@/domain/chess/fromFEN';
import { type Game, EnPassantMove } from '@/domain/chess';
import { intentKey,resolveIntent,restorePosition,snapshotPosition,toIntent,type SearchPosition,type MoveIntent } from '../moveIntent';
import { TacticalGraph } from './kgIncremental';
import { algebraic,inspectMove,patternKey,type PatternKind } from './kgPatterns';
import { oracleMove } from './kgPatternOracle';
import { verifyFork } from './kgPatternVerification';

const legal=(g:Game)=>g.getBoard().getPiecesByTeam(g.getTurn()).flatMap(p=>g.generateMovesFor(p.id));
const cases:{id:string;fen:string;move:string;expected:PatternKind;absent?:boolean}[]=[
 {id:'knight-fork',fen:'1k1r4/7p/8/8/3N4/8/7P/K7 w - - 0 1',move:'d4c6',expected:'fork'},
 {id:'draw-fork',fen:'1k1r4/8/8/8/3N4/8/8/K7 w - - 0 1',move:'d4c6',expected:'fork'},
 {id:'refutable-fork',fen:'1k1r4/1p5p/8/8/3N4/8/7P/K7 w - - 0 1',move:'d4c6',expected:'fork'},
 {id:'absolute-pin',fen:'4k3/4n3/8/8/8/8/8/R6K w - - 0 1',move:'a1e1',expected:'absolute-pin'},
 {id:'relative-pin',fen:'k3q3/4n3/8/8/8/8/8/R6K w - - 0 1',move:'a1e1',expected:'relative-pin'},
 {id:'skewer',fen:'4r3/4k3/8/8/8/8/8/R6K w - - 0 1',move:'a1e1',expected:'skewer'},
 {id:'discovered',fen:'k3q3/8/8/8/8/8/4B3/4R2K w - - 0 1',move:'e2b5',expected:'discovered-attack'},
 {id:'double-blocker-not-absolute-pin',fen:'4k3/4n3/8/4p3/8/8/8/R6K w - - 0 1',move:'a1e1',expected:'absolute-pin',absent:true},
 {id:'pawn-targets-not-fork',fen:'7k/8/2p1p3/8/8/8/4N3/K7 w - - 0 1',move:'e2d4',expected:'fork',absent:true},
 {id:'preexisting-fork-not-created',fen:'1q1r3k/8/2N5/8/8/8/7P/K7 w - - 0 1',move:'h2h3',expected:'fork',absent:true},
];
// Named positive/negative fixtures are independent of the synthetic corpus.
test('pattern fixtures and legal counterplay',()=>{
 for(const c of cases){
  const g=createGameFromFEN(c.fen),before=snapshotPosition(g),graph=new TacticalGraph(g);
  const m=resolveIntent(g,{from:c.move.slice(0,2),to:c.move.slice(2)})!;expect(m,c.id).toBeTruthy();
  const report=inspectMove(g,graph,m);
  expect(report.patterns.some(p=>p.kind===c.expected),c.id).toBe(!c.absent);
  expect(report.patterns.map(patternKey).sort(),c.id).toEqual(oracleMove(g,m));
  if(['knight-fork','refutable-fork','draw-fork'].includes(c.id)){
   const check=verifyFork(g,m,report.patterns.find(p=>p.kind==='fork')!);
   expect(check.guaranteed,c.id).toBe(c.id==='knight-fork');
   console.log('KG_FORK_WITNESS',c.id,JSON.stringify(check));
  }
  expect(snapshotPosition(g)).toEqual(before);expect(graph.pending).toBe(0);
 }
});
type Fixture={id:string;category:string;position:SearchPosition};
type ArchivedRow={id:string;depth:number;results:{original:{move:MoveIntent|null;depthCompleted:number;limited:boolean;scoreCp:number|null}}};
test('frozen 44-position corpus: graph motifs vs pairwise board oracle',()=>{
 if(process.env.CHESS_KG_PATTERNS!=='1')return;
 const raw=JSON.parse(readFileSync(process.env.CHESS_KG_INCREMENTAL_REPORT??'../docs/calibration/knowledge-graph-incremental.json','utf8')) as {fixtures:Fixture[];rows:ArchivedRow[]};
 const rows=[];
 for(const f of raw.fixtures){
  const g=restorePosition(f.position),graph=new TacticalGraph(g),hash=g.getZobristHash(),context=g.getSearchRepetitionContext(),fingerprint=graph.fingerprint();
  const moves=legal(g),results=[];
  const ref=raw.rows.find(r=>r.id===f.id&&r.depth===3)?.results.original;
  let graphMs=0,oracleMs=0;
  for(const m of moves){
   const capture=!!g.getBoard().getPiece(m.to)||m instanceof EnPassantMove;
   let tic=performance.now();const r=inspectMove(g,graph,m);graphMs+=performance.now()-tic;
   tic=performance.now();const oracle=oracleMove(g,m);oracleMs+=performance.now()-tic;
   expect(r.patterns.map(patternKey).sort(),f.id+':'+intentKey(toIntent(m))).toEqual(oracle);
   expect(graph.fingerprint()).toEqual(fingerprint);expect(snapshotPosition(g)).toEqual(f.position);
   expect(g.getZobristHash()).toBe(hash);expect(g.getSearchRepetitionContext()).toBe(context);
   const motifs=r.patterns.map(p=>({
    kind:p.kind,actor:algebraic(p.actor.index),targets:p.targets.map(n=>algebraic(n.index)),
    blocker:p.blocker?algebraic(p.blocker.index):null,
    witness:p.kind==='fork'?verifyFork(g,m,p):undefined,
   }));
   expect(snapshotPosition(g)).toEqual(f.position);
   expect(g.getZobristHash()).toBe(hash);expect(g.getSearchRepetitionContext()).toBe(context);
   results.push({move:toIntent(m),capture,check:r.check,mate:r.mate,patterns:motifs});
  }
  rows.push({id:f.id,category:f.category,fen:g.toFEN(),results,ref,graphMs,oracleMs});
 }
 const user=raw.fixtures.find(f=>f.id==='user-ply-41')!;
 const g=restorePosition(user.position);g.undoLastMove();
 const before=snapshotPosition(g),graph=new TacticalGraph(g),m=resolveIntent(g,{from:'d4',to:'c6'})!;
 const r=inspectMove(g,graph,m),fork=r.patterns.find(p=>p.kind==='fork');expect(fork).toBeTruthy();expect(r.check).toBe(true);
 const witness=verifyFork(g,m,fork!);expect(snapshotPosition(g)).toEqual(before);
 const example={fen:before.expectedFEN,move:toIntent(m),patterns:r.patterns.map(p=>({kind:p.kind,actor:algebraic(p.actor.index),targets:p.targets.map(n=>algebraic(n.index))})),witness};
 const mateExamples=[];
 for(const id of ['user-ply-22','user-ply-24']){
  const f=raw.fixtures.find(f=>f.id===id)!;const g=restorePosition(f.position),graph=new TacticalGraph(g);
  const m=resolveIntent(g,{from:'b3',to:'f7'})!;const r=inspectMove(g,graph,m);expect(r.mate,id).toBe(true);
  mateExamples.push({id,fen:g.toFEN(),move:toIntent(m),mate:r.mate});
 }
 writeFileSync(process.env.CHESS_KG_PATTERN_REPORT??'/tmp/kg-patterns.json',JSON.stringify({node:process.version,rows,example,mateExamples},null,2)+'\n');
 console.log('KG_PATTERN_DONE',rows.length,rows.reduce((n,r)=>n+r.results.length,0),JSON.stringify(example),JSON.stringify(mateExamples));
},120000);
