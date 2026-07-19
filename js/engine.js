/* ============================================================
   ENGINE: evaluation + search (shared by bot, hints, radar)
   ============================================================ */
"use strict";

const VALUES = {p:100,n:320,b:330,r:500,q:900,k:0};
const PST = {
  p:[0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5,
     0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
  n:[-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30,
     -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30,
     -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
  b:[-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10,
     -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10,
     -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
  r:[0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5,
     -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
  q:[-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10,
     -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10,
     -20,-10,-10,-5,-5,-10,-10,-20],
  k:[-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30,
     -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10,
     20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20]
};

function evaluate(game){
  const board = game.board();
  let score = 0;
  for(let r=0;r<8;r++){
    for(let c=0;c<8;c++){
      const sq = board[r][c];
      if(!sq) continue;
      const idx = sq.color==='w' ? r*8+c : (7-r)*8+c;
      const val = VALUES[sq.type] + (PST[sq.type][idx] || 0);
      score += sq.color==='w' ? val : -val;
    }
  }
  return score;
}

function negamax(game, depth, alpha, beta, sign, evalFn){
  evalFn = evalFn || evaluate;
  const moves = game.moves({verbose:true});
  if(moves.length===0){
    return game.in_check() ? -99000 + (3-depth) : 0;
  }
  if(depth===0) return sign*evalFn(game);
  moves.sort((a,b)=> (b.flags.indexOf('c')>-1||b.flags.indexOf('e')>-1?1:0) - (a.flags.indexOf('c')>-1||a.flags.indexOf('e')>-1?1:0));
  let best = -Infinity;
  for(const m of moves){
    game.move(m);
    const score = -negamax(game, depth-1, -beta, -alpha, -sign, evalFn);
    game.undo();
    if(score>best) best=score;
    if(best>alpha) alpha=best;
    if(alpha>=beta) break;
  }
  return best;
}

// Returns top N moves for the side currently to move, each {move, score} (score from mover's perspective, higher=better for mover)
function getTopMoves(game, depth, n, evalFn){
  evalFn = evalFn || evaluate;
  const sign = game.turn()==='w' ? 1 : -1;
  const moves = game.moves({verbose:true});
  const results = [];
  for(const m of moves){
    game.move(m);
    const score = -negamax(game, Math.max(depth-1,0), -Infinity, Infinity, -sign, evalFn);
    game.undo();
    results.push({move:m, score});
  }
  results.sort((a,b)=>b.score-a.score);
  return results.slice(0, n);
}

function pieceName(t){ return {p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'}[t] || 'piece'; }

function explainMove(mv, score, posGame){
  const reasons = [];
  if(mv.flags.indexOf('c')>-1 || mv.flags.indexOf('e')>-1){
    reasons.push('captures your ' + pieceName(mv.captured));
  }
  let givesCheck=false, isMate=false;
  try{
    posGame.move(mv);
    givesCheck = posGame.in_check();
    isMate = posGame.in_checkmate();
    posGame.undo();
  }catch(e){}
  if(isMate) reasons.push('delivers checkmate');
  else if(givesCheck) reasons.push('gives check');
  if(mv.flags.indexOf('k')>-1 || mv.flags.indexOf('q')>-1) reasons.push('castles to safety');
  if(mv.flags.indexOf('p')>-1) reasons.push('promotes to a ' + pieceName(mv.promotion||'q'));
  if(['d4','d5','e4','e5'].indexOf(mv.to)>-1) reasons.push('grabs central space');
  if(!reasons.length){
    const startRank = mv.color==='w' ? '1' : '8';
    if(mv.from[1]===startRank && mv.piece!=='p' && mv.piece!=='k') reasons.push('develops a piece');
    else reasons.push('improves piece activity');
  }
  let tail;
  if(score>60) tail='builds a real advantage';
  else if(score>15) tail='keeps a small edge';
  else if(score>-15) tail='keeps things balanced';
  else if(score>-60) tail='is a touch passive';
  else tail='gives up ground';
  return reasons.slice(0,2).join(', ') + ' — ' + tail + '.';
}

function classifyMove(deltaForMover){
  // deltaForMover: how much the mover's advantage changed vs the best available option (centipawns, negative = lost ground)
  if(deltaForMover >= -5) return {cls:'best', label:'Best'};
  if(deltaForMover >= -25) return {cls:'good', label:'Good'};
  if(deltaForMover >= -70) return {cls:'inacc', label:'Inaccuracy'};
  if(deltaForMover >= -180) return {cls:'mistake', label:'Mistake'};
  return {cls:'blunder', label:'Blunder'};
}

const OPENINGS = [
  {m:['e4','e5'],name:"Open Game"},{m:['e4','e5','Nf3','Nc6','Bb5'],name:"Ruy Lopez"},
  {m:['e4','e5','Nf3','Nc6','Bc4'],name:"Italian Game"},{m:['e4','c5'],name:"Sicilian Defence"},
  {m:['e4','e6'],name:"French Defence"},{m:['e4','c6'],name:"Caro-Kann Defence"},
  {m:['e4','d5'],name:"Scandinavian Defence"},{m:['d4','d5'],name:"Closed Game"},
  {m:['d4','d5','c4'],name:"Queen's Gambit"},{m:['d4','Nf6','c4','g6'],name:"King's Indian Defence"},
  {m:['d4','Nf6','c4','e6'],name:"Nimzo/Queen's Indian setup"},{m:['d4','f5'],name:"Dutch Defence"},
  {m:['Nf3'],name:"Réti Opening"},{m:['c4'],name:"English Opening"},{m:['e4','Nf6'],name:"Alekhine's Defence"},
  {m:['e4','d6'],name:"Pirc Defence"},{m:['e4','g6'],name:"Modern Defence"},
];

function findOpening(hist){
  let best=null;
  OPENINGS.forEach(o=>{
    if(hist.length>=o.m.length){
      let match=true;
      for(let i=0;i<o.m.length;i++) if(hist[i]!==o.m[i]) match=false;
      if(match && (!best || o.m.length>best.m.length)) best=o;
    }
  });
  return best;
}

function describeEval(score){
  const p = (score/100).toFixed(2);
  if(Math.abs(score)<20) return 'roughly equal position';
  return (score>0? 'improves your position by ~'+p : 'you are down about '+Math.abs(p))+ ' pawns';
}
