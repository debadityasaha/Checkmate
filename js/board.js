/* ============================================================
   BOARD RENDER
   ============================================================ */
"use strict";

const boardEl = document.getElementById('board');
const squareEls = {}; // square name -> element, built once so render/highlight avoid repeated querySelector calls

function buildBoardDOM(){
  boardEl.innerHTML = '';
  boardEl.setAttribute('role','grid');
  boardEl.setAttribute('aria-label','Chess board');
  for(let r=0;r<8;r++){
    for(let c=0;c<8;c++){
      const sq = document.createElement('div');
      const light = (r+c)%2===0;
      const name = squareName(r,c);
      sq.className = 'sq ' + (light?'light':'dark');
      sq.dataset.square = name;
      sq.setAttribute('role','gridcell');
      sq.setAttribute('aria-label', name);
      if(c===0){
        const coord=document.createElement('span');
        coord.className='coord';coord.textContent=8-r;sq.appendChild(coord);
      }
      if(r===7){
        const coord=document.createElement('span');
        coord.className='coord rank';coord.textContent=files[c];sq.appendChild(coord);
      }
      boardEl.appendChild(sq);
      squareEls[name] = sq;
    }
  }
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('class','overlay');
  svg.setAttribute('viewBox','0 0 800 800');
  svg.id='arrowLayer';
  boardEl.appendChild(svg);
}

function squareCenterPct(square){
  // #board.flipped rotates the whole board (including this SVG, its child)
  // 180deg via CSS, so the visual mirroring already happens for free — these
  // coordinates must stay in raw, unflipped board-local space or they'd be
  // mirrored twice and land on the wrong square once flipped.
  const col = files.indexOf(square[0]);
  const row = 8-parseInt(square[1]);
  return {x:(col+0.5)*12.5, y:(row+0.5)*12.5};
}

function drawArrow(svg, from, to, color, opacity, widthScale){
  const a = squareCenterPct(from), b = squareCenterPct(to);
  const dx=b.x-a.x, dy=b.y-a.y, len=Math.hypot(dx,dy)||1;
  const ux=dx/len, uy=dy/len;
  const shrink = 14;
  const sx=a.x+ux*shrink*0.4, sy=a.y+uy*shrink*0.4;
  const ex=b.x-ux*shrink, ey=b.y-uy*shrink;
  const w = 5*widthScale;
  const marker = document.createElementNS(svg.namespaceURI,'polygon');
  const perp = {x:-uy,y:ux};
  const tipx=ex+ux*10*widthScale, tipy=ey+uy*10*widthScale;
  const p1x=ex+perp.x*7*widthScale, p1y=ey+perp.y*7*widthScale;
  const p2x=ex-perp.x*7*widthScale, p2y=ey-perp.y*7*widthScale;
  marker.setAttribute('points', `${tipx*8},${tipy*8} ${p1x*8},${p1y*8} ${p2x*8},${p2y*8}`);
  marker.setAttribute('fill',color); marker.setAttribute('opacity',opacity);
  const line = document.createElementNS(svg.namespaceURI,'line');
  line.setAttribute('x1',sx*8);line.setAttribute('y1',sy*8);
  line.setAttribute('x2',ex*8);line.setAttribute('y2',ey*8);
  line.setAttribute('stroke',color);line.setAttribute('stroke-width',w*8/10);
  line.setAttribute('stroke-linecap','round');line.setAttribute('opacity',opacity);
  svg.appendChild(line); svg.appendChild(marker);
}

function clearArrows(){
  const svg = document.getElementById('arrowLayer');
  if(svg) svg.innerHTML='';
}

/* ============================================================
   MOVE ANIMATION — FLIP-style: the game state is already updated
   by the time this runs, but the DOM (still showing the pre-move
   frame) isn't rebuilt until the animation finishes. Pieces live
   inside squares which live inside the (possibly CSS-rotated)
   #board, so a plain, unflipped translate-by-N-squares is enough —
   the container's own rotation mirrors it automatically. See
   squareCenterPct above for the same reasoning applied to arrows.
   ============================================================ */
const MOVE_MS = 190; // keep in sync with --move-dur in styles.css

function squareDelta(from, to){
  const c1=files.indexOf(from[0]), r1=8-parseInt(from[1]);
  const c2=files.indexOf(to[0]), r2=8-parseInt(to[1]);
  return {dCol:c2-c1, dRow:r2-r1};
}

function slidePiece(pieceEl, from, to, onDone){
  if(!pieceEl){ onDone(); return; }
  const {dCol,dRow} = squareDelta(from,to);
  const rot = S.boardFlipped ? ' rotate(180deg)' : '';
  pieceEl.classList.add('sliding');
  pieceEl.style.zIndex = 40;
  // force layout so the browser registers the start position before we move it
  void pieceEl.offsetWidth;
  pieceEl.style.transform = `translate(${dCol*100}%, ${dRow*100}%)${rot}`;
  let done=false;
  const finish=()=>{ if(done) return; done=true; pieceEl.removeEventListener('transitionend',finish); onDone(); };
  pieceEl.addEventListener('transitionend', finish);
  setTimeout(finish, MOVE_MS+80); // fallback in case transitionend never fires
}

function fadeCapture(pieceEl){
  if(pieceEl) pieceEl.classList.add('capturing');
}

// Animates a just-applied move (game state already updated) then calls
// onDone, where the caller should do a normal full render() to finalize.
function animateMove(moveObj, onDone){
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fromEl = squareEls[moveObj.from] && squareEls[moveObj.from].querySelector('.piece');
  if(!fromEl || reduced){ onDone(); return; }

  const capturedEl = squareEls[moveObj.to] && squareEls[moveObj.to].querySelector('.piece');
  if(capturedEl && capturedEl!==fromEl) fadeCapture(capturedEl);
  if(moveObj.flags && moveObj.flags.indexOf('e')>-1){ // en passant: captured pawn isn't on the `to` square
    const epSquare = moveObj.to[0] + moveObj.from[1];
    fadeCapture(squareEls[epSquare] && squareEls[epSquare].querySelector('.piece'));
  }

  let pending = 1;
  const settle = ()=>{ pending--; if(pending<=0) onDone(); };
  slidePiece(fromEl, moveObj.from, moveObj.to, settle);

  if(moveObj.flags && (moveObj.flags.indexOf('k')>-1 || moveObj.flags.indexOf('q')>-1)){
    const rank = moveObj.color==='w' ? '1' : '8';
    const kingside = moveObj.flags.indexOf('k')>-1;
    const rFrom = (kingside?'h':'a')+rank, rTo = (kingside?'f':'d')+rank;
    const rookEl = squareEls[rFrom] && squareEls[rFrom].querySelector('.piece');
    if(rookEl){ pending++; slidePiece(rookEl, rFrom, rTo, settle); }
  }
}

function pulsePromotion(square){
  const el = squareEls[square] && squareEls[square].querySelector('.piece');
  if(!el) return;
  el.classList.add('promo-pop');
  setTimeout(()=>el.classList.remove('promo-pop'), 420);
}

/* ---- Drag-and-snap: pixel-accurate, used while a drag is in flight ---- */
function snapDragTo(el, targetSquare, onDone){
  const targetEl = squareEls[targetSquare];
  if(!el || !targetEl){ onDone(); return; }
  const r = targetEl.getBoundingClientRect();
  const left = r.left + r.width/2 - el.offsetWidth/2;
  const top = r.top + r.height/2 - el.offsetHeight/2;
  el.classList.add('snap');
  void el.offsetWidth;
  el.style.left = left+'px';
  el.style.top = top+'px';
  let done=false;
  const finish=()=>{ if(done) return; done=true; el.removeEventListener('transitionend',finish); onDone(); };
  el.addEventListener('transitionend', finish);
  setTimeout(finish, 140);
}
function clearDragStyles(el){
  if(!el) return;
  el.classList.remove('dragging','snap');
  el.style.width=''; el.style.height=''; el.style.left=''; el.style.top=''; el.style.zIndex='';
}

// Right-click annotations — Analysis Mode only, purely visual, never touch
// either game object. Toggling the same square/arrow again removes it.
function toggleUserHighlight(square){
  if(S.userHighlights.has(square)) S.userHighlights.delete(square);
  else S.userHighlights.add(square);
}
function toggleUserArrow(from,to){
  const key = from+'-'+to;
  const idx = S.userArrows.findIndex(a=>a.key===key);
  if(idx>-1) S.userArrows.splice(idx,1);
  else S.userArrows.push({from,to,key});
}
function clearUserAnnotations(){
  S.userArrows = [];
  S.userHighlights = new Set();
}
function renderAnnotations(){
  S.userHighlights.forEach(sq=>{
    const el = squareEls[sq];
    if(el) el.classList.add('hl');
  });
  const svg = document.getElementById('arrowLayer');
  S.userArrows.forEach(a=> drawArrow(svg, a.from, a.to, '#3f8fd1', 0.85, 1));
}

// Paints the selection ring + legal-move markers for `square` against the live game.
// Shared by render() (selection persists across a live re-render) and direct click handling.
function paintSelection(square){
  Object.values(squareEls).forEach(sqEl=>{
    sqEl.classList.remove('selected');
    const dot=sqEl.querySelector('.dot'); if(dot) dot.remove();
    const ring=sqEl.querySelector('.ring'); if(ring) ring.remove();
  });
  const el = squareEls[square];
  if(!el) return;
  el.classList.add('selected');
  const legal = activeGame().moves({square:square, verbose:true});
  legal.forEach(m=>{
    const dEl = squareEls[m.to];
    if(!dEl) return;
    const marker=document.createElement('div');
    marker.className=(m.flags.indexOf('c')>-1||m.flags.indexOf('e')>-1)?'ring':'dot';
    dEl.appendChild(marker);
  });
}

function render(){
  const dGame = activeGame();
  const board = dGame.board();
  clearArrows();
  Object.values(squareEls).forEach(sqEl=>{
    sqEl.classList.remove('last-from','last-to','selected','check','hl');
    const existing = sqEl.querySelector('.piece'); if(existing) existing.remove();
    const dot = sqEl.querySelector('.dot'); if(dot) dot.remove();
    const ring = sqEl.querySelector('.ring'); if(ring) ring.remove();
  });
  for(let r=0;r<8;r++){
    for(let c=0;c<8;c++){
      const p = board[r][c];
      if(!p) continue;
      const square = squareName(r,c);
      const sqEl = squareEls[square];
      const pieceEl = document.createElement('div');
      pieceEl.className = 'piece ' + p.color;
      pieceEl.innerHTML = PIECE_SVG[p.type];
      pieceEl.dataset.square = square;
      pieceEl.setAttribute('aria-hidden','true');
      sqEl.appendChild(pieceEl);
      sqEl.setAttribute('aria-label', square + ': ' + pieceLabel(p.type, p.color));
    }
  }
  for(let r=0;r<8;r++){
    for(let c=0;c<8;c++){
      if(!board[r][c]){
        const square = squareName(r,c);
        squareEls[square].setAttribute('aria-label', square + ': empty');
      }
    }
  }
  // last move highlight
  const hist = dGame.history({verbose:true});
  if(hist.length){
    const last = hist[hist.length-1];
    const f = squareEls[last.from];
    const t = squareEls[last.to];
    if(f) f.classList.add('last-from');
    if(t) t.classList.add('last-to');
  }
  // check highlight
  if(dGame.in_check()){
    const board2=dGame.board();
    for(let r=0;r<8;r++)for(let c=0;c<8;c++){
      const p=board2[r][c];
      if(p && p.type==='k' && p.color===dGame.turn()){
        const el = squareEls[squareName(r,c)];
        if(el) el.classList.add('check');
      }
    }
  }
  if(S.selectedSquare){
    paintSelection(S.selectedSquare);
  }
  if(S.analysisMode) renderAnnotations();
  updateCaptured();
  updateStatusLine();
  updateEvalBar();
  updateMoveList();
  updateOpeningName();
  updatePredictions();
  updateNavButtons();
  renderClocks();
}

function applyBoardOrientation(){
  boardEl.classList.toggle('flipped', S.boardFlipped);
}
