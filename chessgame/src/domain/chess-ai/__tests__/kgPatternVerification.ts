import { PieceType, Team, type Game, type Move } from '@/domain/chess';
import { VALUES } from '../evaluation';
import type { Pattern } from './kgPatterns';

const legal=(g:Game)=>g.getBoard().getPiecesByTeam(g.getTurn()).flatMap(p=>g.generateMovesFor(p.id));
const material=(g:Game,team:Team)=>g.getBoard().allPieces().reduce((sum,p)=>sum+(p.team===team?1:-1)*VALUES[p.type],0);
const terminal=(g:Game,team:Team)=>{const r=g.getResult();return r===null?null:r===team?Infinity:r==='DRAW'?0:-Infinity;};
// Bounded witness, not a forced win: after the candidate, every opponent
// response must admit a named legal capture (or mate), surviving one further
// opponent move with a positive net material balance versus the starting board.
export function verifyFork(g:Game,move:Move,pattern:Pattern){
 if(pattern.kind!=='fork')throw new Error('Expected a fork');
 const team=g.getTurn(),start=material(g,team);
 const targets=new Set(pattern.targets.filter(n=>n.type!==PieceType.King).map(n=>n.id));
 let worst=Infinity,replies=0,refutation:string|null=null;
 g.executeMove(move);
 try{
  const ended=terminal(g,team);
  if(ended!==null)return {guaranteed:ended===Infinity,worstGainCp:null,replies,refutation};
  for(const reply of legal(g)){
   g.executeMove(reply);replies++;
   let best=-Infinity;
   try{
    const afterReply=terminal(g,team);
    if(afterReply!==null)best=afterReply;
    else for(const capture of legal(g)){
     const victim=g.getBoard().getPiece(capture.to);
     if(capture.pieceId!==pattern.actor.id||!victim||!targets.has(victim.id))continue;
     g.executeMove(capture);
     try{
      const afterCapture=terminal(g,team);
      if(afterCapture!==null){best=Math.max(best,afterCapture);continue;}
      let worstAfter=Infinity;
      for(const response of legal(g)){
       g.executeMove(response);
       try{const end=terminal(g,team);worstAfter=Math.min(worstAfter,end??material(g,team)-start);}
       finally{g.undoLastMove();}
      }
      best=Math.max(best,worstAfter);
     }finally{g.undoLastMove();}
    }
   }finally{g.undoLastMove();}
   if(best<100&&refutation===null)refutation=reply.from.toAlgebraic()+reply.to.toAlgebraic();
   worst=Math.min(worst,best);
  }
  return {guaranteed:worst>=100,worstGainCp:Number.isFinite(worst)?worst:null,replies,refutation};
 }finally{g.undoLastMove();}
}
