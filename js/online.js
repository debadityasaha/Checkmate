/* ============================================================
   ONLINE (async, via window.storage)
   ============================================================ */
"use strict";

async function ensureMyId(){
  try{
    const r = await window.storage.get('chess-my-id', false);
    S.myId = r.value;
  }catch(e){
    S.myId = 'p-'+Math.random().toString(36).slice(2,10);
    try{ await window.storage.set('chess-my-id', S.myId, false); }catch(e2){}
  }
}

function genCode(){
  const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s='';
  for(let i=0;i<5;i++) s+=chars[Math.floor(Math.random()*chars.length)];
  return s;
}

async function createRoom(){
  await ensureMyId();
  const name = document.getElementById('onlineName').value.trim()||'Player';
  const code = genCode();
  const state = {
    code, fen:new Chess().fen(), pgn:'', turn:'w',
    white:{id:S.myId,name}, black:null, status:'waiting',
    resigned:null, drawOffer:null, updatedAt:Date.now()
  };
  try{
    await window.storage.set('chess-room:'+code, JSON.stringify(state), true);
    S.roomCode=code; S.myColor='w';
    enterOnlineRoom(state);
  }catch(e){ alert('Could not create room. Try again.'); }
}

async function joinRoom(){
  await ensureMyId();
  const code = document.getElementById('joinCodeInput').value.trim().toUpperCase();
  const name = document.getElementById('onlineName').value.trim()||'Player';
  if(!code) return;
  try{
    const r = await window.storage.get('chess-room:'+code, true);
    const state = JSON.parse(r.value);
    if(state.black && state.black.id!==S.myId && state.white.id!==S.myId){
      alert('That room already has two players.'); return;
    }
    if(!state.black && state.white.id!==S.myId){
      state.black={id:S.myId,name}; state.status='active'; state.updatedAt=Date.now();
      await window.storage.set('chess-room:'+code, JSON.stringify(state), true);
      S.myColor='b';
    } else if(state.white.id===S.myId){
      S.myColor='w';
    } else {
      S.myColor='b';
    }
    S.roomCode=code;
    enterOnlineRoom(state);
  }catch(e){ alert('Room not found.'); }
}

function enterOnlineRoom(state){
  document.getElementById('onlinePreJoin').style.display='none';
  document.getElementById('onlineInRoom').style.display='block';
  document.getElementById('roomCodeDisplay').textContent = state.code;
  syncFromRoomState(state);
  S.gameActive = state.status==='active';
  document.getElementById('gameTools').style.display='flex';
  document.getElementById('gameTools').style.flexDirection='column';
  document.getElementById('gameTools').style.gap='14px';
  S.boardFlipped = S.myColor==='b';
  applyBoardOrientation();
  document.getElementById('topName').textContent = S.myColor==='w' ? (state.black?state.black.name:'Waiting…') : state.white.name;
  document.getElementById('bottomName').textContent = S.myColor==='w' ? state.white.name : (state.black?state.black.name:'You');
  render();
  if(S.roomPollTimer) clearInterval(S.roomPollTimer);
  S.roomPollTimer = setInterval(pollRoom, 2500);
}

function syncFromRoomState(state){
  if(state.pgn){ try{ liveGame.load_pgn(state.pgn); }catch(e){ liveGame.load(state.fen); } }
  else liveGame.reset();
  S.lastSeenUpdate = state.updatedAt;
  const statusText = document.getElementById('onlineStatusText');
  if(state.status==='waiting') statusText.textContent='Waiting for opponent to join…';
  else if(state.resigned) statusText.textContent=(state.resigned==='w'?'White':'Black')+' resigned.';
  else if(state.drawOffer && state.drawOffer!==S.myColor) statusText.textContent='Opponent offered a draw.';
  else statusText.textContent = liveGame.turn()===S.myColor ? 'Your move.' : "Waiting on opponent's move.";
}

async function pollRoom(){
  if(!S.roomCode) return;
  try{
    const r = await window.storage.get('chess-room:'+S.roomCode, true);
    const state = JSON.parse(r.value);
    if(state.updatedAt !== S.lastSeenUpdate){
      syncFromRoomState(state);
      S.gameActive = state.status==='active' && !state.resigned && !liveGame.game_over();
      document.getElementById('topName').textContent = S.myColor==='w' ? (state.black?state.black.name:'Waiting…') : state.white.name;
      document.getElementById('bottomName').textContent = S.myColor==='w' ? state.white.name : (state.black?state.black.name:'You');
      render();
      if(state.resigned || liveGame.game_over()){
        showOver(liveGame.game_over()? (liveGame.in_checkmate()?((liveGame.turn()==='w'?'Black':'White')+' wins'):'Draw') : ((state.resigned==='w'?'Black':'White')+' wins'),
                  state.resigned? 'Opponent resigned.' : 'Game over.');
        clearInterval(S.roomPollTimer);
      }
    }
  }catch(e){/* room may not exist yet */}
}

async function syncOnlineIfNeeded(){
  if(S.mode!=='online' || !S.roomCode) return;
  try{
    const r = await window.storage.get('chess-room:'+S.roomCode, true);
    const state = JSON.parse(r.value);
    state.fen = liveGame.fen(); state.pgn = liveGame.pgn(); state.turn = liveGame.turn();
    state.updatedAt = Date.now();
    if(liveGame.game_over()) state.status='finished';
    await window.storage.set('chess-room:'+S.roomCode, JSON.stringify(state), true);
    S.lastSeenUpdate = state.updatedAt;
  }catch(e){}
}

function leaveRoom(){
  if(S.roomPollTimer) clearInterval(S.roomPollTimer);
  S.roomCode=null; S.gameActive=false;
  document.getElementById('onlinePreJoin').style.display='block';
  document.getElementById('onlineInRoom').style.display='none';
  resetToSetup();
}

async function resignGame(){
  if(!S.gameActive) return;
  if(S.mode==='online' && S.roomCode){
    try{
      const r = await window.storage.get('chess-room:'+S.roomCode, true);
      const state = JSON.parse(r.value);
      state.resigned = S.myColor; state.status='finished'; state.updatedAt=Date.now();
      await window.storage.set('chess-room:'+S.roomCode, JSON.stringify(state), true);
    }catch(e){}
    S.gameActive=false;
    showOver((S.myColor==='w'?'Black':'White')+' wins', 'You resigned.');
    return;
  }
  S.gameActive=false;
  const winner = S.mode==='bot' ? (S.myColor==='w'?'Black (bot)':'White (bot)') : (liveGame.turn()==='w'?'Black':'White');
  showOver(winner+' wins', 'Resignation.');
}

async function offerDraw(){
  if(!S.gameActive) return;
  if(S.mode==='online' && S.roomCode){
    try{
      const r = await window.storage.get('chess-room:'+S.roomCode, true);
      const state = JSON.parse(r.value);
      if(state.drawOffer && state.drawOffer!==S.myColor){
        state.status='finished'; state.updatedAt=Date.now();
        await window.storage.set('chess-room:'+S.roomCode, JSON.stringify(state), true);
        S.gameActive=false; showOver('Draw','Draw agreed.'); return;
      }
      state.drawOffer=S.myColor; state.updatedAt=Date.now();
      await window.storage.set('chess-room:'+S.roomCode, JSON.stringify(state), true);
      alert('Draw offer sent.');
    }catch(e){}
    return;
  }
  if(S.mode==='bot'){
    // simple heuristic: bot accepts if material is roughly even
    const ev = evaluate(liveGame);
    if(Math.abs(ev)<150){ S.gameActive=false; showOver('Draw','The bot accepted your draw offer.'); }
    else alert('The bot declines your draw offer.');
  } else {
    if(confirm('Does the other player agree to a draw?')){ S.gameActive=false; showOver('Draw','Draw agreed.'); }
  }
}
