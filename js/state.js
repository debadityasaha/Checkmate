/* ============================================================
   STATE — single source of truth, shared across modules

   Two independent chess.js instances:
     liveGame     — the real game (bot / local / online). Clocks, PGN,
                    move history, online sync, move-quality stats and
                    achievements are only ever touched via liveGame.
     analysisGame — a throwaway sandbox created when Analysis Mode is
                    entered. Freely explorable (back/forward/branch/
                    play any move) and discarded on exit. liveGame is
                    never read from or written to while exploring it.
   ============================================================ */
"use strict";

let liveGame = new Chess();
let analysisGame = null;      // only non-null while S.analysisMode is true
const files = ['a','b','c','d','e','f','g','h'];

const S = {
  mode: 'bot',                 // bot | local | online
  myColor: 'w',                // color the human at this device plays (bot/online)
  botDepth: 2,
  boardFlipped: false,
  localAutoFlip: true,
  gameActive: false,
  clocks: {w:0,b:0,inc:0,enabled:false},
  clockTimer: null,
  radarOn: true,
  soundOn: true,
  analysisMode: false,         // true while exploring the analysisGame sandbox
  analysisRedo: [],            // moves undone in the sandbox, replayable with "forward"
  userArrows: [],              // right-click-drawn arrows, sandbox-only, {from,to,key}
  userHighlights: new Set(),   // right-click-highlighted squares, sandbox-only
  selectedSquare: null,
  pendingPromotion: null,      // {from,to,inAnalysis}
  moveQualities: [],           // per live ply: {cls,label}
  appTheme: 'dark',
  predictionCache: new Map(),  // fen -> guessed move list, shared by live & sandbox positions

  // Online
  myId: null,
  roomCode: null,
  roomPollTimer: null,
  lastSeenUpdate: 0
};

function squareName(row,col){ // row0 = rank8 (top) in unflipped orientation
  return files[col] + (8-row);
}

// Rendering must always read through this: the sandbox while analyzing, the
// real game otherwise. Nothing else decides what's on screen.
function activeGame(){
  return S.analysisMode ? analysisGame : liveGame;
}
