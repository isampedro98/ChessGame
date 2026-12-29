// Independent test oracle: pairwise geometric checks over board coordinates,
// no graph or shared ray builder. Static patterns and newly created relations.
import { PieceType, Team, type Game, type Move, type Piece } from '@/domain/chess';
import { VALUES } from '../evaluation';

type Node={id:string;team:Team;type:PieceType;r:number;c:number};
const board=(g:Game)=>g.getBoard().allPieces().map((p:Piece):Node=>({id:p.id,team:p.team,type:p.type,r:p.getPosition().row,c:p.getPosition().column}));
const v=(n:Node)=>n.type===PieceType.King?Infinity:VALUES[n.type];
const sliding=(n:Node)=>[PieceType.Queen,PieceType.Rook,PieceType.Bishop].includes(n.type);
function ray(a:Node,b:Node){
 const r=b.r-a.r,c=b.c-a.c;
 if(!r&&!c)return false;
 const diagonal=Math.abs(r)===Math.abs(c),straight=!r||!c;
 return a.type===PieceType.Queen&&(straight||diagonal)||a.type===PieceType.Rook&&straight||a.type===PieceType.Bishop&&diagonal;
}
function between(a:Node,z:Node,b:Node){
 const dr=b.r-a.r,dc=b.c-a.c;
 return (z.r-a.r)*dc===(z.c-a.c)*dr&&
  (z.r-a.r)*dr+(z.c-a.c)*dc>0&&
  (b.r-z.r)*dr+(b.c-z.c)*dc>0;
}
function hits(a:Node,b:Node,ns:Node[]){
 const dr=b.r-a.r,dc=b.c-a.c,r=Math.abs(dr),c=Math.abs(dc);
 if(a.type===PieceType.Pawn)return dr===(a.team===Team.White?1:-1)&&c===1;
 if(a.type===PieceType.Knight)return r*c===2;
 if(a.type===PieceType.King)return Math.max(r,c)===1;
 return ray(a,b)&&!ns.some(z=>between(a,z,b));
}
const key=(kind:string,a:Node,targets:Node[],blocker?:Node)=>[kind,a.id,...targets.map(n=>n.id).sort(),blocker?.id??''].join('|');
export function staticOracle(ns:Node[],team:Team){
 const out:string[]=[];
 for(const a of ns.filter(n=>n.team===team)){
  const enemies=ns.filter(n=>n.team!==team);
  const fork=enemies.filter(b=>b.type!==PieceType.Pawn&&hits(a,b,ns));
  if(fork.length>=2)out.push(key('fork',a,fork));
  if(!sliding(a))continue;
  for(const rear of enemies){
   if(!ray(a,rear))continue;
   const blocking=ns.filter(z=>between(a,z,rear));
   if(blocking.length!==1||blocking[0].team===team)continue;
   const front=blocking[0];
   const kind=rear.type===PieceType.King&&front.type!==PieceType.King?'absolute-pin':v(rear)>v(front)?'relative-pin':v(front)>v(rear)?'skewer':null;
   if(kind)out.push(key(kind,a,[front,rear]));
  }
 }
 return out.sort();
}
export function oracleMove(game:Game,move:Move){
 const team=game.getTurn(),old=board(game),moved=old.find(n=>n.id===move.pieceId)!;
 const previous=new Set(staticOracle(old,team));
 game.executeMove(move);
 try{
  const after=board(game),out=staticOracle(after,team).filter(k=>!previous.has(k));
  for(const a of after.filter(n=>n.team===team&&sliding(n)&&n.id!==moved.id)){
   const b=old.find(n=>n.id===a.id);
   if(!b||b.r!==a.r||b.c!==a.c)continue;
   for(const t of after.filter(n=>n.team!==team&&n.type!==PieceType.Pawn)){
    const former=old.find(n=>n.id===t.id);
    if(!former||former.r!==t.r||former.c!==t.c||!between(a,moved,t))continue;
    if(hits(a,t,after)&&!hits(b,former,old))out.push(key('discovered-attack',a,[t],moved));
   }
  }
  return out.sort();
 }finally{game.undoLastMove();}
}
