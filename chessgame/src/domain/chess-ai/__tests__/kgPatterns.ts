import { PieceType, Team, type Game, type Move } from '@/domain/chess';
import { VALUES } from '../evaluation';
import { TacticalGraph, type RecordNode } from './kgIncremental';

export type PatternKind='fork'|'absolute-pin'|'relative-pin'|'skewer'|'discovered-attack';
export type Pattern={kind:PatternKind;actor:RecordNode;targets:readonly RecordNode[];blocker?:RecordNode};
const material=(n:RecordNode)=>n.type===PieceType.King?Infinity:VALUES[n.type];
const slider=(n:RecordNode)=>[PieceType.Bishop,PieceType.Rook,PieceType.Queen].includes(n.type);
const coords=(i:number)=>[Math.floor(i/8),i%8];
export const algebraic=(i:number)=>String.fromCharCode(97+i%8)+(Math.floor(i/8)+1);
export function patternKey(p:Pattern){return [p.kind,p.actor.id,...p.targets.map(t=>t.id).sort(),p.blocker?.id??''].join('|');}
const valuable=(n:RecordNode)=>n.type!==PieceType.Pawn;
// Static graph motifs. Geometry only; pinned attackers may have no legal continuation.
export function patterns(graph:TacticalGraph,team:Team):Pattern[]{
 const out:Pattern[]=[];
 for(const actor of graph.pieces().filter(n=>n.team===team)){
  const targets=actor.edges.flatMap(i=>{const n=graph.pieceAt(i);return n&&n.team!==team?[n]:[];});
  const fork=targets.filter(valuable);
  if(fork.length>=2)out.push({kind:'fork',actor,targets:fork});
  if(!slider(actor))continue;
  for(const front of targets){
   // A slider edge to the first occupied enemy piece, followed by a latent ray.
   const [ar,ac]=coords(actor.index),[fr,fc]=coords(front.index);
   const dr=Math.sign(fr-ar),dc=Math.sign(fc-ac);
   for(let r=fr+dr,c=fc+dc;r>=0&&r<8&&c>=0&&c<8;r+=dr,c+=dc){
    const rear=graph.pieceAt(8*r+c);if(!rear)continue;
    if(rear.team!==team){
     if(rear.type===PieceType.King&&front.type!==PieceType.King)out.push({kind:'absolute-pin',actor,targets:[front,rear]});
     else if(material(rear)>material(front))out.push({kind:'relative-pin',actor,targets:[front,rear]});
     else if(material(front)>material(rear))out.push({kind:'skewer',actor,targets:[front,rear]});
    }
    break;
   }
  }
 }
 return out;
}
function isBetween(actor:number,blocker:number,target:number){
 const [ar,ac]=coords(actor),[br,bc]=coords(blocker),[tr,tc]=coords(target);
 return (br-ar)*(tc-ac)===(bc-ac)*(tr-ar)&&
  Math.max(Math.abs(br-ar),Math.abs(bc-ac))>0&&
  Math.max(Math.abs(br-ar),Math.abs(bc-ac))<Math.max(Math.abs(tr-ar),Math.abs(tc-ac))&&
  Math.sign(br-ar)===Math.sign(tr-ar)&&Math.sign(bc-ac)===Math.sign(tc-ac);
}
export function inspectMove(g:Game,graph:TacticalGraph,move:Move,includeStatus=true){
 const mover=g.getTurn(),before=graph.pieces(),byId=new Map(before.map(n=>[n.id,n]));
 const oldKeys=new Set(patterns(graph,mover).map(patternKey));
 const moved=graph.pieceAt(move.from.row*8+move.from.column)!;
 g.executeMove(move);
 let entered=false;
 try{
  graph.enter(g,move);entered=true;
  const created=patterns(graph,mover).filter(p=>!oldKeys.has(patternKey(p)));
  for(const actor of graph.pieces()){
   const old=byId.get(actor.id);if(actor.team!==mover||!slider(actor)||!old||old.index!==actor.index||actor.id===moved.id)continue;
   for(const i of actor.edges){
    const target=graph.pieceAt(i),original=target&&byId.get(target.id);
    if(!target||target.team===mover||!valuable(target)||!original||original.index!==target.index||old.edges.includes(i))continue;
    if(isBetween(actor.index,moved.index,target.index))created.push({kind:'discovered-attack',actor,targets:[target],blocker:moved});
   }
  }
  const check=includeStatus&&g.isKingInCheck(g.getTurn());const mate=check&&g.getResult()===mover;
  return {patterns:created,check,mate};
 }finally{g.undoLastMove();if(entered)graph.leave();}
}
