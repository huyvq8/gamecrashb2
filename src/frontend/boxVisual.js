/**
 * Composable box visuals — Ngũ hành + Tứ đại + 10 emotions (doc/07_FRONTEND_UX.md).
 */

export const ELEMENT_IDS = ['kim', 'thuy', 'hoa', 'moc', 'tho'];
export const FORCE_IDS = ['void', 'air', 'storm', 'tide'];
/** 10 trạng thái cảm xúc — mỗi cái map tới glyph riêng trong boxSvg.js */
export const EMOTION_IDS = [
  'greed',
  'mystery',
  'risk',
  'jackpot',
  'calm',
  'fear',
  'hope',
  'rage',
  'envy',
  'despair'
];

const E_HINT = {
  kim: 'Rigid shell',
  thuy: 'Flowing shell',
  hoa: 'Unstable shell',
  moc: 'Organic shell',
  tho: 'Heavy shell'
};

const F_HINT = {
  void: 'Deep field',
  air: 'Drifting field',
  storm: 'Charged field',
  tide: 'Slow wash'
};

const EM_HINT = {
  greed: 'Hungry core',
  mystery: 'Hidden core',
  risk: 'Volatile core',
  jackpot: 'Stacked core',
  calm: 'Quiet core',
  fear: 'Tight core',
  hope: 'Rising core',
  rage: 'Sharp core',
  envy: 'Split core',
  despair: 'Fading core'
};

function hashSeed(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i += 1) {
    h = (h << 5) + h + str.charCodeAt(i);
  }
  return h >>> 0;
}

function seededShuffle(arr, seedStr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = hashSeed(`${seedStr}|fy|${i}`) % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Chuẩn hoá bộ phận hiển thị / tên file — tránh `undefined` hoặc `r-1` khi `v` thiếu hoặc lệch schema.
 * @param {Partial<{ element: string, force: string, emotion: string, rarity: number }>} v
 */
export function normalizeForArt(v) {
  const element = ELEMENT_IDS.includes(v?.element) ? v.element : ELEMENT_IDS[0];
  const force = FORCE_IDS.includes(v?.force) ? v.force : FORCE_IDS[0];
  const emotion = EMOTION_IDS.includes(v?.emotion) ? v.emotion : EMOTION_IDS[0];
  let r = Number(v?.rarity);
  if (!Number.isFinite(r)) r = 1;
  const rarity = Math.min(4, Math.max(1, Math.floor(r)));
  return { element, force, emotion, rarity };
}

function visualFromTraits(element, force, emotion, rarity, phaseSalt) {
  const n = normalizeForArt({ element, force, emotion, rarity });
  const classes = [`bx-el-${n.element}`, `bx-f-${n.force}`, `bx-em-${n.emotion}`, `bx-r${n.rarity}`];
  const hint = `${EM_HINT[n.emotion]} · ${F_HINT[n.force]} · ${E_HINT[n.element]}`;
  const phase = (hashSeed(phaseSalt) & 0xff) / 255;
  const style = { '--bx-phase': String(phase) };
  return { ...n, classes, hint, style };
}

/**
 * Một hàng hộp: xáo theo epoch để mỗi vòng lobby khác; trong hàng ưu tiên không trùng
 * emotion / force / element (và rarity) khi pool đủ lớn.
 */
export function composeLootRow(opts = {}) {
  const { sessionKey, visualEpoch, doorCount } = opts;
  const key = sessionKey == null ? '' : String(sessionKey);
  const epoch = visualEpoch == null ? '' : String(visualEpoch);
  const n = Math.max(1, Math.min(8, Math.floor(Number(doorCount)) || 3));
  const salt = `${key}|epoch|${epoch}|n|${n}`;

  const elSh = seededShuffle(ELEMENT_IDS, `${salt}|el`);
  const foSh = seededShuffle(FORCE_IDS, `${salt}|fo`);
  const emSh = seededShuffle(EMOTION_IDS, `${salt}|em`);
  const rSh = seededShuffle([1, 2, 3, 4], `${salt}|r`);

  const out = [];
  for (let i = 0; i < n; i += 1) {
    out.push(
      visualFromTraits(elSh[i % elSh.length], foSh[i % foSh.length], emSh[i % emSh.length], rSh[i % rSh.length], `${salt}|door|${i}`)
    );
  }
  return out;
}

/**
 * @param {{ sessionKey?: string, doorIndex?: number }} [opts]
 */
export function composeBoxVisual(opts = {}) {
  const { sessionKey, doorIndex } = opts;
  const key = sessionKey == null ? '' : String(sessionKey);
  const di = Number(doorIndex);
  const safeDoor = Number.isFinite(di) && di >= 0 ? Math.floor(di) : 0;
  const base = `${key}|door|${safeDoor}`;
  /* Mỗi trục một seed — tránh trùng emotion/force giữa các cửa liền kề. */
  const element = ELEMENT_IDS[hashSeed(`${base}|el`) % ELEMENT_IDS.length];
  const force = FORCE_IDS[hashSeed(`${base}|fo`) % FORCE_IDS.length];
  const emotion = EMOTION_IDS[hashSeed(`${base}|em`) % EMOTION_IDS.length];
  const rarity = 1 + (hashSeed(`${base}|r`) % 4);

  return visualFromTraits(element, force, emotion, rarity, base);
}

/** Id file ảnh trong /box-art/ — khớp với script generate-box-art.mjs */
export function boxArtId(v) {
  const n = normalizeForArt(v);
  return `${n.element}_${n.force}_${n.emotion}_r${n.rarity}`;
}
