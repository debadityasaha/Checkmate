/* ============================================================
   CLOCKS
   ============================================================ */
"use strict";

function fmtClock(s){
  s=Math.max(0,Math.round(s));
  const m=Math.floor(s/60), sec=s%60;
  return m+':'+String(sec).padStart(2,'0');
}
function renderClocks(){
  const bottomColor = S.boardFlipped?'b':'w';
  const topColor = bottomColor==='w'?'b':'w';
  const bEl=document.getElementById('bottomClock'), tEl=document.getElementById('topClock');
  if(!S.clocks.enabled){ bEl.textContent='--:--'; tEl.textContent='--:--'; bEl.className='clock'; tEl.className='clock'; return; }
  bEl.textContent=fmtClock(S.clocks[bottomColor]); tEl.textContent=fmtClock(S.clocks[topColor]);
  bEl.className='clock'+(liveGame.turn()===bottomColor?' active':'')+(S.clocks[bottomColor]<20?' low':'');
  tEl.className='clock'+(liveGame.turn()===topColor?' active':'')+(S.clocks[topColor]<20?' low':'');
}
function startClockTimer(){
  if(S.clockTimer) clearInterval(S.clockTimer);
  if(!S.clocks.enabled) return;
  S.clockTimer=setInterval(()=>{
    if(!S.gameActive || liveGame.game_over()) return;
    const c=liveGame.turn();
    S.clocks[c]=Math.max(0,S.clocks[c]-0.2);
    if(S.clocks[c]<=0){
      S.gameActive=false;
      showOver((c==='w'?'Black':'White')+' wins on time', (c==='w'?'White':'Black')+' ran out of the clock.');
      clearInterval(S.clockTimer);
    }
    renderClocks();
  },200);
}
function handleClockOnMove(){
  if(!S.clocks.enabled) return;
  const justMoved = liveGame.turn()==='w'?'b':'w';
  S.clocks[justMoved]+=S.clocks.inc;
  renderClocks();
}
function setupClockFromPreset(val){
  if(val==='0'){ S.clocks={w:0,b:0,inc:0,enabled:false}; return; }
  const [secs,inc]=val.split(',').map(Number);
  S.clocks={w:secs,b:secs,inc:inc,enabled:true};
}
