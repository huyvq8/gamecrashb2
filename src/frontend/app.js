import {
  unlockAudio,
  isMuted,
  setMuted,
  playHover,
  playClick,
  playSafe,
  playTrap,
  playCashout,
  playUiTap,
  playCharging,
  playDeposit,
  playBalanceTick,
  playRevealAnticipation,
  playChipAllIn
} from './sounds.js';
import { composeLootRow, boxArtId } from './boxVisual.js';
import { buildLootBoxSvg } from './boxSvg.js';

const sessionId = 'local-session';
const BALANCE_KEY = 'doorbox_balance_v1';
const LAST_WIN_KEY = 'doorbox_last_win_v1';
const DEFAULT_BET_KEY = 'doorbox_default_bet_v1';
const DEFAULT_BALANCE = 500;
const DEPOSIT_CREDITS = 250;
/** Minimum bet to start a round (client economy only). */
const MIN_BET = 10;
/** Preset stake amounts (tap = this round, pin/long-press = default). */
const CHIP_AMOUNTS = [10, 50, 100, 500];

let currentRound = null;
let config = {
  door_count: 3,
  max_steps: 5,
  min_safe_before_cashout: 1,
  reward_multipliers_by_safe_step: [],
  theme: { door_labels: ['Lucky Bloom', 'Gold Rush', 'Void Kiss'] }
};

function clampDoorCount(raw) {
  const n = Math.floor(Number(raw));
  if (!Number.isFinite(n) || n < 1) return 3;
  return Math.min(8, n);
}

function mergeServerConfig(body) {
  if (!body || typeof body !== 'object') return;
  config = {
    ...config,
    ...body,
    theme: body.theme ?? config.theme
  };
  config.door_count = clampDoorCount(config.door_count);
}

const gameRoot = document.getElementById('gameRoot');
const heroMult = document.getElementById('heroMult');
const heroPayout = document.getElementById('heroPayout');
const nextTemptLine = document.getElementById('nextTemptLine');
const betCluster = document.getElementById('betCluster');
const betTotalLine = document.getElementById('betTotalLine');
const betChips = document.getElementById('betChips');
const errorLine = document.getElementById('errorLine');
const doorsWrap = document.getElementById('doors');
const startBtn = document.getElementById('startBtn');
const cashoutBtn = document.getElementById('cashoutBtn');
const muteBtn = document.getElementById('muteBtn');
const depositBtn = document.getElementById('depositBtn');
const balanceValue = document.getElementById('balanceValue');
const balancePill = document.getElementById('balancePill');
const ctaDock = document.getElementById('ctaDock');
const ctaRow = document.querySelector('.cta-row');
const baitStrip = document.getElementById('baitStrip');
const bottomAddCreditsBtn = document.getElementById('bottomAddCreditsBtn');
const bottomAddCreditsAmt = document.getElementById('bottomAddCreditsAmt');

/** Abort previous listeners so each render() attaches fresh CTA handlers. */
let actionHandlersAbort = null;

const eventSink = [];
window.__doorboxEventSink = eventSink;

let resolvingDoor = false;
let balanceAnimating = false;
/** Set when entering CASHOUT: 'auto_max' from choose_door at max steps, 'manual' from cashout API. */
let cashoutUiSource = null;
/** Credits staked for the current server round (set after successful start_round). */
let activeRoundStake = 0;
/** Credits last added on cashout (for hero copy); cleared on new round / bust. */
let lastCreditPayout = null;
let temptIv = null;
/** Persistent default stake preset (one of CHIP_AMOUNTS). */
let defaultPreset = MIN_BET;
/** Lobby / editable stake preset for the next or current visual selection. */
let currentPreset = MIN_BET;
/** Preset chosen when the active round started (for in-round chip highlight). */
let lastRoundPreset = null;
/** Stake for the last started round (for credit display after settle). */
let lastLockedStake = 0;
/** For syncing currentPreset when entering PRE_RUN. */
let lastRenderedPhase = null;
/** Long-press on chip → set default; suppresses the following click. */
let longPressDefaultFired = false;
let longPressTimer = null;

const SUSPENSE_MIN_MS = 380;
const SUSPENSE_MAX_MS = 620;
const TRAP_REVEAL_DELAY_MS = 280;
/** Auto-return to lobby after a finished round (no PLAY AGAIN tap). */
const ENDED_AUTO_DISMISS_MS = 320;
/** Sau khi mở an toàn: chờ xem hiệu ứng rồi random lại cả hàng hộp cho bước kế (PLAYING). */
const LOOT_REROLL_AFTER_SAFE_MS = 520;

let endedDismissTimer = null;
/** Session-scoped “hot” box index for subtle visual bias. */
let favoredDoorIndex = null;
/** Đổi mỗi lần START hoặc mỗi lần mở hộp an toàn (bước tiếp theo trong PLAYING). */
let lootVisualEpoch = '';

function bumpLootVisualEpoch() {
  lootVisualEpoch =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

function getBalance() {
  try {
    const raw = localStorage.getItem(BALANCE_KEY);
    if (raw == null) return DEFAULT_BALANCE;
    const n = Number.parseInt(raw, 10);
    return Number.isFinite(n) ? Math.max(0, n) : DEFAULT_BALANCE;
  } catch {
    return DEFAULT_BALANCE;
  }
}

function setBalance(n) {
  const v = Math.max(0, Math.round(n));
  try {
    localStorage.setItem(BALANCE_KEY, String(v));
  } catch {
    /* ignore */
  }
  if (!balanceAnimating && balanceValue) balanceValue.textContent = String(v);
}

function renderBalance() {
  if (balanceAnimating || !balanceValue) return;
  balanceValue.textContent = String(getBalance());
}

function creditPayoutForMultiplier(mult) {
  if (activeRoundStake <= 0) return 0;
  return Math.round(activeRoundStake * Number(mult));
}

function creditsAtStake(mult, stake) {
  if (stake <= 0 || mult == null || mult === '') return 0;
  return Math.round(Number(mult) * Number(stake));
}

function getLastWinCredits() {
  try {
    const raw = localStorage.getItem(LAST_WIN_KEY);
    if (raw == null) return 0;
    const n = Number.parseInt(raw, 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

function recordLastWinCredits(credits) {
  const n = Math.round(Number(credits));
  if (n <= 0) return;
  try {
    localStorage.setItem(LAST_WIN_KEY, String(n));
  } catch {
    /* ignore */
  }
}

function loadDefaultPreset() {
  try {
    const raw = localStorage.getItem(DEFAULT_BET_KEY);
    if (raw == null) return MIN_BET;
    const n = Number.parseInt(raw, 10);
    return CHIP_AMOUNTS.includes(n) ? n : MIN_BET;
  } catch {
    return MIN_BET;
  }
}

/** Valid chip preset or MIN_BET. */
function normalizeChipPreset(p) {
  const n = Number(p);
  return CHIP_AMOUNTS.includes(n) ? n : MIN_BET;
}

function saveDefaultPreset(preset) {
  if (!CHIP_AMOUNTS.includes(preset)) return;
  defaultPreset = preset;
  if (getUiPhase() === 'PRE_RUN') {
    currentPreset = preset;
  }
  try {
    localStorage.setItem(DEFAULT_BET_KEY, String(preset));
  } catch {
    /* ignore */
  }
}

/** Credits that would be staked if the player starts with this preset (clamped to balance). */
function effectiveStakeForPreset(preset) {
  const bal = getBalance();
  return Math.min(Math.max(0, Number(preset) || 0), bal);
}

function presetIsAllIn(preset) {
  const bal = getBalance();
  return bal > 0 && preset > bal;
}

function flashBetClusterAllIn() {
  playChipAllIn();
  betCluster?.classList.add('cta-dock__bet-cluster--chip-flash');
  betChips?.classList.add('bet-chips--shake');
  setTimeout(() => {
    betCluster?.classList.remove('cta-dock__bet-cluster--chip-flash');
    betChips?.classList.remove('bet-chips--shake');
  }, 520);
}

function buildBetChips() {
  if (!betChips) return;
  betChips.innerHTML = '';
  betChips.classList.add('bet-panel__chips');
  for (const amt of CHIP_AMOUNTS) {
    const slot = document.createElement('div');
    slot.className = 'bet-chip-slot';
    slot.dataset.preset = String(amt);
    const pin = document.createElement('button');
    pin.type = 'button';
    pin.className = 'bet-chip__pin';
    pin.dataset.presetPin = String(amt);
    pin.setAttribute('aria-label', 'Set as default bet');
    pin.textContent = '·';
    const pick = document.createElement('button');
    pick.type = 'button';
    pick.className = 'bet-chip bet-chip--pick';
    pick.dataset.preset = String(amt);
    pick.textContent = String(amt);
    slot.appendChild(pin);
    slot.appendChild(pick);
    betChips.appendChild(slot);
  }
}

function clearLongPressTimer() {
  if (longPressTimer) {
    clearTimeout(longPressTimer);
    longPressTimer = null;
  }
}

function attachBetChipHandlers() {
  if (!betChips) return;

  betChips.addEventListener('click', (e) => {
    const pin = e.target.closest('.bet-chip__pin');
    if (pin) {
      e.preventDefault();
      e.stopPropagation();
      if (resolvingDoor) return;
      const preset = Number.parseInt(pin.dataset.presetPin || '', 10);
      if (!CHIP_AMOUNTS.includes(preset)) return;
      playUiTap();
      saveDefaultPreset(preset);
      render();
      return;
    }

    if (longPressDefaultFired) {
      longPressDefaultFired = false;
      e.preventDefault();
      return;
    }

    const pick = e.target.closest('.bet-chip--pick');
    if (!pick || pick.disabled) return;
    if (resolvingDoor || getUiPhase() !== 'PRE_RUN') return;
    const preset = Number.parseInt(pick.dataset.preset || '', 10);
    if (!CHIP_AMOUNTS.includes(preset)) return;

    currentPreset = preset;
    if (presetIsAllIn(preset)) {
      flashBetClusterAllIn();
    } else {
      playUiTap();
    }
    render();
  });

  betChips.addEventListener(
    'pointerdown',
    (e) => {
      if (e.target.closest('.bet-chip__pin')) return;
      const pick = e.target.closest('.bet-chip--pick');
      if (!pick || pick.disabled) return;
      if (resolvingDoor || getUiPhase() !== 'PRE_RUN') return;
      const preset = Number.parseInt(pick.dataset.preset || '', 10);
      if (!CHIP_AMOUNTS.includes(preset)) return;
      clearLongPressTimer();
      longPressTimer = setTimeout(() => {
        longPressTimer = null;
        longPressDefaultFired = true;
        playUiTap();
        saveDefaultPreset(preset);
        render();
      }, 520);
    },
    { passive: true }
  );

  function onBetChipsPointerEnd() {
    clearLongPressTimer();
    if (longPressDefaultFired) {
      setTimeout(() => {
        longPressDefaultFired = false;
      }, 400);
    }
  }
  betChips.addEventListener('pointerup', onBetChipsPointerEnd, { passive: true });
  betChips.addEventListener('pointercancel', onBetChipsPointerEnd, { passive: true });
}

function maxLadderMultiplier() {
  const arr = config.reward_multipliers_by_safe_step;
  if (!Array.isArray(arr) || !arr.length) return 1;
  let m = 1;
  for (const x of arr) {
    const v = Number(x);
    if (Number.isFinite(v) && v > m) m = v;
  }
  return m;
}

function performDeposit() {
  playUiTap();
  playDeposit();
  const next = getBalance() + DEPOSIT_CREDITS;
  setBalance(next);
  renderBalance();
  pulseBalancePill();
  render();
}

/** Client screen: PRE_RUN (lobby), PLAYING (in round), ENDED (trap or cashout). */
function getUiPhase() {
  const s = currentRound?.state;
  if (s === 'PLAYING') return 'PLAYING';
  if (s === 'TRAP' || s === 'CASHOUT') return 'ENDED';
  return 'PRE_RUN';
}

function pulseBalancePill() {
  if (!balancePill) return;
  balancePill.classList.remove('balance-pill--celebrate');
  void balancePill.offsetWidth;
  balancePill.classList.add('balance-pill--celebrate');
  setTimeout(() => balancePill.classList.remove('balance-pill--celebrate'), 900);
}

function animateBalanceTo(from, to, durationMs = 820) {
  balanceAnimating = true;
  const t0 = performance.now();
  let lastTick = 0;
  function tick(t) {
    const p = Math.min(1, (t - t0) / durationMs);
    const eased = 1 - (1 - p) ** 2;
    const v = Math.round(from + (to - from) * eased);
    if (balanceValue) balanceValue.textContent = String(v);
    if (t - lastTick > 130) {
      lastTick = t;
      playBalanceTick();
    }
    if (p < 1) requestAnimationFrame(tick);
    else {
      balanceAnimating = false;
      setBalance(to);
    }
  }
  requestAnimationFrame(tick);
}

function clearEndedDismissTimer() {
  if (endedDismissTimer) {
    clearTimeout(endedDismissTimer);
    endedDismissTimer = null;
  }
}

function dismissEndedToPreRun() {
  endedDismissTimer = null;
  if (getUiPhase() !== 'ENDED') return;
  errorLine.textContent = '';
  currentRound = null;
  cashoutUiSource = null;
  lastCreditPayout = null;
  resetLootVisuals();
  render();
}

function scheduleEndedDismiss() {
  clearEndedDismissTimer();
  endedDismissTimer = setTimeout(dismissEndedToPreRun, ENDED_AUTO_DISMISS_MS);
}

function clearTemptLoop() {
  if (temptIv) {
    clearInterval(temptIv);
    temptIv = null;
  }
  if (!doorsWrap) return;
  for (const box of doorsWrap.children) box.classList.remove('loot-box--tempting');
}

function startTemptLoop() {
  clearTemptLoop();
  const intervalMs = getUiPhase() === 'PRE_RUN' ? 3200 : 4200;
  temptIv = setInterval(() => {
    if (resolvingDoor || !doorsWrap) return;
    const phase = getUiPhase();
    if (phase === 'ENDED') return;
    let eligible;
    if (phase === 'PLAYING') {
      eligible = [...doorsWrap.children].filter((b) => !b.disabled);
    } else if (phase === 'PRE_RUN') {
      eligible = [...doorsWrap.children];
    } else {
      return;
    }
    if (!eligible.length) return;
    eligible.forEach((b) => b.classList.remove('loot-box--tempting'));
    const b = eligible[Math.floor(Math.random() * eligible.length)];
    b.classList.add('loot-box--tempting');
    const pulseMs = phase === 'PRE_RUN' ? 950 : 1100;
    setTimeout(() => b.classList.remove('loot-box--tempting'), pulseMs);
  }, intervalMs);
}

function logEvent(eventName, payload = {}) {
  const event = {
    ts: Date.now(),
    event_name: eventName,
    session_id: sessionId,
    round_id: payload.round_id ?? currentRound?.round_id ?? null,
    current_step: payload.current_step ?? currentRound?.current_step ?? 0,
    risk_level: payload.risk_level ?? currentRound?.risk_level ?? 'low',
    reward_shown: payload.reward_shown ?? currentRound?.potential_reward ?? currentRound?.current_multiplier ?? 1,
    near_miss: payload.near_miss ?? currentRound?.near_miss ?? false,
    result_state: payload.result_state ?? currentRound?.state ?? 'IDLE'
  };
  eventSink.push(event);
  if (eventSink.length > 500) eventSink.shift();
}

function syncMuteUi() {
  if (!muteBtn) return;
  muteBtn.setAttribute('aria-pressed', isMuted() ? 'true' : 'false');
  muteBtn.textContent = isMuted() ? '🔇' : '🔊';
  muteBtn.setAttribute('aria-label', isMuted() ? 'Unmute sound' : 'Mute sound');
}

function resetLootVisuals() {
  if (!doorsWrap) return;
  for (const box of doorsWrap.children) {
    box.classList.remove(
      'loot-box--peer-dim',
      'loot-box--charging',
      'loot-box--open-safe',
      'loot-box--open-trap',
      'loot-box--tempting',
      'loot-box--selected'
    );
  }
}

function attachLootHover(box) {
  let lastPlay = 0;
  box.addEventListener('mouseenter', () => {
    if (box.disabled) return;
    const t = Date.now();
    if (t - lastPlay < 200) return;
    lastPlay = t;
    playHover();
  });
}

async function bootstrap() {
  document.body.addEventListener('click', () => unlockAudio(), { once: true });

  renderBalance();

  if (muteBtn) {
    syncMuteUi();
    muteBtn.addEventListener('click', () => {
      playUiTap();
      setMuted(!isMuted());
      syncMuteUi();
    });
  }

  if (depositBtn) {
    depositBtn.textContent = `+${DEPOSIT_CREDITS}`;
    depositBtn.addEventListener('click', () => performDeposit());
  }

  if (bottomAddCreditsBtn) {
    if (bottomAddCreditsAmt) bottomAddCreditsAmt.textContent = String(DEPOSIT_CREDITS);
    bottomAddCreditsBtn.addEventListener('click', () => performDeposit());
  }

  defaultPreset = loadDefaultPreset();
  currentPreset = defaultPreset;
  buildBetChips();
  attachBetChipHandlers();

  try {
    const res = await fetch('/api/v1/game/config');
    if (res.ok) {
      const body = await res.json();
      mergeServerConfig(body);
    } else {
      console.warn('[doorbox] /api/v1/game/config failed:', res.status);
    }
  } catch (e) {
    console.warn('[doorbox] config fetch error (using defaults):', e);
  }
  config.door_count = clampDoorCount(config.door_count);

  bumpLootVisualEpoch();
  renderLootBoxes();
  render();
}

function renderLootBoxes() {
  if (!doorsWrap) {
    console.error('[doorbox] Không tìm thấy #doors trong HTML (cần <div id="doors" class="loot-row">).');
    return;
  }
  doorsWrap.innerHTML = '';
  const n = clampDoorCount(config.door_count);
  config.door_count = n;
  if (favoredDoorIndex == null || favoredDoorIndex >= n) {
    favoredDoorIndex = Math.floor(Math.random() * n);
  }
  doorsWrap.style.gridTemplateColumns = `repeat(${n}, minmax(0, 1fr))`;
  const row = composeLootRow({ sessionKey: sessionId, visualEpoch: lootVisualEpoch, doorCount: n });
  for (let i = 0; i < n; i += 1) {
    const v = row[i];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `loot-box ${v.classes.join(' ')}`;
    for (const [prop, val] of Object.entries(v.style)) {
      btn.style.setProperty(prop, val);
    }
    const artId = boxArtId(v);
    btn.dataset.element = v.element;
    btn.dataset.force = v.force;
    btn.dataset.emotion = v.emotion;
    btn.dataset.rarity = String(v.rarity);
    btn.dataset.artId = artId;
    btn.setAttribute('aria-label', `${v.hint}. Box ${i + 1}.`);
    btn.innerHTML = `<img class="loot-box__img" id="loot-art-${i}" data-art-id="${artId}" src="/box-art/${artId}.svg" width="100" height="118" decoding="async" alt="" />
      <span class="loot-box__hint-label">${v.hint}</span>`;
    const img = btn.querySelector('.loot-box__img');
    if (img) {
      img.addEventListener(
        'error',
        () => {
          const t = document.createElement('template');
          t.innerHTML = buildLootBoxSvg(i, v).trim();
          const svg = t.content.firstElementChild;
          if (svg) {
            svg.classList.add('loot-box__svg');
            img.replaceWith(svg);
          }
        },
        { once: true }
      );
    }
    btn.addEventListener('click', () => chooseDoor(i));
    attachLootHover(btn);
    doorsWrap.appendChild(btn);
  }
  const fav = doorsWrap.children[favoredDoorIndex];
  if (fav) fav.classList.add('loot-box--favored');
}

function render() {
  const uiPhase = getUiPhase();
  const state = currentRound?.state || 'IDLE';
  const currentReward = currentRound?.potential_reward ?? currentRound?.current_multiplier ?? 1;
  const nextReward = currentRound?.next_reward ?? null;
  const playing = uiPhase === 'PLAYING';
  const canCash = Boolean(currentRound?.can_cashout);
  const showPreRun = uiPhase === 'PRE_RUN' && !resolvingDoor;

  if (uiPhase === 'PRE_RUN' && lastRenderedPhase !== 'PRE_RUN') {
    defaultPreset = loadDefaultPreset();
    currentPreset = defaultPreset;
    lastRoundPreset = null;
  }
  lastRenderedPhase = uiPhase;

  defaultPreset = normalizeChipPreset(defaultPreset);
  if (uiPhase === 'PRE_RUN' && !resolvingDoor) {
    currentPreset = normalizeChipPreset(currentPreset);
  }

  const bal = getBalance();
  const nextStake = effectiveStakeForPreset(currentPreset);

  if (gameRoot) {
    gameRoot.dataset.screen =
      uiPhase === 'PLAYING' ? 'playing' : uiPhase === 'ENDED' ? 'ended' : 'pre-run';
  }

  gameRoot.classList.toggle('tension-play', playing);
  if (ctaDock) {
    ctaDock.hidden = uiPhase === 'ENDED';
  }
  if (ctaRow) {
    ctaRow.classList.toggle('cta-row--solo', uiPhase !== 'PLAYING' && uiPhase !== 'ENDED');
  }

  /** Show +250 only when balance cannot meet minimum bet; hide header and dock CTAs when solvent. */
  const needsDepositCta = bal < MIN_BET;
  if (depositBtn) {
    depositBtn.hidden = !needsDepositCta;
  }
  if (bottomAddCreditsBtn) {
    bottomAddCreditsBtn.hidden = !(showPreRun && needsDepositCta);
  }

  if (baitStrip) {
    if (showPreRun) {
      const lw = getLastWinCredits();
      const peak = maxLadderMultiplier();
      if (lw > 0 || peak > 1.01) {
        baitStrip.hidden = false;
        const parts = [];
        if (lw > 0) parts.push(`↑${lw}`);
        if (peak > 1.01) parts.push(`${Number(peak).toFixed(2)}×`);
        baitStrip.textContent = parts.join(' · ');
      } else {
        baitStrip.hidden = true;
      }
    } else {
      baitStrip.hidden = true;
    }
  }

  renderBalance();

  if (heroMult) {
    heroMult.classList.remove('hero-panel__mult--idle', 'hero-panel__mult--trap', 'hero-panel__mult--secured');
  }
  if (heroPayout) {
    heroPayout.classList.remove('hero-panel__payout--muted');
  }

  if (betCluster) {
    betCluster.classList.toggle(
      'cta-dock__bet-cluster--need',
      showPreRun && nextStake < MIN_BET && bal >= MIN_BET
    );
  }
  if (betTotalLine) {
    betTotalLine.textContent =
      playing && activeRoundStake > 0 ? `BET ${activeRoundStake}` : `BET ${nextStake}`;
  }
  if (betChips) {
    const def = defaultPreset;
    const rawPlaying = lastRoundPreset;
    const rawLobby = currentPreset;
    const selectedPreset = playing
      ? normalizeChipPreset(rawPlaying ?? rawLobby)
      : normalizeChipPreset(rawLobby);
    for (const slot of betChips.querySelectorAll('.bet-chip-slot')) {
      const amt = Number.parseInt(slot.dataset.preset || '', 10);
      const pin = slot.querySelector('.bet-chip__pin');
      const pick = slot.querySelector('.bet-chip--pick');
      if (!CHIP_AMOUNTS.includes(amt)) {
        if (pin) {
          pin.hidden = true;
          pin.classList.remove('bet-chip__pin--is-default');
        }
        continue;
      }
      const isDefaultChip = amt === def;
      slot.classList.toggle('bet-chip-slot--default-pin', isDefaultChip);
      slot.classList.toggle('bet-chip-slot--selected', amt === selectedPreset);
      slot.classList.toggle('bet-chip-slot--all-in', presetIsAllIn(amt));
      if (pin) {
        pin.hidden = false;
        pin.disabled = resolvingDoor;
        pin.classList.toggle('bet-chip__pin--is-default', isDefaultChip);
        pin.textContent = isDefaultChip ? '✓' : '·';
        pin.setAttribute(
          'aria-label',
          isDefaultChip ? 'Default bet for new rounds' : `Set default bet to ${amt}`
        );
      }
      if (pick) pick.disabled = !showPreRun;
    }
  }

  if (nextTemptLine) {
    const showNext = playing && nextReward != null && activeRoundStake > 0;
    nextTemptLine.hidden = !showNext;
    if (showNext) {
      const currentCr = creditsAtStake(currentReward, activeRoundStake);
      const nextCr = creditsAtStake(nextReward, activeRoundStake);
      const delta = nextCr - currentCr;
      nextTemptLine.textContent = delta > 0 ? `+${delta}` : `→ ${nextCr}`;
    }
  }

  if (uiPhase === 'PRE_RUN') {
    startTemptLoop();
    if (heroMult) {
      heroMult.textContent = formatReward(1);
      heroMult.classList.add('hero-panel__mult--idle');
    }
    if (heroPayout) heroPayout.textContent = '';
  } else if (uiPhase === 'PLAYING') {
    if (heroMult) {
      heroMult.textContent = formatReward(currentReward);
    }
    if (heroPayout) {
      heroPayout.textContent =
        activeRoundStake > 0 ? String(creditsAtStake(currentReward, activeRoundStake)) : '';
    }
    startTemptLoop();
  } else if (uiPhase === 'ENDED') {
    clearTemptLoop();
    if (nextTemptLine) nextTemptLine.hidden = true;
    if (state === 'CASHOUT') {
      const payoutMult = currentRound.final_payout ?? currentReward;
      const wonCr =
        lastCreditPayout != null && lastCreditPayout > 0
          ? lastCreditPayout
          : creditsAtStake(payoutMult, lastLockedStake);
      if (heroMult) {
        heroMult.textContent = formatReward(payoutMult);
        heroMult.classList.add('hero-panel__mult--secured');
      }
      if (heroPayout) heroPayout.textContent = String(wonCr);
    } else {
      if (heroMult) {
        heroMult.textContent = formatReward(0);
        heroMult.classList.add('hero-panel__mult--trap');
      }
      if (heroPayout) {
        heroPayout.textContent = '0';
        heroPayout.classList.add('hero-panel__payout--muted');
      }
    }
  }

  if (doorsWrap) {
    for (const box of doorsWrap.children) {
      box.disabled = !playing || resolvingDoor;
    }
  }

  const multNum = Number(currentReward);
  const takeBlockedByMult = multNum <= 1;

  if (cashoutBtn) {
    cashoutBtn.hidden = uiPhase !== 'PLAYING';
    cashoutBtn.disabled =
      uiPhase !== 'PLAYING' || !canCash || takeBlockedByMult || resolvingDoor;
    cashoutBtn.classList.toggle(
      'btn-cashout--ready',
      canCash && playing && !takeBlockedByMult && !resolvingDoor
    );
    if (playing && activeRoundStake > 0) {
      const takeCr = creditsAtStake(currentReward, activeRoundStake);
      cashoutBtn.textContent = `TAKE ${takeCr}`;
    } else {
      cashoutBtn.textContent = 'TAKE';
    }
  }

  if (startBtn) {
    startBtn.hidden = uiPhase === 'ENDED';
    startBtn.classList.toggle('btn-play--go', uiPhase === 'PLAYING');
    if (uiPhase === 'PLAYING') {
      startBtn.disabled = resolvingDoor;
      startBtn.textContent = 'GO';
    } else {
      const canStart = bal >= MIN_BET && nextStake >= MIN_BET;
      startBtn.disabled = !canStart;
      startBtn.textContent = 'START';
    }
  }

  bindActionHandlers();
}

function bindActionHandlers() {
  if (!startBtn || !cashoutBtn) return;
  if (actionHandlersAbort) actionHandlersAbort.abort();
  actionHandlersAbort = new AbortController();
  const { signal } = actionHandlersAbort;
  startBtn.addEventListener(
    'click',
    () => {
      console.log('[doorbox] startBtn click', {
        resolvingDoor,
        phase: getUiPhase(),
        roundState: currentRound?.state ?? null
      });
      void onPrimaryCtaClick();
    },
    { signal }
  );
  cashoutBtn.addEventListener(
    'click',
    () => {
      console.log('[doorbox] cashoutBtn click', {
        resolvingDoor,
        phase: getUiPhase(),
        canCashout: Boolean(currentRound?.can_cashout)
      });
      void cashout();
    },
    { signal }
  );
}

function formatReward(value) {
  if (value == null || value === '') return '—';
  return `${Number(value).toFixed(2)}×`;
}

function pulse(className) {
  gameRoot.classList.remove('flash-safe', 'flash-trap', 'flash-cashout', 'shake', 'scale-pop');
  gameRoot.classList.add(className);
  setTimeout(() => gameRoot.classList.remove(className), 560);
}

function runSafeRewardPop() {
  if (!heroMult) return;
  heroMult.classList.remove('hero-panel__mult--pop');
  void heroMult.offsetWidth;
  heroMult.classList.add('hero-panel__mult--pop');
  setTimeout(() => heroMult.classList.remove('hero-panel__mult--pop'), 1000);
}

function clearLootResolveClasses() {
  if (!doorsWrap) return;
  for (const box of doorsWrap.children) {
    box.classList.remove('loot-box--peer-dim', 'loot-box--charging', 'loot-box--selected');
  }
}

function randomSuspenseMs() {
  return SUSPENSE_MIN_MS + Math.random() * (SUSPENSE_MAX_MS - SUSPENSE_MIN_MS);
}

function flyCoinsToElement(fromEl, toEl, count = 14) {
  const layer = document.getElementById('fxLayer');
  if (!layer || !fromEl || !toEl) return;
  const root = gameRoot.getBoundingClientRect();
  const a = fromEl.getBoundingClientRect();
  const b = toEl.getBoundingClientRect();
  const x0 = a.left - root.left + a.width / 2;
  const y0 = a.top - root.top + a.height / 2;
  const x1 = b.left - root.left + b.width / 2;
  const y1 = b.top - root.top + b.height / 2;
  const baseDx = x1 - x0;
  const baseDy = y1 - y0;
  for (let i = 0; i < count; i += 1) {
    const coin = document.createElement('span');
    coin.className = 'coin-fly';
    const ox = (Math.random() - 0.5) * 36;
    const oy = (Math.random() - 0.5) * 24;
    coin.style.left = `${x0 + ox}px`;
    coin.style.top = `${y0 + oy}px`;
    coin.style.setProperty('--dx', `${baseDx - ox}px`);
    coin.style.setProperty('--dy', `${baseDy - oy}px`);
    coin.style.animationDelay = `${i * 38}ms`;
    layer.appendChild(coin);
    setTimeout(() => coin.remove(), 980 + i * 38);
  }
}

function animateHeroMultiplierTo(startMult, endMult, durationMs = 700) {
  if (!heroMult) return;
  const a = Number(startMult);
  const b = Number(endMult);
  const t0 = performance.now();
  function tick(t) {
    const p = Math.min(1, (t - t0) / durationMs);
    const eased = 1 - (1 - p) ** 2;
    const v = a + (b - a) * eased;
    heroMult.textContent = formatReward(v);
    if (p < 1) requestAnimationFrame(tick);
    else heroMult.textContent = formatReward(b);
  }
  requestAnimationFrame(tick);
}

async function startRound() {
  clearEndedDismissTimer();
  currentPreset = normalizeChipPreset(currentPreset);
  const stake = effectiveStakeForPreset(currentPreset);
  console.log('[doorbox] startRound', {
    phase: getUiPhase(),
    currentPreset,
    stake,
    balance: getBalance()
  });
  playUiTap();
  errorLine.textContent = '';
  cashoutUiSource = null;
  lastCreditPayout = null;
  const previousState = currentRound?.state;

  if (stake < MIN_BET) {
    errorLine.textContent = '';
    render();
    return;
  }
  if (getBalance() < stake) {
    errorLine.textContent = '';
    render();
    return;
  }

  const res = await fetch('/api/v1/game/start_round', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: sessionId })
  });
  const body = await res.json();
  if (!res.ok) {
    errorLine.textContent = `${body.error_code ?? 'ERROR'}: ${body.message ?? 'start failed'}`;
    return;
  }

  activeRoundStake = stake;
  lastLockedStake = stake;
  lastRoundPreset = currentPreset;
  const balBefore = getBalance();
  const balAfter = balBefore - stake;

  currentRound = body;
  resetLootVisuals();
  bumpLootVisualEpoch();
  renderLootBoxes();
  animateBalanceTo(balBefore, balAfter, 480);
  render();

  logEvent(previousState === 'TRAP' || previousState === 'CASHOUT' ? 'replay_started' : 'round_started', {
    round_id: currentRound.round_id,
    current_step: currentRound.current_step,
    risk_level: currentRound.risk_level,
    reward_shown: currentRound.potential_reward,
    result_state: currentRound.state
  });
}

function settleRoundStakeConsumed() {
  activeRoundStake = 0;
}

function resetBetAfterRound() {
  /* currentPreset / defaultPreset persist; PRE_RUN entry syncs current from default. */
}

async function chooseDoor(doorIndex) {
  if (resolvingDoor) {
    console.log('[doorbox] chooseDoor ignored (resolvingDoor already true)');
    return;
  }
  if (!doorsWrap || doorsWrap.children.length === 0) {
    console.warn('[doorbox] #doors trống — gọi renderLootBoxes() sau khi load config.');
    renderLootBoxes();
    render();
    return;
  }
  resolvingDoor = true;
  console.log('[doorbox] chooseDoor start', { doorIndex, roundId: currentRound?.round_id });
  try {
    errorLine.textContent = '';
    playClick();
    playCharging();

    const boxes = [...doorsWrap.children];
    boxes.forEach((el, i) => {
      el.disabled = true;
      if (i === doorIndex) {
        el.classList.add('loot-box--selected', 'loot-box--charging');
      } else el.classList.add('loot-box--peer-dim');
    });

    const previewBeforeChoice = {
      reward: currentRound?.potential_reward ?? currentRound?.current_multiplier ?? 1,
      next: currentRound?.next_reward,
      step: currentRound?.current_step ?? 0,
      risk_level: currentRound?.risk_level ?? 'low'
    };

    logEvent('door_chosen', {
      round_id: currentRound?.round_id,
      current_step: previewBeforeChoice.step,
      risk_level: previewBeforeChoice.risk_level,
      reward_shown: previewBeforeChoice.reward,
      result_state: 'PLAYING'
    });

    const clickAt = performance.now();
    const suspenseMs = randomSuspenseMs();

    let res;
    let data;
    try {
      res = await fetch('/api/v1/game/choose_door', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: sessionId, round_id: currentRound?.round_id, door_index: doorIndex })
      });
      data = await res.json();
    } catch (e) {
      console.warn('[doorbox] chooseDoor fetch failed', e);
      clearLootResolveClasses();
      errorLine.textContent = 'Retry';
      return;
    }

    if (!res.ok) {
      clearLootResolveClasses();
      errorLine.textContent = `${data.error_code}: ${data.message}`;
      return;
    }

    const elapsed = performance.now() - clickAt;
    await wait(Math.max(0, suspenseMs - elapsed));
    playRevealAnticipation();
    await wait(175);

    clearLootResolveClasses();

    const picked = boxes[doorIndex];

    if (data.last_outcome === 'TRAP') {
      if (picked) picked.classList.add('loot-box--open-trap');
      playTrap();
      document.body.classList.add('doorbox-shake');
      gameRoot.classList.add('stage--trap-hit');
      pulse('flash-trap');
      await wait(TRAP_REVEAL_DELAY_MS);
      settleRoundStakeConsumed();
      lastCreditPayout = null;
      resetBetAfterRound();
      currentRound = data;
      render();
      document.body.classList.remove('doorbox-shake');
      setTimeout(() => gameRoot.classList.remove('stage--trap-hit'), 1000);

      logEvent('trap_resolved', {
        round_id: data.round_id,
        current_step: data.current_step,
        risk_level: data.risk_level,
        reward_shown: previewBeforeChoice.reward,
        near_miss: Boolean(data.near_miss),
        result_state: data.state
      });
      logEvent('round_finished', {
        round_id: data.round_id,
        current_step: data.current_step,
        risk_level: data.risk_level,
        reward_shown: 0,
        near_miss: Boolean(data.near_miss),
        result_state: data.state
      });
      return;
    }

    if (picked) picked.classList.add('loot-box--open-safe');
    playSafe();

    if (data.state === 'CASHOUT') {
      cashoutUiSource = 'auto_max';
      const endVal = Number(data.final_payout ?? data.current_multiplier ?? 1);
      lastCreditPayout = creditPayoutForMultiplier(endVal);
      settleRoundStakeConsumed();
    }
    currentRound = data;
    render();

    await wait(90);

    pulse('flash-safe');
    pulse('scale-pop');
    runSafeRewardPop();

    if (data.state === 'PLAYING') {
      await wait(LOOT_REROLL_AFTER_SAFE_MS);
      bumpLootVisualEpoch();
      renderLootBoxes();
      render();
    } else if (picked) {
      setTimeout(() => {
        picked.classList.remove('loot-box--open-safe');
      }, 1300);
    }

    if (data.state === 'CASHOUT') {
      await wait(120);
      pulse('flash-cashout');
      const creditsEarned = lastCreditPayout ?? 0;
      if (creditsEarned > 0) {
        const balBefore = getBalance();
        const balAfter = balBefore + creditsEarned;
        playCashout();
        await wait(72);
        flyCoinsToElement(heroPayout || heroMult, balancePill || balanceValue, 16);
        pulseBalancePill();
        animateBalanceTo(balBefore, balAfter, 900);
        recordLastWinCredits(creditsEarned);
      }
      resetBetAfterRound();
    }

    logEvent('safe_resolved', {
      round_id: data.round_id,
      current_step: data.current_step,
      risk_level: data.risk_level,
      reward_shown: data.potential_reward ?? data.final_payout,
      near_miss: false,
      result_state: data.state
    });

    if (data.state === 'CASHOUT') {
      logEvent('round_finished', {
        round_id: data.round_id,
        current_step: data.current_step,
        risk_level: data.risk_level,
        reward_shown: data.final_payout,
        near_miss: false,
        result_state: data.state
      });
    }
  } catch (e) {
    console.error('[doorbox] chooseDoor error', e);
    clearLootResolveClasses();
    errorLine.textContent = 'Retry';
  } finally {
    resolvingDoor = false;
    console.log('[doorbox] chooseDoor finally (resolvingDoor=false, render)');
    render();
    if (getUiPhase() === 'ENDED') {
      scheduleEndedDismiss();
    }
  }
}

async function cashout() {
  console.log('[doorbox] cashout start', {
    phase: getUiPhase(),
    resolvingDoor,
    canCashout: Boolean(currentRound?.can_cashout)
  });
  playUiTap();
  errorLine.textContent = '';

  logEvent('cashout_clicked', {
    round_id: currentRound?.round_id,
    current_step: currentRound?.current_step,
    risk_level: currentRound?.risk_level,
    reward_shown: currentRound?.potential_reward,
    near_miss: false,
    result_state: currentRound?.state
  });

  try {
    const res = await fetch('/api/v1/game/cashout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ session_id: sessionId, round_id: currentRound?.round_id })
    });
    const data = await res.json();
    if (!res.ok) {
      errorLine.textContent = `${data.error_code}: ${data.message}`;
      return;
    }

    const startVal = Number(currentRound?.potential_reward ?? currentRound?.current_multiplier ?? 1);
    const endVal = Number(data.final_payout ?? 0);
    const creditsEarned = creditPayoutForMultiplier(endVal);
    lastCreditPayout = creditsEarned;
    settleRoundStakeConsumed();
    resetBetAfterRound();
    const balBefore = getBalance();
    const balAfter = balBefore + creditsEarned;

    playCashout();
    await wait(72);
    flyCoinsToElement(cashoutBtn, balancePill || balanceValue, 18);
    flyCoinsToElement(heroPayout || heroMult, balancePill || balanceValue, 16);

    cashoutUiSource = 'manual';
    currentRound = data;
    render();
    if (heroMult) {
      heroMult.textContent = formatReward(startVal);
      void heroMult.offsetWidth;
      animateHeroMultiplierTo(startVal, endVal, 700);
    }

    pulse('flash-cashout');
    pulseBalancePill();

    animateBalanceTo(balBefore, balAfter, 900);

    logEvent('round_finished', {
      round_id: data.round_id,
      current_step: data.current_step,
      risk_level: data.risk_level,
      reward_shown: data.final_payout,
      near_miss: false,
      result_state: data.state
    });
    if (creditsEarned > 0) recordLastWinCredits(creditsEarned);
    scheduleEndedDismiss();
  } catch (e) {
    console.error('[doorbox] cashout error', e);
    errorLine.textContent = 'Retry';
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function onPrimaryCtaClick() {
  const phase = getUiPhase();
  console.log('[doorbox] onPrimaryCtaClick', { resolvingDoor, phase });
  if (resolvingDoor) {
    console.warn('[doorbox] primary CTA blocked: resolvingDoor');
    return;
  }
  if (phase === 'PLAYING') {
    playUiTap();
    const n = Math.max(1, config.door_count || 3);
    await chooseDoor(Math.floor(Math.random() * n));
    return;
  }
  playUiTap();
  if (getUiPhase() === 'PRE_RUN') {
    await startRound();
  }
}

void bootstrap().catch((err) => {
  console.error('[doorbox] bootstrap:', err);
  config.door_count = clampDoorCount(config.door_count);
  bumpLootVisualEpoch();
  renderLootBoxes();
  render();
});

