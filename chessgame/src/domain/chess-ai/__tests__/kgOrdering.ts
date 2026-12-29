import { PieceType, Team, type Game, type Move, type Piece } from '@/domain/chess';
import { VALUES } from '../evaluation';

const orth = [[1,0],[-1,0],[0,1],[0,-1]];
const diag = [[1,1],[1,-1],[-1,1],[-1,-1]];
const knight = [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
const all = [...orth,...diag];
const square = (r:number,c:number)=>8*r+c;
const side = (t:Team)=>t===Team.White?0:1;
const value = (p:Piece)=>p.type===PieceType.King?1000:VALUES[p.type];

// A deliberately small directed graph: piece -> attacked/defended square.
// Geometric pressure includes pinned pieces; no legality or evaluation changes.
export function graphOrdering(game:Game) {
  const board = game.getBoard();
  const incoming: Piece[][][] = [Array.from({length:64},()=>[]),Array.from({length:64},()=>[])];
  for(const p of board.allPieces()) {
    const {row,column}=p.getPosition();
    const sliding=[PieceType.Bishop,PieceType.Rook,PieceType.Queen].includes(p.type);
    const offsets=p.type===PieceType.Pawn?[[p.team===Team.White?1:-1,1],[p.team===Team.White?1:-1,-1]]:
      p.type===PieceType.Knight?knight:p.type===PieceType.Bishop?diag:p.type===PieceType.Rook?orth:all;
    for(const [dr,dc] of offsets) {
      for(let d=1;d<=(sliding?7:1);d++){
        const r=row+dr*d,c=column+dc*d;
        if(r<0||r>7||c<0||c>7) break;
        incoming[side(p.team)][square(r,c)].push(p);
        if(board.getPieceAt(r,c)) break;
      }
    }
  }
  const own=side(game.getTurn()), enemy=1-own;
  function risk(i:number,p:Piece) {
    const attackers=incoming[enemy][i];
    if(!attackers.length) return 0;
    const defended=incoming[own][i].some(d=>d.id!==p.id);
    return defended?Math.max(0,value(p)-Math.min(...attackers.map(value))):value(p);
  }
  return (move:Move)=>{
    const p=board.getPiece(move.from)!;
    const from=square(move.from.row,move.from.column),to=square(move.to.row,move.to.column);
    return risk(from,p)-risk(to,p)+4*incoming[own][to].filter(d=>d.id!==p.id).length-8*incoming[enemy][to].length;
  };
}

// Same scoring rule without materializing an adjacency graph. A lazy numeric
// cache stores only friendly/hostile pressure counts and the cheapest attacker.
export function directOrdering(game:Game) {
  const board=game.getBoard(), team=game.getTurn();
  const friendly=new Int8Array(64).fill(-1), hostile=new Int8Array(64), cheapest=new Int16Array(64);
  function pressure(row:number,col:number){
    const idx=square(row,col);
    if(friendly[idx]!==-1)return idx;
    let own=0,enemies=0,min=32767;
    const add=(p:Piece|undefined)=>{if(!p)return;if(p.team===team)own++;else{enemies++;min=Math.min(min,value(p));}};
    for (const pawnSide of [Team.White,Team.Black]) for(const dc of [-1,1]){
      const p=board.getPieceAt(row+(pawnSide===Team.White?-1:1),col+dc);
      if(p?.type===PieceType.Pawn&&p.team===pawnSide)add(p);
    }
    for(const [dr,dc] of knight){const p=board.getPieceAt(row+dr,col+dc);if(p?.type===PieceType.Knight)add(p);}
    for(const [dr,dc] of all)for(let d=1;d<=7;d++){
      const r=row+d*dr,c=col+d*dc;
      if(r<0||r>7||c<0||c>7)break;
      const p=board.getPieceAt(r,c);if(!p)continue;
      if(p.type===PieceType.Queen|| (dr!==0&&dc!==0?p.type===PieceType.Bishop:p.type===PieceType.Rook)|| (d===1&&p.type===PieceType.King))add(p);
      break;
    }
    friendly[idx]=own;hostile[idx]=enemies;cheapest[idx]=min;return idx;
  }
  function risk(idx:number,p:Piece,defenders:number){
    return hostile[idx]===0?0:defenders>0?Math.max(0,value(p)-cheapest[idx]):value(p);
  }
  return (move:Move)=>{
    const p=board.getPiece(move.from)!;
    const from=pressure(move.from.row,move.from.column),to=pressure(move.to.row,move.to.column);
    // Every legal ordinary move is a geometric attack except pawn pushes and castling.
    const dc=Math.abs(move.to.column-move.from.column);
    const self=p.type===PieceType.Pawn?Number(dc===1):p.type===PieceType.King?Number(dc<=1):1;
    const defenders=friendly[to]-self;
    return risk(from,p,friendly[from])-risk(to,p,defenders)+4*defenders-8*hostile[to];
  };
}
