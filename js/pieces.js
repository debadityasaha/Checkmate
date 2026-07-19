/* ============================================================
   PIECE ART — original Staunton-inspired SVG set + text fallback
   glyphs. Every piece shares a common "family" vocabulary — a
   flared double base, a thin collar ring, and a distinct finial —
   the same visual language real Staunton sets use to read as one
   coherent family across all six pieces.
   ============================================================ */
"use strict";

const PIECE_CHAR = {p:'♟',n:'♞',b:'♝',r:'♜',q:'♛',k:'♚'}; // used only for captured-piece tray

// Shared base + collar, appended to every piece so the set reads as one family.
const PIECE_BASE = `
    <ellipse class="base-shade" cx="22" cy="39.6" rx="13.6" ry="2"/>
    <rect class="fill edge" x="8.4" y="35.6" width="27.2" height="5.2" rx="2.2"/>
    <rect class="fill edge" x="11.8" y="31.6" width="20.4" height="3.4" rx="1.5"/>
    <ellipse class="edge" cx="22" cy="30.4" rx="9.6" ry="1.6" fill="none" stroke-width="1"/>`;

const PIECE_SVG = {
  p: `<svg viewBox="0 0 44 44">
    <circle class="fill edge" cx="22" cy="13" r="6.2"/>
    <rect class="fill edge" x="19.2" y="18.4" width="5.6" height="3" rx="1.2"/>
    <path class="fill edge" d="M14.2 33c-.4-8.6 3.2-13.6 7.8-13.6s8.2 5 7.8 13.6z"/>
    <ellipse class="shine" cx="19.4" cy="10.6" rx="2" ry="2.6"/>
    ${PIECE_BASE}
  </svg>`,

  r: `<svg viewBox="0 0 44 44">
    <rect class="fill edge" x="11.3" y="5.6" width="4.2" height="4.6"/>
    <rect class="fill edge" x="17.0" y="5.6" width="4.2" height="4.6"/>
    <rect class="fill edge" x="22.8" y="5.6" width="4.2" height="4.6"/>
    <rect class="fill edge" x="28.5" y="5.6" width="4.2" height="4.6"/>
    <rect class="fill edge" x="11.3" y="9.8" width="21.4" height="4.4" rx=".6"/>
    <path class="fill edge" d="M13.6 18.4h16.8l-1.4 12.4H15z"/>
    <ellipse class="shine" cx="17.5" cy="16" rx="2" ry="3.6"/>
    ${PIECE_BASE}
  </svg>`,

  n: `<svg viewBox="0 0 44 44">
    <path class="fill edge" d="M30.8 30.6c.2-6.7-1-12.4-4.7-16.5-2.9-3.2-6.9-5.1-11-4.7-2.2.2-3.9 1.7-3.9 3.4 0 1.9 1.9 2.6 3.7 2.2 1-.2 1.4-1 2.5-1 .9 0 1.2.7.7 1.5-1 1.6-3.7 2-3.9 4.3-.1 1.6 1.1 2.6 2.6 2.3 1.1-.2 1.6-1.2 2.6-1.6.9-.4 1.7 0 1.5 1-.3 1.6-2.1 2.2-2.1 4 0 1.2.9 1.9 2 1.9h1.9v3.2z"/>
    <circle cx="16.4" cy="16.8" r="1.05" fill="#00000055"/>
    <path class="edge" d="M13.3 15.2c1.6-.4 3.4.6 3.6 2.4" fill="none" stroke-linecap="round"/>
    <path class="edge" d="M16 11.6l1.4 1.6-1.9.6zM19.4 10.6l1.2 1.8-2 .3z" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <ellipse class="shine" cx="15" cy="14" rx="2.3" ry="3"/>
    ${PIECE_BASE}
  </svg>`,

  b: `<svg viewBox="0 0 44 44">
    <circle class="fill edge" cx="22" cy="6.4" r="2.1"/>
    <path class="fill edge" d="M22 9.4l2.6 3.4-2.6 2.6-2.6-2.6z"/>
    <path class="fill edge" d="M14 30.4c-1.9-8.3.7-16 8-19.6 7.3 3.6 9.9 11.3 8 19.6z"/>
    <path class="edge" d="M17 15.6l10 10.4" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    <ellipse class="shine" cx="18.5" cy="18" rx="2" ry="5.4"/>
    ${PIECE_BASE}
  </svg>`,

  q: `<svg viewBox="0 0 44 44">
    <circle class="fill edge" cx="22" cy="5.6" r="2.15"/>
    <circle class="fill edge" cx="12.6" cy="9.8" r="1.85"/>
    <circle class="fill edge" cx="31.4" cy="9.8" r="1.85"/>
    <circle class="fill edge" cx="17.3" cy="7.4" r="1.85"/>
    <circle class="fill edge" cx="26.7" cy="7.4" r="1.85"/>
    <path class="fill edge" d="M12.2 11.6h19.6l-1.2 4-17.2.2z"/>
    <path class="fill edge" d="M14.4 20.6h15.2l-1.7 9.4H16.1z"/>
    <ellipse class="shine" cx="17.5" cy="24" rx="1.8" ry="4.6"/>
    ${PIECE_BASE}
  </svg>`,

  k: `<svg viewBox="0 0 44 44">
    <rect class="fill edge" x="20.6" y="2" width="2.8" height="7.4" rx=".6"/>
    <rect class="fill edge" x="17.8" y="4.3" width="8.4" height="2.8" rx=".6"/>
    <circle class="fill edge" cx="22" cy="13" r="3.1"/>
    <path class="fill edge" d="M13.2 30.4c-1.9-8.2 1.3-15.7 8.8-17.4 7.5 1.7 10.7 9.2 8.8 17.4z"/>
    <path class="edge" d="M13.9 22.8h16.2" fill="none" stroke-linecap="round"/>
    <rect class="fill edge" x="13.6" y="23.6" width="16.8" height="2.6" rx="1" opacity=".9"/>
    <ellipse class="shine" cx="18" cy="19" rx="2" ry="5.6"/>
    ${PIECE_BASE}
  </svg>`
};

function pieceLabel(type, color){
  return (color==='w'?'White':'Black') + ' ' + pieceName(type);
}
