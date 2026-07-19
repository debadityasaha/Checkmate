/* ============================================================
   GAME LIFECYCLE
   ============================================================ */
"use strict";

function resetGameState(){
  liveGame.reset();
  S.moveQualities=[];
  S.selectedSquare=null; S.pendingPromotion=null;
  S.predictionCache.clear();
  exitAnalysisMode(true);
  document.getElementById('hintBox').classList.remove('show');
}

function beginGame(){
  resetGameState();
  S.gameActive=true;
  document.getElementById('gameTools').style.display='flex';
  document.getElementById('gameTools').style.flexDirection='column';
  document.getElementById('gameTools').style.gap='14px';
  ['panel-bot','panel-local','panel-online'].forEach(id=>{
    document.getElementById(id).style.display='none';
  });
  document.getElementById('topName').textContent = S.mode==='bot' ? 'Bot' : (S.mode==='local'?'Player 2':'Opponent');
  document.getElementById('bottomName').textContent = S.mode==='local' ? 'Player 1' : 'You';
  S.boardFlipped = (S.mode==='bot' && S.myColor==='b');
  applyBoardOrientation();
  startClockTimer();
  beep(500,0.08,'sine',0.1); setTimeout(()=>beep(700,0.1,'sine',0.1),100);
  render();
  if(S.mode==='bot') maybeTriggerBotMove();
}

function finishGame(){
  S.gameActive=false;
  if(S.clockTimer) clearInterval(S.clockTimer);
  let title, desc;
  if(liveGame.in_checkmate()){
    const winner = liveGame.turn()==='w'?'Black':'White';
    title=winner+' wins'; desc='Checkmate.';
    if((S.mode==='bot' && winner===(S.myColor==='w'?'White':'Black')) || S.mode!=='bot') launchConfetti();
  } else {
    title='Draw'; desc=liveGame.in_stalemate()?'Stalemate.':(liveGame.insufficient_material()?'Insufficient material.':'Draw by repetition or the fifty-move rule.');
  }
  showOver(title,desc);
}
function showOver(title,desc){
  document.getElementById('overTitle').textContent=title;
  document.getElementById('overDesc').textContent=desc;
  document.getElementById('overModal').classList.add('show');
}

function resetToSetup(){
  S.gameActive=false;
  if(S.clockTimer) clearInterval(S.clockTimer);
  resetGameState();
  document.getElementById('gameTools').style.display='none';
  ['bot','local','online'].forEach(m=>{
    document.getElementById('panel-'+m).style.display = (m===S.mode)?'block':'none';
  });
  render();
  document.getElementById('statusLine').textContent='Set up a game on the right to begin.';
}

/* ============================================================
   ANALYSIS MODE — sandbox lifecycle. Entering clones the live
   game's moves (in full, or up to a chosen ply) into a fresh
   analysisGame; leaving discards it. liveGame is never read from
   or written to by either function beyond the one-time clone.
   ============================================================ */
function enterAnalysisMode(fromPly){
  const hist = liveGame.history();
  const targetPly = (fromPly===undefined) ? hist.length : fromPly;
  const g2 = new Chess();
  for(let i=0;i<targetPly;i++) g2.move(hist[i]);
  analysisGame = g2;
  S.analysisRedo = [];
  S.selectedSquare = null;
  clearUserAnnotations();
  S.analysisMode = true;
  updateAnalyzeBtn();
  beep(560,0.06,'sine',0.09);
  render();
}

function exitAnalysisMode(silent){
  const was = S.analysisMode;
  analysisGame = null;
  S.analysisRedo = [];
  S.selectedSquare = null;
  clearUserAnnotations();
  S.analysisMode = false;
  updateAnalyzeBtn();
  if(!silent && was){ beep(400,0.06,'sine',0.09); render(); }
}
