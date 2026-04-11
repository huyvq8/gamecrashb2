let audioCtx = null;
let muted = typeof localStorage !== 'undefined' && localStorage.getItem('doorbox_mute') === '1';

function ctx() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioCtx;
}

export function isMuted() {
  return muted;
}

export function setMuted(value) {
  muted = Boolean(value);
  try {
    localStorage.setItem('doorbox_mute', muted ? '1' : '0');
  } catch {
    /* ignore */
  }
}

export async function unlockAudio() {
  const c = ctx();
  if (c.state === 'suspended') await c.resume();
}

function now() {
  return ctx().currentTime;
}

function beep(freq, dur, type = 'sine', vol = 0.12, freqEnd = null) {
  if (muted) return;
  const c = ctx();
  const o = c.createOscillator();
  const g = c.createGain();
  o.connect(g);
  g.connect(c.destination);
  o.type = type;
  const t0 = now();
  o.frequency.setValueAtTime(freq, t0);
  if (freqEnd != null) o.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol = 0.06) {
  if (muted) return;
  const c = ctx();
  const len = Math.ceil(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  const g = c.createGain();
  src.buffer = buf;
  src.connect(g);
  g.connect(c.destination);
  const t0 = now();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

export function playHover() {
  beep(520, 0.035, 'sine', 0.045, 680);
}

export function playClick() {
  noiseBurst(0.04, 0.08);
  beep(180, 0.06, 'square', 0.04, 90);
}

export function playSafe() {
  const c = ctx();
  const t0 = now();
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((f, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.connect(g);
    g.connect(c.destination);
    o.type = 'sine';
    const start = t0 + i * 0.06;
    o.frequency.setValueAtTime(f, start);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(0.11, start + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
    o.start(start);
    o.stop(start + 0.38);
  });
}

export function playTrap() {
  beep(220, 0.15, 'sawtooth', 0.1, 45);
  noiseBurst(0.35, 0.12);
  setTimeout(() => {
    if (!isMuted()) beep(80, 0.2, 'square', 0.08, 40);
  }, 80);
}

export function playCashout() {
  const dings = [880, 990, 1174, 1318];
  dings.forEach((f, i) => {
    setTimeout(() => beep(f, 0.12, 'sine', 0.09), i * 70);
  });
}

export function playUiTap() {
  beep(660, 0.04, 'sine', 0.055, 880);
}

export function playCharging() {
  beep(300, 0.08, 'sine', 0.06, 420);
  setTimeout(() => {
    if (!isMuted()) beep(440, 0.1, 'sine', 0.07, 520);
  }, 70);
}

export function playDeposit() {
  const c = ctx();
  const t0 = now();
  [523, 659, 784].forEach((f, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.connect(g);
    g.connect(c.destination);
    o.type = 'triangle';
    const s = t0 + i * 0.05;
    o.frequency.setValueAtTime(f, s);
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(0.1, s + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, s + 0.2);
    o.start(s);
    o.stop(s + 0.22);
  });
}

export function playBalanceTick() {
  beep(990, 0.028, 'sine', 0.04, 1100);
}

/** Short rising ticks before door reveal (anticipation). */
export function playRevealAnticipation() {
  if (muted) return;
  const c = ctx();
  const t0 = now();
  [380, 480, 620].forEach((f, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.connect(g);
    g.connect(c.destination);
    o.type = 'sine';
    const s = t0 + i * 0.07;
    o.frequency.setValueAtTime(f, s);
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(0.065, s + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, s + 0.09);
    o.start(s);
    o.stop(s + 0.1);
  });
}

/** Chip hit balance ceiling (all-in clamp). */
export function playChipAllIn() {
  beep(740, 0.05, 'triangle', 0.07, 520);
  setTimeout(() => {
    if (!isMuted()) beep(880, 0.06, 'sine', 0.055, 660);
  }, 55);
}
