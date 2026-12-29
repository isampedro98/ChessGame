import { test,expect } from 'vitest';
import { readFileSync,writeFileSync } from 'node:fs';
import { type SearchPosition,restorePosition,snapshotPosition } from '../moveIntent';
import { LEVELS } from '../levels';
import { searchBestMove } from '../search';
import { TacticalGraph } from './kgIncremental';
import { graphOrdering } from './kgOrdering';
import type {Game,Move} from '@/domain/chess';
type Fixture={id:string;position:SearchPosition};
const variants=['original','rebuild','incremental','cached'] as const;
const mem=()=>{const m=process.memoryUsage();return m.heapUsed+m.arrayBuffers;};
test('incremental graph memory diagnostic (opt-in)',()=>{
 if(process.env.CHESS_KG_INCREMENTAL_MEMORY!=='1')return;
 if(!global.gc)throw new Error('Run with NODE_OPTIONS=--expose-gc');
 const fs=(JSON.parse(readFileSync(process.env.CHESS_KG_INCREMENTAL_REPORT??'/tmp/kg-incremental.json','utf8')).fixtures as Fixture[]).filter((_,i)=>i%5===0);
 const rows=[];
 for(const [i,f] of fs.entries())for(const v of [...variants.slice(i%4),...variants.slice(0,i%4)]){
  const g=restorePosition(f.position);global.gc();
  const before=mem();let peak=before,samples=1,calls=0;
  const sample=()=>{peak=Math.max(peak,mem());samples++;};
  const graph=v==='original'?null:new TacticalGraph(g,v==='cached');
  const rank=(game:Game)=>{
   const r=v==='original'?graphOrdering(game):v==='rebuild'?(graph!.rebuild(game),graph!.ordering(game)):graph!.ordering(game);
   if(++calls%16===0)sample();return r;
  };
  const traversal=v==='incremental'||v==='cached'?{
   enter:(game:Game,m:Move)=>graph!.enter(game,m),
   leave:()=>graph!.leave(),
  }:undefined;
  const r=searchBestMove(g,{...LEVELS.expert,maxDepth:3,nodeBudget:6000,timeBudgetMs:100000,maxQuiescenceDepth:12},{now:()=>0,experimentalOrdering:rank,experimentalTraversal:traversal});
  sample();expect(snapshotPosition(g)).toEqual(f.position);
  rows.push({id:f.id,variant:v,nodes:r.nodes,depth:r.depthCompleted,samples,orderingCalls:calls,peakAdditionalBytes:Math.max(0,peak-before),stats:graph?.stats??null});
 }
 writeFileSync(process.env.CHESS_KG_INCREMENTAL_MEMORY_REPORT??'/tmp/kg-incremental-memory.json',JSON.stringify({method:'heapUsed+arrayBuffers, sampled each 16 ordered nodes and end, GC before each search; not peak RSS',rows},null,2)+'\n');
},120000);
