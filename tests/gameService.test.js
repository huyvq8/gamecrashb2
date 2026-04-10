import test from 'node:test';
import assert from 'node:assert/strict';
import { GameService } from '../src/backend/gameService.js';

class StubRng {
  constructor(values) {
    this.values = values;
    this.idx = 0;
  }

  next() {
    const v = this.values[this.idx] ?? this.values[this.values.length - 1] ?? 0;
    this.idx += 1;
    return v;
  }
}

const config = {
  house_edge: 0.05,
  door_count: 3,
  max_steps: 5,
  min_safe_before_cashout: 3,
  trap_probabilities_by_step: [0.06, 0.14, 0.28, 0.48, 0.65],
  reward_multipliers_by_safe_step: [1.15, 1.4, 1.58, 2.9, 8.7],
  theme: { theme_id: 'classic', door_labels: ['A', 'B', 'C'] },
  rng: { mode: 'seeded', seed: 1 }
};

test('cashout becomes available only after min_safe_before_cashout', () => {
  const game = new GameService(config, new StubRng([0.9, 0.9, 0.9]));
  const start = game.startRound('s1');

  const step1 = game.chooseDoor('s1', start.round_id, 0);
  assert.equal(Boolean(step1.error_code), false);
  assert.equal(step1.can_cashout, false);
  assert.equal(step1.risk_level, 'low');

  const step2 = game.chooseDoor('s1', start.round_id, 0);
  assert.equal(Boolean(step2.error_code), false);
  assert.equal(step2.can_cashout, false);

  const step3 = game.chooseDoor('s1', start.round_id, 0);
  assert.equal(Boolean(step3.error_code), false);
  assert.equal(step3.can_cashout, true);
  assert.equal(step3.current_multiplier, 1.58);
  assert.equal(step2.current_multiplier, 1.4);

  const cashed = game.cashout('s1', start.round_id);
  assert.equal(Boolean(cashed.error_code), false);
  assert.equal(cashed.state, 'CASHOUT');
  assert.equal(cashed.final_payout, 1.58);
});

test('trap at high step is marked near_miss', () => {
  const game = new GameService(config, new StubRng([0.5, 0.9, 0.9, 0.9, 0.0]));
  const start = game.startRound('s1');
  game.chooseDoor('s1', start.round_id, 1);
  game.chooseDoor('s1', start.round_id, 1);
  game.chooseDoor('s1', start.round_id, 1);
  const trap = game.chooseDoor('s1', start.round_id, 1);
  assert.equal(trap.state, 'TRAP');
  assert.equal(trap.near_miss, true);
  assert.equal(trap.risk_level, 'high');
});

test('invalid door index returns INVALID_INPUT', () => {
  const game = new GameService(config, new StubRng([0.9]));
  const start = game.startRound('s1');
  const chosen = game.chooseDoor('s1', start.round_id, 9);
  assert.equal(chosen.error_code, 'INVALID_INPUT');
});
