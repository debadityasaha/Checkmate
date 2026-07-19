/* ============================================================
   MOVE EXECUTION
   ============================================================ */
"use strict";

function attemptMove(from,to,opts){
  const pg = activeGame();
  if(!pg) return false;
  const moves = pg.moves({square:from, verbose:true});
  const found = moves.find(m=>m.to===to);
  if(!found) return false;
  if(found.flags.indexOf('p')>-1){
    S.pendingPromotion = {from,to,inAnalysis:S.analysisMode, skipAnim: !!(opts&&opts.skipAnim)};
    openPromotionModal(found.color);
    return true;
  }
  if(S.analysisMode) commitAnalysisMove({from,to}, opts);
  else commitLiveMove({from,to}, opts);
  return true;
}

// Sandbox move: only ever touches analysisGame. Never reaches liveGame's
// PGN, clocks, move history, online sync, quality stats, or achievements.
function commitAnalysisMove(moveInput, opts){
  if(!analysisGame) return;
  const mv = analysisGame.move(moveInput);
  if(!mv) return;
  S.analysisRedo = [];       // playing a move here starts a new branch
  S.selectedSquare = null;
  clearUserAnnotations();    // fresh position, fresh page
  playSoundFor(mv, analysisGame.game_over(), analysisGame);
  document.getElementById('hintBox').classList.remove('show');
  const finish = ()=>{
    render();
    if(mv.flags.indexOf('p')>-1) pulsePromotion(mv.to);
  };
  if(opts && opts.skipAnim) finish();
  else animateMove(mv, finish);
}

// Live move: the real game. Exactly what used to run for every move.
function commitLiveMove(moveInput, opts){
  let preTop = null;
  try{ preTop = getTopMoves(liveGame, Math.max(S.botDepth,2), 1)[0]; }catch(e){}
  const mover = liveGame.turn();
  const moveObj = liveGame.move(moveInput);
  if(!moveObj) return;
  S.selectedSquare = null;

  try{
    const signMover = mover==='w'?1:-1;
    const actualScore = -negamax(liveGame, Math.max(S.botDepth,2)-1, -Infinity, Infinity, -signMover);
    const bestScore = preTop ? preTop.score : actualScore;
    const delta = actualScore - bestScore;
    S.moveQualities[liveGame.history().length-1] = classifyMove(delta);
  }catch(e){ S.moveQualities[liveGame.history().length-1] = null; }

  playSoundFor(moveObj, liveGame.game_over(), liveGame);
  document.getElementById('hintBox').classList.remove('show');

  const finish = ()=>{
    applyLocalAutoFlipIfNeeded(); // deferred until after the slide so orientation never flips mid-animation
    render();
    if(moveObj.flags.indexOf('p')>-1) pulsePromotion(moveObj.to);
    syncOnlineIfNeeded();
    handleClockOnMove();
    if(liveGame.game_over()){ finishGame(); return; }
    maybeTriggerBotMove();
  };
  if(opts && opts.skipAnim) finish();
  else animateMove(moveObj, finish);
}

function applyLocalAutoFlipIfNeeded(){
  if(S.mode==='local' && S.gameActive && S.localAutoFlip){
    S.boardFlipped = liveGame.turn()==='b';
    applyBoardOrientation();
  }
}

// Always plays against liveGame directly — the bot keeps playing the real
// game regardless of whether you're off exploring in the sandbox.
function maybeTriggerBotMove(){
  if(S.mode!=='bot' || !S.gameActive) return;
  if(liveGame.turn()===S.myColor) return;
  const label = (liveGame.turn()==='w'?'White':'Black') + ' (bot)';
  if(!S.analysisMode) document.getElementById('statusLine').textContent = label + ' is thinking…';
  setTimeout(()=>{
    if(!S.gameActive || liveGame.game_over()) return;
    const depth = S.botDepth;
    let n = depth<=1?5:(depth===2?3:1);
    const top = getTopMoves(liveGame, depth, n);
    if(!top.length) return;
    let chosen;
    if(depth===1){
      chosen = Math.random()<0.45 ? top[Math.floor(Math.random()*top.length)] : top[0];
    } else if(depth===2){
      const r=Math.random();
      chosen = r<0.6?top[0]:(r<0.85&&top[1]?top[1]:(top[2]||top[0]));
    } else {
      chosen = top[0];
    }
    commitLiveMove({from:chosen.move.from,to:chosen.move.to,promotion:'q'});
  }, 60);
}

/* Promotion modal */
function openPromotionModal(color){
  const modal = document.getElementById('promoModal');
  const box = document.getElementById('promoChoices');
  box.innerHTML='';
  ['q','r','b','n'].forEach(pt=>{
    const d=document.createElement('div');
    d.className='piece '+color; d.innerHTML=PIECE_SVG[pt];
    d.setAttribute('role','button');
    d.setAttribute('aria-label','Promote to '+pieceName(pt));
    d.tabIndex=0;
    const choose=()=>{
      modal.classList.remove('show');
      const p = S.pendingPromotion;
      const moveInput = {from:p.from,to:p.to,promotion:pt};
      const opts = {skipAnim:p.skipAnim};
      if(p.inAnalysis) commitAnalysisMove(moveInput, opts);
      else commitLiveMove(moveInput, opts);
      S.pendingPromotion=null;
    };
    d.onclick=choose;
    d.onkeydown=(e)=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); choose(); } };
    box.appendChild(d);
  });
  modal.classList.add('show');
}

/* ============================================================
   INPUT: click + drag (pointer events)
   ============================================================ */
function canInteract(){
  if(S.analysisMode) return analysisGame && !analysisGame.game_over();
  if(!S.gameActive) return false;
  if(liveGame.game_over()) return false;
  if(S.mode==='bot') return liveGame.turn()===S.myColor;
  if(S.mode==='online') return liveGame.turn()===S.myColor && S.roomCode;
  return true; // local hotseat: whoever's turn it is
}

let dragEl=null, dragFrom=null, moved=false, startX=0, startY=0;

boardEl.addEventListener('pointerdown', (e)=>{
  if(e.button!==0) return; // right button is reserved for arrows/highlights below
  const pieceEl = e.target.closest('.piece');
  if(!canInteract()) return;
  const square = pieceEl ? pieceEl.dataset.square : (e.target.closest('.sq')||{}).dataset?.square;
  if(!square) return;
  const piece = activeGame().get(square);

  if(S.selectedSquare){
    if(square!==S.selectedSquare){
      const didMove = attemptMove(S.selectedSquare, square);
      if(didMove) return; // commit* owns rendering/animation timing from here
    }
  }
  if(piece && piece.color===activeGame().turn()){
    S.selectedSquare = square;
    paintSelection(square);
    if(pieceEl){
      dragEl = pieceEl; dragFrom = square; moved=false;
      startX=e.clientX; startY=e.clientY;
      try{ pieceEl.setPointerCapture(e.pointerId); }catch(err){}
      pieceEl.style.zIndex=999;
    }
  } else {
    S.selectedSquare = null; render();
  }
});

boardEl.addEventListener('pointermove',(e)=>{
  if(!dragEl) return;
  const dx=e.clientX-startX, dy=e.clientY-startY;
  if(Math.abs(dx)>4||Math.abs(dy)>4){
    moved=true;
    if(!dragEl.classList.contains('dragging')){
      dragEl.classList.add('dragging');
      const r=dragEl.getBoundingClientRect();
      dragEl.style.width=r.width+'px'; dragEl.style.height=r.height+'px';
    }
    dragEl.style.left=(e.clientX-dragEl.offsetWidth/2)+'px';
    dragEl.style.top=(e.clientY-dragEl.offsetHeight/2)+'px';
  }
});

boardEl.addEventListener('pointerup',(e)=>{
  if(!dragEl) return;
  if(!moved){ dragEl=null; dragFrom=null; moved=false; return; }

  const target = document.elementFromPoint(e.clientX,e.clientY);
  const sqEl = target ? target.closest('.sq') : null;
  const to = sqEl ? sqEl.dataset.square : null;
  const pg = activeGame();
  const legal = to && pg && pg.moves({square:dragFrom, verbose:true}).some(m=>m.to===to);
  const el = dragEl;

  if(legal){
    snapDragTo(el, to, ()=>{
      clearDragStyles(el);
      attemptMove(dragFrom, to, {skipAnim:true}); // already visually delivered by the drag+snap
      S.selectedSquare = null;
    });
  } else {
    snapDragTo(el, dragFrom, ()=>{
      clearDragStyles(el);
      render();
    });
  }
  dragEl=null; dragFrom=null; moved=false;
});

/* ============================================================
   RIGHT-CLICK ANNOTATIONS — Analysis Mode only. Drag = arrow,
   click = square highlight. Never touches either game object.
   ============================================================ */
boardEl.addEventListener('contextmenu', (e)=>{ if(S.analysisMode) e.preventDefault(); });

let annStart=null, annDragged=false;
boardEl.addEventListener('pointerdown',(e)=>{
  if(e.button!==2 || !S.analysisMode) return;
  const sqEl = e.target.closest('.sq');
  if(!sqEl) return;
  e.preventDefault();
  annStart = sqEl.dataset.square;
  annDragged = false;
});
boardEl.addEventListener('pointermove',(e)=>{
  if(annStart && (e.buttons & 2)) annDragged = true;
});
boardEl.addEventListener('pointerup',(e)=>{
  if(e.button!==2 || !annStart) return;
  const target = document.elementFromPoint(e.clientX,e.clientY);
  const sqEl = target ? target.closest('.sq') : null;
  const endSq = sqEl ? sqEl.dataset.square : null;
  if(endSq && annDragged && endSq!==annStart) toggleUserArrow(annStart, endSq);
  else if(endSq && !annDragged) toggleUserHighlight(endSq);
  annStart = null; annDragged = false;
  render();
});
