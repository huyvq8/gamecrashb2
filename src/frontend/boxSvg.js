/**
 * SVG crate generator — dùng chung cho runtime (prefix theo cửa) và script gen file tĩnh (prefix = boxArtId).
 */

import { normalizeForArt } from './boxVisual.js';

const HULL = {
  kim: { x: 12, y: 40, w: 76, h: 56, rx: 5, ry: 5, skew: -4 },
  thuy: { x: 9, y: 38, w: 82, h: 58, rx: 20, ry: 22, skew: 0 },
  hoa: { x: 11, y: 39, w: 78, h: 57, rx: 9, ry: 7, skew: 2 },
  moc: { x: 10, y: 38, w: 80, h: 58, rx: 16, ry: 18, skew: -1.5 },
  tho: { x: 14, y: 42, w: 72, h: 54, rx: 4, ry: 4, skew: 0 }
};

const E_PAL = {
  kim: { hull0: '#52525b', hull1: '#0c0c0f', lid0: '#e4e4e7', lid1: '#3f3f46', stroke: 'rgba(226,232,240,0.45)' },
  thuy: { hull0: '#115e59', hull1: '#042f2e', lid0: '#5eead4', lid1: '#0f766e', stroke: 'rgba(45,212,191,0.5)' },
  hoa: { hull0: '#9a3412', hull1: '#1c0a0a', lid0: '#fde68a', lid1: '#c2410c', stroke: 'rgba(251,146,60,0.55)' },
  moc: { hull0: '#3f6212', hull1: '#052e16', lid0: '#bef264', lid1: '#365314', stroke: 'rgba(163,230,53,0.42)' },
  tho: { hull0: '#57534e', hull1: '#1c1917', lid0: '#d6d3d1', lid1: '#44403c', stroke: 'rgba(168,162,158,0.5)' }
};

const F_PAL = {
  void: { force: 'rgba(192,132,252,0.85)', force2: 'rgba(236,72,153,0.55)' },
  air: { force: 'rgba(186,230,253,0.75)', force2: 'rgba(255,255,255,0.45)' },
  storm: { force: 'rgba(250,204,21,0.9)', force2: 'rgba(96,165,250,0.75)' },
  tide: { force: 'rgba(56,189,248,0.7)', force2: 'rgba(14,165,233,0.5)' }
};

const EM_PAL = {
  greed: { core0: '#fef08a', core1: '#a16207' },
  mystery: { core0: '#cbd5e1', core1: '#1e293b' },
  risk: { core0: '#fecaca', core1: '#991b1b' },
  jackpot: { core0: '#a5f3fc', core1: '#5b21b6' },
  calm: { core0: '#f1f5f9', core1: '#475569' },
  fear: { core0: '#e9d5ff', core1: '#4c1d95' },
  hope: { core0: '#fef9c3', core1: '#22c55e' },
  rage: { core0: '#fca5a5', core1: '#7f1d1d' },
  envy: { core0: '#86efac', core1: '#14532d' },
  despair: { core0: '#94a3b8', core1: '#0f172a' }
};

function lidFor(h) {
  return {
    x: h.x + 2,
    y: 13,
    w: h.w - 4,
    h: 24,
    rx: Math.min(h.rx + 4, 16),
    ry: Math.min(h.ry + 2, 12)
  };
}

/** Vòng lực (tứ đại): hình học khác nhau để phân biệt rõ cả khi dùng ảnh SVG tĩnh. */
function forceRingGroup(force, pal) {
  const c1 = pal.force;
  const c2 = pal.force2;
  switch (force) {
    case 'air':
      return `<g class="crate-force-ring">
    <ellipse cx="50" cy="57" rx="48" ry="54" fill="none" stroke="${c1}" stroke-width="0.42" stroke-dasharray="16 26" opacity="0.36"/>
    <ellipse cx="50" cy="57" rx="35" ry="41" fill="none" stroke="${c2}" stroke-width="0.32" stroke-dasharray="22 30" opacity="0.26"/>
  </g>`;
    case 'storm':
      return `<g class="crate-force-ring">
    <ellipse cx="50" cy="57" rx="42" ry="49" fill="none" stroke="${c1}" stroke-width="1.2" stroke-dasharray="2 4" opacity="0.78"/>
    <ellipse cx="50" cy="57" rx="46" ry="53" fill="none" stroke="${c2}" stroke-width="0.55" stroke-dasharray="10 5 2 5" opacity="0.58"/>
  </g>`;
    case 'tide':
      return `<g class="crate-force-ring">
    <ellipse cx="50" cy="57" rx="40" ry="47" fill="none" stroke="${c1}" stroke-width="0.55" stroke-dasharray="1 12" opacity="0.4"/>
    <ellipse cx="50" cy="57" rx="45" ry="52" fill="none" stroke="${c2}" stroke-width="0.58" stroke-dasharray="18 5 4 5" opacity="0.34"/>
  </g>`;
    case 'void':
    default:
      return `<g class="crate-force-ring">
    <ellipse cx="50" cy="57" rx="44" ry="51" fill="none" stroke="${c1}" stroke-width="0.7" stroke-dasharray="4 8" opacity="0.5"/>
    <ellipse cx="50" cy="57" rx="39" ry="46" fill="none" stroke="${c2}" stroke-width="0.45" stroke-dasharray="2 11" opacity="0.42"/>
  </g>`;
  }
}

function resolvePalette(element, force, emotion) {
  const e = E_PAL[element];
  const f = F_PAL[force];
  const m = EM_PAL[emotion];
  return {
    hull0: e.hull0,
    hull1: e.hull1,
    lid0: e.lid0,
    lid1: e.lid1,
    stroke: e.stroke,
    force: f.force,
    force2: f.force2,
    core0: m.core0,
    core1: m.core1
  };
}

function coreGlyph(emotion, id, pal) {
  const gOpen = `<g class="crate-core-inner">`;
  const gClose = `</g>`;
  const fill = `url(#${id}-core)`;
  switch (emotion) {
    case 'greed':
      return `${gOpen}<polygon points="0,-11 8,0 0,11 -8,0" fill="${fill}" stroke="rgba(250,204,21,0.6)" stroke-width="0.5"/>${gClose}`;
    case 'mystery':
      return `${gOpen}<circle cx="0" cy="0" r="10" fill="${fill}" filter="url(#${id}-blur)" opacity="0.92"/>${gClose}`;
    case 'risk':
      return `${gOpen}<path d="M-9,-6 L2,-8 L9,2 L-2,8 L-9,0 Z" fill="${fill}" stroke="rgba(248,113,113,0.7)" stroke-width="0.45"/><path d="M2,-8 L9,2 L-2,8" fill="none" stroke="rgba(0,0,0,0.35)" stroke-width="0.35"/>${gClose}`;
    case 'jackpot':
      return `${gOpen}<polygon points="0,-12 10,-4 10,6 0,12 -10,6 -10,-4" fill="${fill}" stroke="rgba(165,243,252,0.65)" stroke-width="0.5"/><polygon points="0,-7 5,-2 5,4 0,7 -5,4 -5,-2" fill="rgba(255,255,255,0.2)" stroke="none"/>${gClose}`;
    case 'calm':
      return `${gOpen}<circle cx="0" cy="0" r="9" fill="${fill}" stroke="rgba(148,163,184,0.4)" stroke-width="0.4"/>${gClose}`;
    case 'fear':
      return `${gOpen}<circle cx="0" cy="0" r="6" fill="${fill}" stroke="rgba(167,139,250,0.8)" stroke-width="0.55"/><circle cx="0" cy="0" r="11" fill="none" stroke="rgba(167,139,250,0.35)" stroke-width="0.4" stroke-dasharray="2 3"/>${gClose}`;
    case 'hope':
      return `${gOpen}<path d="M0,-12 L9,8 L0,4 L-9,8 Z" fill="${fill}" stroke="rgba(34,197,94,0.45)" stroke-width="0.45"/><circle cx="0" cy="-4" r="3" fill="rgba(255,255,255,0.35)"/>${gClose}`;
    case 'rage':
      return `${gOpen}<polygon points="0,-12 3,-4 11,-4 5,2 8,11 0,6 -8,11 -5,2 -11,-4 -3,-4" fill="${fill}" stroke="rgba(127,29,29,0.6)" stroke-width="0.45"/>${gClose}`;
    case 'envy':
      return `${gOpen}<ellipse cx="-5" cy="0" rx="6" ry="9" fill="${fill}" opacity="0.9"/><ellipse cx="5" cy="0" rx="6" ry="9" fill="${fill}" opacity="0.9"/><line x1="0" y1="-10" x2="0" y2="10" stroke="rgba(20,83,45,0.5)" stroke-width="0.5"/>${gClose}`;
    case 'despair':
      return `${gOpen}<path d="M-10,2 A10,10 0 0,1 10,2" fill="none" stroke="${pal.core0}" stroke-width="2.2" stroke-linecap="round" opacity="0.88"/><path d="M-6,5 L6,-3" stroke="${pal.core1}" stroke-width="0.65" stroke-linecap="round"/>${gClose}`;
    default:
      return `${gOpen}<circle cx="0" cy="0" r="8" fill="${fill}"/>${gClose}`;
  }
}

/**
 * @param {string} idPrefix — unique trong một tài liệu SVG (vd: boxArtId hoặc bx0)
 * @param {{ element: string, force: string, emotion: string, rarity: number }} v
 */
export function buildLootBoxSvgWithPrefix(idPrefix, v) {
  v = normalizeForArt(v);
  const id = idPrefix.replace(/[^a-zA-Z0-9_-]/g, '_');
  const h = HULL[v.element];
  const lid = lidFor(h);
  const pal = resolvePalette(v.element, v.force, v.emotion);
  const scale = 0.82 + v.rarity * 0.07;
  const skew = h.skew;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 118" id="${id}" aria-hidden="true" focusable="false">
<defs>
  <linearGradient id="${id}-hull" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="${pal.hull0}"/>
    <stop offset="100%" stop-color="${pal.hull1}"/>
  </linearGradient>
  <linearGradient id="${id}-lid" x1="0%" y1="0%" x2="0%" y2="100%">
    <stop offset="0%" stop-color="${pal.lid0}"/>
    <stop offset="100%" stop-color="${pal.lid1}"/>
  </linearGradient>
  <linearGradient id="${id}-core" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="${pal.core0}"/>
    <stop offset="100%" stop-color="${pal.core1}"/>
  </linearGradient>
  <radialGradient id="${id}-burst" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="rgba(254,243,199,0.95)"/>
    <stop offset="45%" stop-color="rgba(52,211,153,0.45)"/>
    <stop offset="100%" stop-color="rgba(52,211,153,0)"/>
  </radialGradient>
  <filter id="${id}-blur" x="-50%" y="-50%" width="200%" height="200%">
    <feGaussianBlur in="SourceGraphic" stdDeviation="0.65"/>
  </filter>
</defs>
  <g class="crate-root">
  ${forceRingGroup(v.force, pal)}
  <g transform="translate(50,57) skewX(${skew}) translate(-50,-57)">
    <rect class="crate-hull" x="${h.x}" y="${h.y}" width="${h.w}" height="${h.h}" rx="${h.rx}" ry="${h.ry}"
      fill="url(#${id}-hull)" stroke="${pal.stroke}"/>
    <rect class="crate-lid" x="${lid.x}" y="${lid.y}" width="${lid.w}" height="${lid.h}" rx="${lid.rx}" ry="${lid.ry}"
      fill="url(#${id}-lid)" stroke="${pal.stroke}"/>
  </g>
  <g transform="translate(50,58) scale(${scale})">
    ${coreGlyph(v.emotion, id, pal)}
  </g>
  <g class="crate-burst-wrap" transform="translate(50,57)">
    <circle class="crate-burst" cx="0" cy="0" r="12" fill="url(#${id}-burst)" opacity="0"/>
  </g>
  <path class="crate-crack" d="M38,48 L42,58 L36,68 M58,46 L54,60 L62,72" fill="none" stroke="rgba(248,113,113,0.85)" stroke-width="0.9" opacity="0" stroke-linecap="round"/>
</g>
</svg>`;
}

/** Inline SVG cho fallback (không dùng file). */
export function buildLootBoxSvg(doorIndex, v) {
  return buildLootBoxSvgWithPrefix(`bx${doorIndex}`, v);
}
