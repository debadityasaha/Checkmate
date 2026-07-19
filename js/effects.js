/* ============================================================
   CONFETTI
   ============================================================ */
"use strict";

function launchConfetti(){
  const canvas=document.getElementById('confetti-canvas');
  canvas.width=innerWidth; canvas.height=innerHeight;
  const ctx=canvas.getContext('2d');
  const colors=['#c9a15a','#7cae7f','#ece2cb','#4fb0c9','#c05c46'];
  let parts=Array.from({length:120},()=>({
    x:Math.random()*canvas.width, y:-20-Math.random()*canvas.height*0.4,
    vx:(Math.random()-0.5)*3, vy:2+Math.random()*3.5,
    size:4+Math.random()*5, color:colors[Math.floor(Math.random()*colors.length)],
    rot:Math.random()*360, vr:(Math.random()-0.5)*10
  }));
  let frames=0;
  function tick(){
    frames++;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    parts.forEach(p=>{
      p.x+=p.vx; p.y+=p.vy; p.rot+=p.vr;
      ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.rot*Math.PI/180);
      ctx.fillStyle=p.color; ctx.fillRect(-p.size/2,-p.size/2,p.size,p.size*0.6);
      ctx.restore();
    });
    if(frames<170) requestAnimationFrame(tick); else ctx.clearRect(0,0,canvas.width,canvas.height);
  }
  tick();
}

/* ============================================================
   BOARD COLOR SWATCHES
   ============================================================ */
const BOARD_THEMES = [
  {name:'Walnut', light:'#e8d3a9', dark:'#7a4a26'},
  {name:'Brown',  light:'#ecdec2', dark:'#a97a52'},
  {name:'Green',  light:'#eeead2', dark:'#6f9152'},
  {name:'Blue',   light:'#dfe6ea', dark:'#4c7699'},
  {name:'Marble', light:'#f0eee8', dark:'#5b6672', marble:true},
  {name:'Dark',   light:'#585d66', dark:'#26282d'},
];
let boardThemeIndex = 0;
function buildSwatches(){
  const pop = document.getElementById('swatchPopover');
  pop.innerHTML='';
  BOARD_THEMES.forEach((t,i)=>{
    const sw=document.createElement('div');
    sw.className='swatch'+(i===boardThemeIndex?' active':'');
    sw.style.background = `linear-gradient(135deg, ${t.light} 50%, ${t.dark} 50%)`;
    sw.title=t.name;
    sw.setAttribute('role','button');
    sw.setAttribute('aria-label','Board theme: '+t.name);
    sw.tabIndex=0;
    sw.onclick=(e)=>{
      e.stopPropagation();
      document.body.style.setProperty('--cream', t.light);
      document.body.style.setProperty('--forest', t.dark);
      document.body.classList.toggle('theme-marble', !!t.marble);
      boardThemeIndex=i;
      pop.querySelectorAll('.swatch').forEach(s=>s.classList.remove('active'));
      sw.classList.add('active');
      beep(480,0.05,'sine',0.08);
    };
    pop.appendChild(sw);
  });
}
