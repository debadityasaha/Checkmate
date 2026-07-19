/* ============================================================
   CAPTURED PIECES / MATERIAL — reflects whatever is on screen
   ============================================================ */
"use strict";

function updateCaptured(){
  const dGame = activeGame();
  const hist = dGame.history({verbose:true});
  const capturedByWhite=[], capturedByBlack=[];
  hist.forEach(m=>{
    if(m.captured){
      if(m.color==='w') capturedByWhite.push(m.captured); else capturedByBlack.push(m.captured);
    }
  });
  const order = {q:5,r:4,b:3,n:2,p:1};
  capturedByWhite.sort((a,b)=>order[b]-order[a]);
  capturedByBlack.sort((a,b)=>order[b]-order[a]);
  const matW = capturedByWhite.reduce((s,t)=>s+VALUES[t],0);
  const matB = capturedByBlack.reduce((s,t)=>s+VALUES[t],0);
  const diff = (matW-matB)/100;
  const bottomColor = S.boardFlipped ? 'b' : 'w';
  const topColor = bottomColor==='w' ? 'b':'w';
  const bottomCaps = bottomColor==='w'?capturedByWhite:capturedByBlack;
  const topCaps = topColor==='w'?capturedByWhite:capturedByBlack;
  document.getElementById('bottomCaptured').innerHTML = bottomCaps.map(t=>PIECE_CHAR[t]).join('') +
    (diff!==0 && ((bottomColor==='w'&&diff>0)||(bottomColor==='b'&&diff<0)) ? ` <span style="color:var(--gold)">+${Math.abs(diff)}</span>`:'');
  document.getElementById('topCaptured').innerHTML = topCaps.map(t=>PIECE_CHAR[t]).join('') +
    (diff!==0 && ((topColor==='w'&&diff>0)||(topColor==='b'&&diff<0)) ? ` <span style="color:var(--gold)">+${Math.abs(diff)}</span>`:'');
}

/* ============================================================
   STATUS LINE
   ============================================================ */
function updateStatusLine(){
  const el = document.getElementById('statusLine');
  if(S.analysisMode){
    el.classList.remove('strong');
    const ag = activeGame();
    if(ag.game_over()){
      el.textContent = 'Sandbox: ' + (ag.in_checkmate()?'checkmate.':'drawn position.') + ' Your live game is untouched.';
    } else {
      el.textContent = `Analyzing — ${ag.turn()==='w'?'White':'Black'} to move in the sandbox. Your live game is untouched.`;
    }
    return;
  }
  if(!S.gameActive){ el.textContent='Set up a game on the right to begin.'; el.classList.remove('strong'); return; }
  if(liveGame.game_over()){
    el.classList.add('strong');
    if(liveGame.in_checkmate()) el.textContent = (liveGame.turn()==='w'?'Black':'White') + ' wins by checkmate.';
    else if(liveGame.in_stalemate()) el.textContent = 'Draw by stalemate.';
    else if(liveGame.insufficient_material()) el.textContent = 'Draw — insufficient material.';
    else if(liveGame.in_threefold_repetition()) el.textContent = 'Draw by threefold repetition.';
    else el.textContent = 'Draw by the fifty-move rule.';
    return;
  }
  el.classList.remove('strong');
  const turnName = liveGame.turn()==='w'?'White':'Black';
  let extra = liveGame.in_check() ? ' — Check!' : '';
  if(S.mode==='bot' && liveGame.turn()!==S.myColor) el.textContent = `${turnName} (bot) is thinking${extra}`;
  else el.textContent = `${turnName} to move${extra}`;
}

/* ============================================================
   EVAL BAR — always the position on screen
   ============================================================ */
function updateEvalBar(){
  let score = evaluate(activeGame());
  score = Math.max(-900, Math.min(900, score));
  const pct = 50 + (score/900)*50;
  document.getElementById('evalFill').style.height = pct + '%';
}

/* ============================================================
   MOVE LIST + OPENING NAME — always the real, live game.
   Clicking a past move jumps into Analysis Mode seeded at that
   point; it never rewrites what's shown here.
   ============================================================ */
function updateOpeningName(){
  const best = findOpening(liveGame.history());
  document.getElementById('openingName').textContent = best ? 'Opening: '+best.name : '';
}

function updateMoveList(){
  const el = document.getElementById('movelist');
  const hist = liveGame.history();
  el.innerHTML='';
  for(let i=0;i<hist.length;i+=2){
    const num=document.createElement('div'); num.className='mv-num'; num.textContent=(i/2+1)+'.';
    el.appendChild(num);
    for(let k=0;k<2;k++){
      const idx=i+k;
      if(idx>=hist.length){ el.appendChild(document.createElement('div')); continue; }
      const cell=document.createElement('div');
      cell.className='mv' + (idx===hist.length-1?' current':'');
      const q = S.moveQualities[idx];
      if(q) {
        const b=document.createElement('span'); b.className='badge '+q.cls; b.title=q.label; cell.appendChild(b);
      }
      const txt=document.createElement('span'); txt.textContent=hist[idx]; cell.appendChild(txt);
      cell.title = 'Analyze from here';
      cell.onclick=()=> enterAnalysisMode(idx+1);
      el.appendChild(cell);
    }
  }
  el.scrollTop = el.scrollHeight;
}

/* ============================================================
   GUESSED NEXT MOVES — text panel below the board, cached per
   position so every guess made stays available while scrubbing
   back and forth through the sandbox.
   ============================================================ */
function updatePredictions(){
  const panel = document.getElementById('predictionsPanel');
  if(!S.gameActive && !S.analysisMode){ panel.style.display='none'; return; }
  panel.style.display='flex';
  const listEl = document.getElementById('predictionsList');
  if(!S.radarOn){ listEl.innerHTML = '<div class="pred-empty">Guessing is turned off — switch it back on in the side panel.</div>'; return; }
  const dGame = activeGame();
  if(!dGame || dGame.game_over()){ listEl.innerHTML = '<div class="pred-empty">This position is game over — nothing left to guess.</div>'; return; }

  // In Analysis Mode both sides are "you" exploring, so always show guesses there.
  // Otherwise, only for whichever side is actually yours.
  const relevantForMe = S.analysisMode || S.mode==='local' || dGame.turn()===S.myColor;
  if(!relevantForMe){
    listEl.innerHTML = '<div class="pred-empty">Waiting for the opponent to move…</div>';
    return;
  }

  const fen = dGame.fen();
  let entry = S.predictionCache.get(fen);
  if(!entry){
    const top = getTopMoves(dGame, 3, 3);
    entry = top.map(r=>({from:r.move.from, to:r.move.to, san:r.move.san, score:r.score, reason:explainMove(r.move, r.score, dGame)}));
    S.predictionCache.set(fen, entry);
  }
  listEl.innerHTML='';
  entry.forEach((r,i)=>{
    const row=document.createElement('div');
    row.className='pred-row'+(i===0?' pred-best':'');
    row.innerHTML = `<div class="pred-rank">${i===0?'★ Best guess':'Alternative #'+(i+1)}</div>
      <div class="pred-body"><div class="pred-san">${r.from} <span class="pred-arrow">→</span> ${r.to} <span class="pred-score">${(r.score/100).toFixed(2)}</span></div>
      <div class="pred-reason">Your best move here — it ${r.reason}</div></div>`;
    listEl.appendChild(row);
  });
}

/* ============================================================
   SANDBOX NAVIGATION — back/forward only ever touch analysisGame
   ============================================================ */
function updateNavButtons(){
  const backBtn = document.getElementById('backBtn'), nextBtn = document.getElementById('nextBtn');
  const on = S.analysisMode && analysisGame;
  if(backBtn) backBtn.disabled = !on || analysisGame.history().length===0;
  if(nextBtn) nextBtn.disabled = !on || S.analysisRedo.length===0;
}
function goBack(){
  if(!S.analysisMode || !analysisGame) return;
  const undone = analysisGame.undo();
  if(!undone) return;
  S.analysisRedo.push(undone);
  beep(320,0.05,'sine',0.09);
  render();
}
function goNext(){
  if(!S.analysisMode || !analysisGame || !S.analysisRedo.length) return;
  const mv = S.analysisRedo.pop();
  analysisGame.move({from:mv.from,to:mv.to,promotion:mv.promotion});
  beep(360,0.05,'sine',0.09);
  render();
}

function updateAnalyzeBtn(){
  const btn = document.getElementById('analyzeBtn');
  if(!btn) return;
  btn.classList.toggle('primary', S.analysisMode);
  btn.textContent = S.analysisMode ? '🔎 Exit Analysis' : '🔎 Analyze Game';
}
