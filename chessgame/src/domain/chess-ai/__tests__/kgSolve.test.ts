import { expect,test } from 'vitest';
import { existsSync,readFileSync,writeFileSync } from 'node:fs';
import { createStandardGame, Team, type Game,type Move } from '@/domain/chess';
import { createGameFromFEN } from '@/domain/chess/fromFEN';
import { seededRandom } from '../calibration';
import { LEVELS } from '../levels';
import { intentKey,toIntent,resolveIntent,snapshotPosition } from '../moveIntent';
import { searchBestMove } from '../search';
import { TacticalGraph } from './kgIncremental';
import { inspectMove, type PatternKind } from './kgPatterns';

const SEED=20261230;
const CORPUS='../docs/calibration/knowledge-graph-solve-corpus.json';
const REPORT='../docs/calibration/knowledge-graph-solve.json';
const legal=(g:Game)=>g.getBoard().getPiecesByTeam(g.getTurn()).flatMap(p=>g.generateMovesFor(p.id));
const key=(m:Move)=>intentKey(toIntent(m));
function after<T>(g:Game,m:Move,f:()=>T):T {g.executeMove(m);try{return f();}finally{g.undoLastMove();}}
// Independent exhaustive mate oracle: no heuristic evaluation, search, TT, graph or quiescence.
// A mate in one must give check; all first moves and all legal replies are considered.
function mateOne(g:Game,attacker:Team,all=false):string[]{
 const wins:string[]=[];
 for(const move of legal(g)){
  if(after(g,move,()=>g.isKingInCheck(g.getTurn())&&g.getResult()===attacker)){
   wins.push(key(move));if(!all)break;
  }
 }
 return wins;
}
function mateTwo(g:Game,attacker:Team):string[]{
 return legal(g).filter(m=>after(g,m,()=>{
  const result=g.getResult();
  if(result!==null)return result===attacker;
  return legal(g).every(reply=>after(g,reply,()=>g.getResult()===null&&mateOne(g,attacker).length>0));
 })).map(key);
}
const random=seededRandom(SEED);
const pick=<T>(a:T[])=>a[Math.floor(random()*a.length)];
// Random synthetic mating nets, not sourced from engine decisions or prior test positions.
function candidate(dense:boolean,black:boolean){
 const board=Array<string>(64).fill('');
 const place=(p:string,where:(r:number,c:number)=>boolean)=>{
  const choices=board.flatMap((v,i)=>!v&&where(Math.floor(i/8),i%8)?[i]:[]);
  if(choices.length)board[pick(choices)]=p;
 };
 const col=Math.floor(random()*8), kr=pick([6,7,7,7]);
 place('k',(r,c)=>r===kr&&c===col);
 place('K',(r,c)=>r>=3&&r<=6&&Math.max(Math.abs(r-kr),Math.abs(c-col))>=2&&Math.abs(c-col)<=3);
 place('Q',(r,c)=>r>=3&&Math.abs(c-col)<=4);
 place(pick(['R','R','B','N']),(r,c)=>r>=2&&Math.abs(c-col)<=4);
 place(pick(['B','N','P','R']),(r)=>r>=2&&r<=6);
 for(let i=0;i<(dense?6:1);i++)place(pick(['p','p','n','b','r']),(r)=>r>=1&&r<=6);
 for(let i=0;i<(dense?5:1);i++)place(pick(['P','P','N','B','R']),(r)=>r>=1&&r<=6);
 if(black){
  for(let i=0;i<32;i++){const j=63-i;[board[i],board[j]]=[board[j],board[i]];}
  for(let i=0;i<64;i++)board[i]=board[i]===board[i].toUpperCase()?board[i].toLowerCase():board[i].toUpperCase();
 }
 return Array.from({length:8},(_,i)=>board.slice((7-i)*8,(8-i)*8).map(p=>p||'1').join('').replace(/1+/g,m=>String(m.length))).join('/')+' '+(black?'b':'w')+' - - 0 1';
}
type Puzzle={id:string;category:string;fen:string;mateIn:number;solutions:string[];pieces:number;legalMoves:number;attempt:number};
function generate():Puzzle[]{
 const fixtures:Puzzle[]=[],seen=new Set<string>();
 for(const dense of [false,true]){
  const counts=[0,0,0];
  for(let attempt=0;attempt<30000&&(counts[1]<25||counts[2]<25);attempt++){
   const fen=candidate(dense,attempt%2===1);if(seen.has(fen))continue;seen.add(fen);
   const g=createGameFromFEN(fen),side=g.getTurn(),other=side===Team.White?Team.Black:Team.White;
   if(g.isKingInCheck(other)||g.getResult()!==null)continue;
   const one=mateOne(g,side,true);
   const n=one.length?1:2;
   if(counts[n]>=25)continue;
   const solutions=one.length?one:mateTwo(g,side);
   if(!solutions.length)continue;
   // Unique exact shortest-mate first move, no ambiguous ground truth.
   if(solutions.length!==1)continue;
   counts[n]++;
   const category=(dense?'dense':'sparse')+'-mate'+n;
   fixtures.push({id:category+'-'+counts[n],category,fen,mateIn:n,solutions,pieces:g.getBoard().allPieces().length,legalMoves:legal(g).length,attempt});
   if(fixtures.length%10===0)console.log('CORPUS',fixtures.length,counts,attempt);
  }
  expect(counts.slice(1)).toEqual([25,25]);
 }
 return fixtures;
}
// Predeclared weights. Only new motifs influence ordering. No solution, mate or check
// information is used by the ranker; capture/TT priority and search stay unchanged.
const weights:Record<PatternKind,number>={'fork':80,'absolute-pin':60,'relative-pin':35,'skewer':55,'discovered-attack':75};
function patternOrdering(g:Game){
 const graph=new TacticalGraph(g);
 return (m:Move)=>{
  const hits=inspectMove(g,graph,m,false).patterns;
  return hits.reduce((n,p)=>n+weights[p.kind],0);
 };
}
const variants=['baseline','patterns'] as const;
type Variant=typeof variants[number];
const options={...LEVELS.expert,noiseCp:0,maxDepth:5,nodeBudget:100000,timeBudgetMs:150,maxQuiescenceDepth:12};
function run(g:Game,v:Variant,time:number,solution?:string[]){
 const before=snapshotPosition(g),hash=g.getZobristHash(),context=g.getSearchRepetitionContext();
 const start=performance.now();
 const result=searchBestMove(g,{...options,timeBudgetMs:time},{experimentalOrdering:v==='patterns'?patternOrdering:undefined});
 const ms=performance.now()-start;
 expect(snapshotPosition(g)).toEqual(before);expect(g.getZobristHash()).toBe(hash);expect(g.getSearchRepetitionContext()).toBe(context);
 if(result.move)expect(resolveIntent(g,result.move)).not.toBeNull();
 const move=result.move?intentKey(result.move):null;
 return {move,solved:move!==null&&!!solution?.includes(move),ms,nodes:result.nodes,depth:result.depthCompleted,limited:result.limited,fallback:result.diagnostics.fallback,score:result.scoreCp};
}
test('frozen independently solved tactical corpus',()=>{
 if(process.env.CHESS_KG_SOLVE!=='1')return;
 const puzzles:Puzzle[]=existsSync(CORPUS)?JSON.parse(readFileSync(CORPUS,'utf8')).puzzles:generate();
 expect(puzzles.length).toBe(100);expect(new Set(puzzles.map(p=>p.fen)).size).toBe(100);
 for(const p of puzzles){
  const g=createGameFromFEN(p.fen),before=snapshotPosition(g),one=mateOne(g,g.getTurn(),true);
  expect(one.length>0?1:2,p.id).toBe(p.mateIn);
  expect((one.length?one:mateTwo(g,g.getTurn())).sort(),p.id).toEqual(p.solutions);
  expect(snapshotPosition(g)).toEqual(before);
 }
 if(!existsSync(CORPUS))writeFileSync(CORPUS,JSON.stringify({seed:SEED,puzzles},null,2)+'\n');
 if(process.env.CHESS_KG_CORPUS_ONLY==='1')return;
 const rows:{id:string;category:string;budget:number;repeat:number;results:Record<Variant,ReturnType<typeof run>>}[]=[];
 const save=()=>writeFileSync(REPORT,JSON.stringify({seed:SEED,node:process.version,options,weights,corpus:CORPUS,rows},null,2)+'\n');
 // Alternate sequence to balance warm-up and CPU effects. Two budgets; 150ms is primary.
 for(const v of variants)run(createStandardGame(),v,150);
 for(const budget of [150,50]){
  for(let repeat=0;repeat<(budget===150?3:1);repeat++){
   for(const [i,p] of puzzles.entries()){
    const results={} as Record<Variant,ReturnType<typeof run>>;
    for(const v of (i+repeat)%2?[...variants].reverse():variants)results[v]=run(createGameFromFEN(p.fen),v,budget,p.solutions);
    rows.push({id:p.id,category:p.category,budget,repeat,results});
    if(i%10===9){save();console.log('BENCH',budget,repeat,i+1,rows.length);}
   }
  }
 }
 save();
},600000);
