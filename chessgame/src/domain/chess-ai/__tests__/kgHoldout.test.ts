import { expect,test } from 'vitest';
import { writeFileSync } from 'node:fs';
import { createStandardGame, type Game } from '@/domain/chess';
import { createGameFromFEN } from '@/domain/chess/fromFEN';
import { seededRandom } from '../calibration';
import { LEVELS } from '../levels';
import { intentKey, resolveIntent, snapshotPosition, restorePosition, toIntent, type SearchPosition } from '../moveIntent';
import { searchBestMove } from '../search';
import { MATE } from '../transpositionTable';
import { directOrdering, graphOrdering } from './kgOrdering';

const SEED=20261229;
const names=['baseline','direct','graph'] as const;
type Variant=typeof names[number];
const rankers={baseline:undefined,direct:directOrdering,graph:graphOrdering};
const legal=(g:Game)=>g.getBoard().getPiecesByTeam(g.getTurn()).flatMap(p=>g.generateMovesFor(p.id)).sort((a,b)=>intentKey(toIntent(a)).localeCompare(intentKey(toIntent(b))));
const endgames=[
 '8/5pk1/6p1/8/8/4P1P1/5PK1/3R3r w - - 0 1',
 '8/5pk1/6p1/8/2N1P3/6P1/5PK1/4b3 w - - 0 1',
 '8/8/3k4/1p3p2/1P3P2/3K4/6P1/8 w - - 0 1',
 '8/6k1/6p1/3r4/4P3/5K2/5P2/3R4 b - - 0 1',
];
const categories=['opening','midgame','late-playout','endgame'] as const;
type Fixture={id:string;category:typeof categories[number];seed:number;position:SearchPosition};
function makeHoldout():Fixture[]{
 const out:Fixture[]=[];const seen=new Set<string>();
 for(let group=0;group<categories.length;group++){
  let accepted=0;
  for(let attempt=0;accepted<25&&attempt<1000;attempt++){
   const seed=SEED+group*10000+attempt,random=seededRandom(seed);
   const g=group===3?createGameFromFEN(endgames[attempt%endgames.length]):createStandardGame();
   const ply=(group===0?6:group===1?20:group===2?40:4)+Math.floor(random()*(group===0?7:group===1?13:group===2?17:13));
   for(let i=0;i<ply&&g.getResult()===null;i++){
    const moves=legal(g);
    const captures=moves.filter(m=>g.getBoard().getPiece(m.to));
    const pool=group!==0&&captures.length&&random()<0.5?captures:moves;
    g.executeMove(pool[Math.floor(random()*pool.length)]);
   }
   if(g.getResult()!==null||g.moveHistory().length!==ply)continue;
   const key=g.toFEN().split(' ').slice(0,4).join(' ');
   if(seen.has(key))continue;seen.add(key);
   out.push({id:categories[group]+'-'+String(accepted+1).padStart(2,'0'),category:categories[group],seed,position:snapshotPosition(g)});
   accepted++;
  }
  expect(accepted).toBe(25);
 }
 return out;
}
const capture=(r:ReturnType<typeof searchBestMove>,ms:number)=>({move:r.move,depth:r.depthCompleted,score:r.scoreCp,nodes:r.nodes,ms,limited:r.limited,fallback:r.diagnostics.fallback,qHits:r.diagnostics.qDepthLimitHits});
type Row=ReturnType<typeof capture>;
function run(f:Fixture,v:Variant,depth:number,nodes:number,time?:number){
 const g=restorePosition(f.position),hash=g.getZobristHash(),context=g.getSearchRepetitionContext();
 const start=performance.now();
 const r=searchBestMove(g,{...LEVELS.expert,maxDepth:depth,nodeBudget:nodes,timeBudgetMs:time??100000,maxQuiescenceDepth:12},{now:time===undefined?()=>0:undefined,experimentalOrdering:rankers[v]});
 const ms=performance.now()-start;
 expect(snapshotPosition(g)).toEqual(f.position);expect(g.getZobristHash()).toBe(hash);expect(g.getSearchRepetitionContext()).toBe(context);
 if(r.move)expect(resolveIntent(g,r.move)).not.toBeNull();
 return capture(r,ms);
}
test('KG independent holdout: equal-formula direct control and graph',()=>{
 if(process.env.CHESS_KG_HOLDOUT!=='1')return;
 const fixtures=makeHoldout();
 const output=process.env.CHESS_KG_REPORT??'/tmp/kg-holdout.json';
 const rows:{id:string;category:string;mode:string;target:number;results:Record<Variant,Row>}[]=[];
 const quality:unknown[]=[];
 const save=()=>writeFileSync(output,JSON.stringify({seed:SEED,fixtureCount:fixtures.length,node:process.version,arch:process.arch,fixtures,rows,quality},null,2)+'\n');
 save(); // freeze corpus before evaluating
 // Warm up all variants on an unrelated starting position.
 const warm:Fixture={...fixtures[0],position:snapshotPosition(createStandardGame())};
 for(const v of names)run(warm,v,3,4000);
 for(const [i,f] of fixtures.entries()){
  const g=restorePosition(f.position),a=directOrdering(g),b=graphOrdering(g);
  for(const m of legal(g))expect(a(m),f.id+':'+intentKey(toIntent(m))).toBe(b(m));
  const configs=[{target:3,budget:5000}];
  if(i%5===0)configs.push({target:4,budget:10000},{target:5,budget:16000});
  for(const cfg of configs){
   const results={} as Record<Variant,Row>;
   const order=[...names.slice(i%3),...names.slice(0,i%3)];
   for(const v of order)results[v]=run(f,v,cfg.target,cfg.budget);
   const {baseline,direct,graph}=results;
   expect({...direct,ms:0},f.id).toEqual({...graph,ms:0});
   if(!baseline.limited&&!graph.limited&&baseline.depth===graph.depth)expect(graph.score,f.id).toBe(baseline.score);
   rows.push({id:f.id,category:f.category,mode:'fixed-nodes',target:cfg.target,results});
  }
  if(i%5===0){
   const results={} as Record<Variant,Row>;
   for(const v of [...names.slice((i+1)%3),...names.slice(0,(i+1)%3)])results[v]=run(f,v,5,100000,150);
   rows.push({id:f.id,category:f.category,mode:'150ms',target:5,results});
   // Same-engine stronger comparison only, not external calibration.
   const refOpts={...LEVELS.expert,maxDepth:4,nodeBudget:24000,timeBudgetMs:100000,maxQuiescenceDepth:12};
   const choices=new Map<string,unknown>();
   for(const v of names){
    const candidate=results[v].move;
    if(!candidate)continue;const key=intentKey(candidate);
    if(!choices.has(key)){
     const ref=searchBestMove(restorePosition(f.position),refOpts,{now:()=>0,compareMove:candidate});
     const comparable=ref.depthCompleted>=3&&ref.scoreCp!==null&&ref.playedScoreCp!=null;
     const cp=comparable&&Math.abs(ref.scoreCp!)<MATE/2&&Math.abs(ref.playedScoreCp!)<MATE/2;
     choices.set(key,{referenceDepth:ref.depthCompleted,best:ref.move,bestScore:ref.scoreCp,playedScore:ref.playedScoreCp,lossCp:cp?Math.max(0,ref.scoreCp!-ref.playedScoreCp!):null,missedMate:comparable&&ref.scoreCp!>MATE/2&&ref.playedScoreCp!<=MATE/2,newLosingMate:comparable&&ref.scoreCp!>-MATE/2&&ref.playedScoreCp!<-MATE/2});
    }
    quality.push({id:f.id,variant:v,move:candidate,...choices.get(key) as object});
   }
  }
  if(i%5===4){save();console.log('KG_PROGRESS',i+1);}
 }
 save();console.log('KG_DONE',fixtures.length,rows.length);
},600000);
