const sessionId = 'local-session';
let currentRound = null;
let config = { door_count: 3, theme: { door_labels: ['Door A', 'Door B', 'Door C'] } };

const gameRoot = document.getElementById('gameRoot');
const stateLine = document.getElementById('stateLine');
const stepLine = document.getElementById('stepLine');
const progressLine = document.getElementById('progressLine');
const bankLine = document.getElementById('bankLine');
const rewardPreview = document.getElementById('rewardPreview');
const trapPreview = document.getElementById('trapPreview');
const nearMissLine = document.getElementById('nearMissLine');
const floatingGain = document.getElementById('floatingGain');
const riskLine = document.getElementById('riskLine');
const resultLine = document.getElementById('resultLine');
const errorLine = document.getElementById('errorLine');
const doorsWrap = document.getElementById('doors');
const startBtn = document.getElementById('startBtn');
const cashoutBtn = document.getElementById('cashoutBtn');

const eventSink = [];
window.__doorboxEventSink = eventSink;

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
  console.info('[doorbox-event]', event);
}

async function bootstrap() {
  const res = await fetch('/api/v1/game/config');
  config = await res.json();
  renderDoors();
  render();
}

function renderDoors() {
  doorsWrap.innerHTML = '';
  for (let i = 0; i < config.door_count; i += 1) {
    const btn = document.createElement('button');
    btn.className = 'door';
    btn.textContent = config.theme?.door_labels?.[i] || `Door ${i + 1}`;
    btn.onclick = () => chooseDoor(i);
    doorsWrap.appendChild(btn);
  }
}

function render() {
  const state = currentRound?.state || 'IDLE';
  const currentReward = currentRound?.potential_reward ?? 1;
  const nextReward = currentRound?.next_reward ?? null;
  const gainIfSafe = nextReward ? Math.max(0, nextReward - currentReward) : 0;

  stateLine.textContent = `State: ${state}`;
  stepLine.textContent = `Current Step: ${currentRound?.current_step ?? 0}`;
  progressLine.textContent = `Safe: ${currentRound?.safe_steps ?? 0} | Current Reward: ${(currentRound?.current_multiplier ?? 1).toFixed(2)}x | Next Reward: ${formatReward(nextReward)}`;

  const savedReward = currentRound?.state === 'CASHOUT' ? `${(currentRound?.final_payout ?? 0).toFixed(2)}x` : '-';
  bankLine.textContent = `Saved Reward: ${savedReward} | Potential Reward: ${formatReward(currentReward)}`;

  rewardPreview.textContent = `If SAFE: +${gainIfSafe.toFixed(2)}x (next total ${formatReward(nextReward)})`;
  trapPreview.textContent = `If TRAP: lose ${formatReward(currentReward)} potential`;

  const risk = currentRound?.risk_level ?? 'low';
  riskLine.textContent = `Risk: ${risk}`;
  riskLine.className = `risk-${risk}`;

  const outcome = currentRound?.last_outcome || '-';
  resultLine.textContent = `Result: ${outcome}`;
  resultLine.className = outcome === 'SAFE' ? 'safe' : outcome === 'TRAP' ? 'trap' : state === 'CASHOUT' ? 'cashout' : '';

  if (currentRound?.near_miss && currentRound?.state === 'TRAP') {
    nearMissLine.textContent = `SO CLOSE! You missed ${formatReward(nextReward)}.`;
  } else {
    nearMissLine.textContent = '';
  }

  const playing = state === 'PLAYING';
  for (const door of doorsWrap.children) door.disabled = !playing;

  cashoutBtn.disabled = !currentRound?.can_cashout;
  cashoutBtn.classList.toggle('ready', Boolean(currentRound?.can_cashout));
  cashoutBtn.textContent = currentRound?.can_cashout
    ? `Cashout ${formatReward(currentRound?.potential_reward ?? currentRound?.current_multiplier ?? 1)}`
    : 'Cashout';
}

function formatReward(value) {
  if (value == null) return '-';
  return `${Number(value).toFixed(2)}x`;
}

function pulse(className) {
  gameRoot.classList.remove('flash-safe', 'flash-trap', 'flash-cashout', 'shake', 'scale-pop');
  gameRoot.classList.add(className);
  setTimeout(() => gameRoot.classList.remove(className), 560);
}

function showGain(text) {
  floatingGain.textContent = text;
  floatingGain.classList.remove('show');
  void floatingGain.offsetWidth;
  floatingGain.classList.add('show');
}

async function startRound() {
  errorLine.textContent = '';
  const previousState = currentRound?.state;

  const res = await fetch('/api/v1/game/start_round', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: sessionId })
  });
  currentRound = await res.json();
  render();

  logEvent(previousState === 'TRAP' || previousState === 'CASHOUT' ? 'replay_started' : 'round_started', {
    round_id: currentRound.round_id,
    current_step: currentRound.current_step,
    risk_level: currentRound.risk_level,
    reward_shown: currentRound.potential_reward,
    result_state: currentRound.state
  });
}

async function chooseDoor(doorIndex) {
  errorLine.textContent = '';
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

  const res = await fetch('/api/v1/game/choose_door', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: sessionId, round_id: currentRound?.round_id, door_index: doorIndex })
  });
  const data = await res.json();
  if (!res.ok) {
    errorLine.textContent = `${data.error_code}: ${data.message}`;
    return;
  }

  if (data.last_outcome === 'TRAP') {
    gameRoot.classList.add('shake');
    pulse('flash-trap');
    await wait(260);
    gameRoot.classList.remove('shake');
  }

  currentRound = data;
  render();

  if (data.last_outcome === 'SAFE') {
    const gained = (data.potential_reward ?? 1) - (previewBeforeChoice.reward ?? 1);
    pulse('flash-safe');
    pulse('scale-pop');
    showGain(`+${gained.toFixed(2)}x gained`);
    logEvent('safe_resolved', {
      round_id: data.round_id,
      current_step: data.current_step,
      risk_level: data.risk_level,
      reward_shown: data.potential_reward,
      near_miss: false,
      result_state: data.state
    });
  }

  if (data.last_outcome === 'TRAP') {
    if (data.near_miss) {
      nearMissLine.textContent = `SO CLOSE! You missed ${formatReward(previewBeforeChoice.next)}.`;
    }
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
  }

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
}

async function cashout() {
  errorLine.textContent = '';
  logEvent('cashout_clicked', {
    round_id: currentRound?.round_id,
    current_step: currentRound?.current_step,
    risk_level: currentRound?.risk_level,
    reward_shown: currentRound?.potential_reward,
    near_miss: false,
    result_state: currentRound?.state
  });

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
  currentRound = data;
  render();
  pulse('flash-cashout');
  logEvent('round_finished', {
    round_id: data.round_id,
    current_step: data.current_step,
    risk_level: data.risk_level,
    reward_shown: data.final_payout,
    near_miss: false,
    result_state: data.state
  });
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

startBtn.onclick = startRound;
cashoutBtn.onclick = cashout;
bootstrap();
