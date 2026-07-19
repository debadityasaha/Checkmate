/* ============================================================
   SOUND
   ============================================================ */
"use strict";

let actx=null;
function ensureAudio(){
  if(!actx){
    actx = new (window.AudioContext||window.webkitAudioContext)();
  }
  if(actx.state==='suspended'){
    actx.resume().catch(()=>{});
  }
}
// Most browsers (and sandboxed iframes especially) create AudioContext in a
// "suspended" state until a real user gesture explicitly resumes it. Unlock
// on the very first tap/click anywhere so later sounds aren't silently dropped.
['pointerdown','click','keydown'].forEach(evt=>{
  document.addEventListener(evt, function unlock(){ ensureAudio(); }, {passive:true});
});
function beep(freq,dur,type='sine',vol=0.06){
  if(!S.soundOn) return;
  ensureAudio();
  if(actx.state!=='running') return; // couldn't unlock yet — avoid throwing
  const o=actx.createOscillator(), g=actx.createGain();
  o.type=type; o.frequency.value=freq; g.gain.value=vol;
  o.connect(g); g.connect(actx.destination);
  o.start(); g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime+dur);
  o.stop(actx.currentTime+dur);
}
function playSoundFor(moveObj, isGameOver, gRef){
  if(isGameOver){ beep(200,0.5,'sawtooth',0.14); return; }
  if(moveObj.flags && (moveObj.flags.indexOf('c')>-1||moveObj.flags.indexOf('e')>-1)) beep(180,0.12,'square',0.14);
  else beep(420,0.09,'sine',0.1);
  if(gRef && gRef.in_check()) setTimeout(()=>beep(660,0.15,'triangle',0.12),90);
}
