import { loadConfig } from '../src/backend/config.js';
import { createRNG } from '../src/backend/rng.js';
import { GameService } from '../src/backend/gameService.js';

const rounds = Number(process.argv[2] || 10000);
const strategy = String(process.argv[3] || 'first_allowed_cashout');
const config = loadConfig();
const rng = createRNG('seeded', 20260410);
const game = new GameService(config, rng);

const reachByStep = Object.fromEntries(Array.from({ length: config.max_steps }, (_, i) => [String(i + 1), 0]));
const trapByStep = Object.fromEntries(Array.from({ length: config.max_steps }, (_, i) => [String(i + 1), 0]));
const cashoutByStep = Object.fromEntries(Array.from({ length: config.max_steps }, (_, i) => [String(i + 1), 0]));

let totalPayout = 0;
let totalSteps = 0;
let trapCount = 0;
let cashoutCount = 0;

function shouldCashout(state) {
  if (!state.can_cashout) return false;

  if (strategy === 'first_allowed_cashout') {
    return state.safe_steps >= config.min_safe_before_cashout;
  }

  if (strategy === 'step3_if_allowed') {
    return state.safe_steps >= Math.max(3, config.min_safe_before_cashout);
  }

  if (strategy === 'greedy_max') {
    return false;
  }

  throw new Error(`Unknown strategy: ${strategy}`);
}

for (let i = 0; i < rounds; i += 1) {
  const session = `sim-${strategy}-${i}`;
  const start = game.startRound(session);
  let state = start;

  while (state.state === 'PLAYING') {
    state = game.chooseDoor(session, start.round_id, 0);

    if (state.step >= 1 && state.step <= config.max_steps) {
      reachByStep[String(state.step)] += 1;
    }

    if (state.state === 'TRAP') {
      trapByStep[String(state.step)] += 1;
      break;
    }

    if (state.state === 'CASHOUT') {
      cashoutByStep[String(state.step)] += 1;
      break;
    }

    if (shouldCashout(state)) {
      state = game.cashout(session, start.round_id);
      cashoutByStep[String(state.step)] += 1;
      break;
    }
  }

  totalSteps += state.step;
  totalPayout += state.final_payout || 0;
  if (state.state === 'TRAP') trapCount += 1;
  if (state.state === 'CASHOUT') cashoutCount += 1;
}

const ev = totalPayout / rounds;

const normalize = (bucket) =>
  Object.fromEntries(
    Object.entries(bucket).map(([k, v]) => [k, Number((v / rounds).toFixed(4))])
  );

console.log(JSON.stringify({
  rounds,
  strategy,
  avg_round_length: Number((totalSteps / rounds).toFixed(3)),
  ev: Number(ev.toFixed(4)),
  house_edge_estimate: Number((1 - ev).toFixed(4)),
  win_rate: Number((cashoutCount / rounds).toFixed(4)),
  trap_rate: Number((trapCount / rounds).toFixed(4)),
  step_reach_rate: normalize(reachByStep),
  trap_distribution_by_step: normalize(trapByStep),
  cashout_distribution_by_step: normalize(cashoutByStep)
}, null, 2));
