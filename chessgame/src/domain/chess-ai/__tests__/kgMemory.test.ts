import { test,expect } from 'vitest';
import { readFileSync,writeFileSync } from 'node:fs';
import { type SearchPosition,restorePosition,snapshotPosition } from '../moveIntent';
import { LEVELS } from '../levels';
import { searchBestMove } from '../search';
import { directOrdering,graphOrdering } from './kgOrdering';
import type {Game} from '@/domain/chess';

type Fixture={id:string;position:SearchPosition};
const variants=['baseline','direct','graph'] as const;
const rankers={baseline:undefined,direct:directOrdering,graph:graphOrdering};
const mem=()=>{const m=process.memoryUsage();return {heap:m.heapUsed,buffers:m.arrayBuffers};};
test('KG memory diagnostic, sampled peak (opt-in, separate from timing)',()=>{
 if(process.env.CHESS_KG_MEMORY!=='1')return;
 if(!global.gc)throw new Error('Run with --expose-gc');
 const fixtures=(JSON.parse(readFileSync(process.env.CHESS_KG_REPORT??'/tmp/kg-holdout.json','utf8')).fixtures as Fixture[]).filter((_,i)=>i%10===0);
 const rows=[];
 for(const [i,f] of fixtures.entries()){
  for(const variant of [...variants.slice(i%3),...variants.slice(0,i%3)]){
   const g=restorePosition(f.position);
   global.gc();
   const before=mem();let peak=before.heap+before.buffers, samples=1, calls=0;
   const sample=()=>{const m=mem();peak=Math.max(peak,m.heap+m.buffers);samples++;};
   const fn=(game:Game)=>
    {const r=rankers[variant]?.(game)??(()=>0);if(++calls%16===0)sample();return r;};
   const r=searchBestMove(g,{...LEVELS.expert,maxDepth:3,maxQuiescenceDepth:12,nodeBudget:5000,timeBudgetMs:100000},{now:()=>0,experimentalOrdering:fn});
   sample();expect(snapshotPosition(g)).toEqual(f.position);
   rows.push({id:f.id,variant,depth:r.depthCompleted,nodes:r.nodes,samples,orderingCalls:calls,peakAdditionalBytes:Math.max(0,peak-before.heap-before.buffers)});
  }
 }
 writeFileSync(process.env.CHESS_KG_MEMORY_REPORT??'/tmp/kg-memory.json',JSON.stringify({method:'heapUsed+arrayBuffers sampled each 16 ordering calls and at search end, explicit GC before each variant; not peak RSS',rows},null,2)+'\n');
 console.log('KG_MEMORY_DONE',rows.length);
},120000);
