import { InMemoryRoundStore } from './store.js';

export class GameService {
  constructor(config, rng, store = new InMemoryRoundStore()) {
    this.config = config;
    this.rng = rng;
    this.store = store;
  }

  startRound(sessionId) {
    const roundId = `r_${Date.now()}_${Math.floor(this.rng.next() * 100000)}`;
    const state = this.withFeedback({
      session_id: sessionId,
      round_id: roundId,
      state: 'PLAYING',
      step: 0,
      safe_steps: 0,
      can_cashout: false,
      current_multiplier: 1.0,
      final_payout: null,
      last_outcome: null,
      available_actions: ['choose_door'],
      near_miss: false
    });
    this.store.save(state);
    return state;
  }

  chooseDoor(sessionId, roundId, doorIndex) {
    const current = this.store.get(sessionId, roundId);
    if (!current) return { error_code: 'ROUND_NOT_FOUND', message: 'round_id not found for session' };
    if (current.state !== 'PLAYING') return { error_code: 'INVALID_STATE', message: 'choose_door not allowed in current state' };
    if (!Number.isInteger(doorIndex) || doorIndex < 0 || doorIndex >= this.config.door_count) {
      return { error_code: 'INVALID_INPUT', message: 'door_index must be within range', details: { door_index: doorIndex } };
    }

    const trapProbability = this.config.trap_probabilities_by_step[current.step];
    const outcome = this.rng.next() < trapProbability ? 'TRAP' : 'SAFE';

    if (outcome === 'TRAP') {
      const trapStep = current.step + 1;
      const trapped = this.withFeedback({
        ...current,
        state: 'TRAP',
        step: trapStep,
        can_cashout: false,
        final_payout: 0,
        last_outcome: 'TRAP',
        available_actions: ['start_round'],
        near_miss: trapStep >= Math.ceil(this.config.max_steps * 0.8)
      });
      this.store.save(trapped);
      return trapped;
    }

    const safeSteps = current.safe_steps + 1;
    const nextStep = current.step + 1;
    const canCashout = safeSteps >= this.config.min_safe_before_cashout;
    const updated = this.withFeedback({
      ...current,
      step: nextStep,
      safe_steps: safeSteps,
      current_multiplier: this.config.reward_multipliers_by_safe_step[safeSteps - 1],
      can_cashout: canCashout,
      last_outcome: 'SAFE',
      near_miss: false,
      available_actions: canCashout ? ['choose_door', 'cashout'] : ['choose_door']
    });

    if (safeSteps >= this.config.max_steps) {
      updated.state = 'CASHOUT';
      updated.can_cashout = false;
      updated.final_payout = updated.current_multiplier;
      updated.available_actions = ['start_round'];
      this.withFeedback(updated);
    }

    this.store.save(updated);
    return updated;
  }

  cashout(sessionId, roundId) {
    const current = this.store.get(sessionId, roundId);
    if (!current) return { error_code: 'ROUND_NOT_FOUND', message: 'round_id not found for session' };
    if (current.state !== 'PLAYING' || !current.can_cashout) {
      return { error_code: 'INVALID_STATE', message: 'cashout not allowed in current state' };
    }

    const settled = this.withFeedback({
      ...current,
      state: 'CASHOUT',
      can_cashout: false,
      final_payout: current.current_multiplier,
      available_actions: ['start_round'],
      near_miss: false
    });
    this.store.save(settled);
    return settled;
  }

  withFeedback(state) {
    const currentStep = state.step;
    const nextIndex = Math.min(state.safe_steps, this.config.max_steps - 1);
    state.current_step = currentStep;
    state.potential_reward = Number((state.current_multiplier ?? 1).toFixed(2));
    state.next_reward = this.config.reward_multipliers_by_safe_step[nextIndex] ?? null;

    const trapChance = this.config.trap_probabilities_by_step[Math.min(currentStep, this.config.max_steps - 1)] ?? 1;
    if (trapChance < 0.2) state.risk_level = 'low';
    else if (trapChance < 0.45) state.risk_level = 'medium';
    else state.risk_level = 'high';

    if (state.near_miss == null) state.near_miss = false;
    return state;
  }
}
