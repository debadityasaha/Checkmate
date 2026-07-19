/* ============================================================
   EVENT WIRING + INIT
   ============================================================ */
"use strict";

function wireModeTabs(){
  document.querySelectorAll('.mode-tab').forEach(tab=>{
    tab.onclick=()=>{
      document.querySelectorAll('.mode-tab').forEach(t=>t.classList.remove('active'));
      tab.classList.add('active');
      S.mode = tab.dataset.mode;
      resetToSetup();
    };
  });
}

function wireSetupPanels(){
  document.getElementById('startBotBtn').onclick=()=>{
    S.botDepth = parseInt(document.getElementById('botDifficulty').value,10);
    const colorChoice = document.getElementById('botColor').value;
    S.myColor = colorChoice==='random' ? (Math.random()<0.5?'w':'b') : colorChoice;
    setupClockFromPreset(document.getElementById('clockPreset').value);
    beginGame();
  };
  document.getElementById('startLocalBtn').onclick=()=>{
    S.localAutoFlip = document.getElementById('localFlip').value==='auto';
    setupClockFromPreset(document.getElementById('clockPresetLocal').value);
    S.myColor='w';
    beginGame();
  };
  document.getElementById('createRoomBtn').onclick = createRoom;
  document.getElementById('joinRoomBtn').onclick = joinRoom;
  document.getElementById('copyCodeBtn').onclick=()=>{
    navigator.clipboard.writeText(S.roomCode).catch(()=>{});
    const btn=document.getElementById('copyCodeBtn'); const old=btn.textContent; btn.textContent='Copied!'; setTimeout(()=>btn.textContent=old,1200);
  };
  document.getElementById('leaveRoomBtn').onclick = leaveRoom;
}

function wireGameTools(){
  document.getElementById('hintBtn').onclick = ()=>{
    const ag = activeGame();
    const blocked = S.analysisMode ? (!ag || ag.game_over()) : (!S.gameActive || liveGame.game_over());
    if(blocked) return;
    beep(500,0.06,'sine',0.09);
    const box = document.getElementById('hintBox');
    box.classList.add('show'); box.textContent = 'Thinking…';
    setTimeout(()=>{
      const top = getTopMoves(ag, Math.min(Math.max(S.botDepth+1,3),4), 1);
      if(!top.length) return;
      const reason = explainMove(top[0].move, top[0].score, ag);
      box.innerHTML = `<b>Best: ${top[0].move.from} → ${top[0].move.to}</b> — ${describeEval(top[0].score)}. It ${reason}`;
      const svg=document.getElementById('arrowLayer');
      drawArrow(svg, top[0].move.from, top[0].move.to, '#7cae7f', 0.95, 1.3);
      beep(700,0.08,'triangle',0.1);
    }, 30);
  };

  document.getElementById('resignBtn').onclick = resignGame;
  document.getElementById('drawBtn').onclick = offerDraw;

  // PGN/FEN always reflect the real, live game — never the sandbox.
  document.getElementById('pgnBtn').onclick=()=>{
    navigator.clipboard.writeText(liveGame.pgn()).catch(()=>{});
    flashBtn('pgnBtn');
  };
  document.getElementById('fenBtn').onclick=()=>{
    navigator.clipboard.writeText(liveGame.fen()).catch(()=>{});
    flashBtn('fenBtn');
  };

  document.getElementById('radarToggle').onchange=(e)=>{ S.radarOn=e.target.checked; render(); };
  document.getElementById('backBtn').onclick=goBack;
  document.getElementById('nextBtn').onclick=goNext;
  document.addEventListener('keydown',(e)=>{
    const tag=(document.activeElement && document.activeElement.tagName)||'';
    if(tag==='INPUT' || tag==='TEXTAREA') return;
    if(e.key==='ArrowLeft'){ e.preventDefault(); goBack(); }
    else if(e.key==='ArrowRight'){ e.preventDefault(); goNext(); }
  });

  document.getElementById('analyzeBtn').onclick=()=>{
    if(!S.gameActive && liveGame.history().length===0) return;
    if(S.analysisMode) exitAnalysisMode();
    else enterAnalysisMode();
  };

  document.getElementById('overNewBtn').onclick=()=>{ document.getElementById('overModal').classList.remove('show'); resetToSetup(); };
  document.getElementById('overReviewBtn').onclick=()=>{ document.getElementById('overModal').classList.remove('show'); enterAnalysisMode(); };
  document.getElementById('newGameBtn').onclick=()=>{ resetToSetup(); };
}

function flashBtn(id){
  const b=document.getElementById(id); const old=b.textContent; b.textContent='Copied!';
  setTimeout(()=>b.textContent=old,1000);
}

function wireTopBar(){
  document.getElementById('flipBtn').onclick=()=>{ S.boardFlipped=!S.boardFlipped; applyBoardOrientation(); render(); };
  document.getElementById('soundToggle').onclick=(e)=>{
    S.soundOn=!S.soundOn;
    e.target.textContent = S.soundOn?'🔊':'🔇';
    e.target.title = S.soundOn?'Sound on':'Sound off';
    if(S.soundOn) beep(500,0.06,'sine',0.09);
  };
  document.getElementById('themeToggle').title='Toggle light / dark theme';
  document.getElementById('themeToggle').onclick=(e)=>{
    S.appTheme = S.appTheme==='dark' ? 'light' : 'dark';
    document.body.classList.toggle('light', S.appTheme==='light');
    e.target.textContent = S.appTheme==='light' ? '☀' : '☾';
  };
  document.getElementById('boardColorBtn').onclick=(e)=>{
    e.stopPropagation();
    document.getElementById('swatchPopover').classList.toggle('show');
  };
  document.addEventListener('click',(e)=>{
    const pop=document.getElementById('swatchPopover');
    if(pop.classList.contains('show') && !e.target.closest('.icon-wrap')) pop.classList.remove('show');
  });
}

function init(){
  buildBoardDOM();
  wireModeTabs();
  wireSetupPanels();
  wireGameTools();
  wireTopBar();
  buildSwatches();
  ensureMyId();
  render();
}

init();
