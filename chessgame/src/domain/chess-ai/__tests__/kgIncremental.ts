import { CastleMove, EnPassantMove, PieceType, Team, type Game, type Move, type Piece } from '@/domain/chess';
import { VALUES } from '../evaluation';

const orth=[[1,0],[-1,0],[0,1],[0,-1]],diag=[[1,1],[1,-1],[-1,1],[-1,-1]],rays=[...orth,...diag];
const knight=[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
const sq=(r:number,c:number)=>8*r+c;
const side=(t:Team)=>t===Team.White?0:1;
const sliding=(p:{type:PieceType})=>p.type===PieceType.Bishop||p.type===PieceType.Rook||p.type===PieceType.Queen;
const val=(p:{type:PieceType})=>p.type===PieceType.King?1000:VALUES[p.type];
export type RecordNode=Readonly<{id:string;team:Team;type:PieceType;index:number;edges:readonly number[]}>;
type Delta={removed:RecordNode[];added:RecordNode[]};
export class TacticalGraph {
 private squares=new Array<RecordNode|undefined>(64);
 private incoming: Set<RecordNode>[][]=[Array.from({length:64},()=>new Set()),Array.from({length:64},()=>new Set())];
 private stack:Delta[]=[];
 private cache=new Map<string,readonly number[]>();
 readonly stats={builds:0,updates:0,undos:0,piecesRecomputed:0,cacheHits:0,cacheMisses:0,cacheEvictions:0};
 constructor(game:Game,private readonly cached=false){this.rebuild(game);}
 private add(n:RecordNode){this.squares[n.index]=n;for(const e of n.edges)this.incoming[side(n.team)][e].add(n);}
 private remove(n:RecordNode){this.squares[n.index]=undefined;for(const e of n.edges)this.incoming[side(n.team)][e].delete(n);}
 private node(game:Game,p:Piece):RecordNode {
  this.stats.piecesRecomputed++;
  const {row,column}=p.getPosition(),index=sq(row,column);
  const offsets=p.type===PieceType.Pawn?[[p.team===Team.White?1:-1,1],[p.team===Team.White?1:-1,-1]]:
   p.type===PieceType.Knight?knight:p.type===PieceType.Bishop?diag:p.type===PieceType.Rook?orth:rays;
  const edges:number[]=[];const ends:number[]=[];
  for(const [dr,dc] of offsets){
   let last=0;
   for(let d=1;d<=(sliding(p)?7:1);d++){
    const r=row+d*dr,c=column+d*dc;if(r<0||r>7||c<0||c>7)break;
    if(!this.cached)edges.push(sq(r,c));last=d;
    if(game.getBoard().getPieceAt(r,c))break;
   }
   ends.push(last);
  }
  let shared:readonly number[]=edges;
  // Exact geometry signature: type, color, square and ray prefix lengths.
  // No piece IDs or mutable references in cached subgraphs.
  if(this.cached){
   const key=p.type+':'+p.team+':'+index+':'+ends.join(',');
   const old=this.cache.get(key);
   if(old){shared=old;this.stats.cacheHits++;}
   else{
    this.stats.cacheMisses++;
    if(this.cache.size>=4096){this.cache.delete(this.cache.keys().next().value!);this.stats.cacheEvictions++;}
    for(const [i,[dr,dc]] of offsets.entries())for(let d=1;d<=ends[i];d++)edges.push(sq(row+d*dr,column+d*dc));
    this.cache.set(key,edges);
   }
  }
  return {id:p.id,team:p.team,type:p.type,index,edges:shared};
 }
 rebuild(game:Game){
  this.stats.builds++;
  this.squares=new Array(64);
  this.incoming=[Array.from({length:64},()=>new Set()),Array.from({length:64},()=>new Set())];
  for(const p of game.getBoard().allPieces())this.add(this.node(game,p));
 }
 enter=(game:Game,move:Move)=>{
  this.stats.updates++;
  const changed=new Set([sq(move.from.row,move.from.column),sq(move.to.row,move.to.column)]);
  if(move instanceof CastleMove){const short=move.to.column>move.from.column;changed.add(sq(move.from.row,short?7:0));changed.add(sq(move.from.row,short?5:3));}
  if(move instanceof EnPassantMove)changed.add(sq(move.from.row,move.to.column));
  const dirty=new Set<number>(changed);
  // Before-state neighbors: sliders reaching any changed square can gain/lose rays.
  for(const i of changed)for(const team of [0,1])for(const n of this.incoming[team][i])if(sliding(n))dirty.add(n.index);
  // After-state first blockers: also include newly exposed compatible sliders.
  for(const i of changed){
   const row=Math.floor(i/8),col=i%8;
   for(const [dr,dc] of rays)for(let d=1;d<=7;d++){
    const r=row+d*dr,c=col+d*dc;if(r<0||r>7||c<0||c>7)break;
    const p=game.getBoard().getPieceAt(r,c);if(!p)continue;
    if(p.type===PieceType.Queen||(dr&&dc?p.type===PieceType.Bishop:p.type===PieceType.Rook))dirty.add(sq(r,c));
    break;
   }
  }
  const removed=[...dirty].flatMap(i=>this.squares[i]?[this.squares[i]!]:[]);
  for(const n of removed)this.remove(n);
  const added:RecordNode[]=[];
  for(const i of dirty){const p=game.getBoard().getPieceAt(Math.floor(i/8),i%8);if(p){const n=this.node(game,p);this.add(n);added.push(n);}}
  this.stack.push({removed,added});
 };
 leave=()=>{
  this.stats.undos++;
  const delta=this.stack.pop();if(!delta)throw new Error('Unbalanced KG undo');
  for(const n of delta.added)this.remove(n);
  for(const n of delta.removed)this.add(n);
 };
 ordering=(game:Game)=>{
  const own=side(game.getTurn()),enemy=1-own;
  const risk=(i:number,p:Piece)=>{
   const a=this.incoming[enemy][i];if(!a.size)return 0;
   let defended=false;for(const d of this.incoming[own][i])if(d.id!==p.id){defended=true;break;}
   if(!defended)return val(p);
   let min=Infinity;for(const d of a)min=Math.min(min,val(d));return Math.max(0,val(p)-min);
  };
  return (m:Move)=>{
   const p=game.getBoard().getPiece(m.from)!;
   const from=sq(m.from.row,m.from.column),to=sq(m.to.row,m.to.column);
   let defenders=0;for(const d of this.incoming[own][to])if(d.id!==p.id)defenders++;
   return risk(from,p)-risk(to,p)+4*defenders-8*this.incoming[enemy][to].size;
  };
 };
 fingerprint(){
  return this.incoming.flatMap((s,t)=>s.map((ns,i)=>[t,i,[...ns].map(n=>n.id+':'+n.type+':'+n.index).sort()]));
 }
 get pending(){return this.stack.length;}
 pieceAt(index:number):RecordNode|undefined{return this.squares[index];}
 pieces():readonly RecordNode[]{return this.squares.filter((n):n is RecordNode=>n!==undefined);}
 attackers(index:number,team:Team):readonly RecordNode[]{return [...this.incoming[side(team)][index]];}
}
