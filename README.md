# Doorbox MVP Implementation

Playable MVP of the Doorbox loop with config-driven risk/reward and deterministic simulation tooling.

## Run
```bash
npm install
npm run dev
```
Open: `http://localhost:3000`

## Test
```bash
npm test
```

## Economy simulation
Run 10k-round deterministic simulations:

```bash
node tests/simulateEconomy.js 10000 first_allowed_cashout
node tests/simulateEconomy.js 10000 step3_if_allowed
node tests/simulateEconomy.js 10000 greedy_max
```

## Config tuning (`config/game.config.json`)
Core gameplay tuning fields:

- `min_safe_before_cashout`: earliest safe-step count that allows cashout.
- `trap_probabilities_by_step`: per-step trap probability (controls round length/retention pressure).
- `reward_multipliers_by_safe_step`: payout curve by safe depth (controls temptation and EV).
- `max_steps`: hard cap for progression.

### Retention vs house-edge levers
- Increase retention / session length:
  - lower early `trap_probabilities_by_step` (especially step 1-3),
  - increase `min_safe_before_cashout` moderately,
  - smooth reward jumps to reduce instant exits.
- Increase house edge (more system profit):
  - raise trap probabilities,
  - reduce reward multipliers,
  - keep large late multipliers in check for greedy strategy.
- Decrease house edge (more player-friendly):
  - lower trap probabilities,
  - increase reward multipliers (watch greedy EV closely).

## Current balancing intent
- Early confidence: high step1 safety + boosted step1 reward.
- Midgame tension: rising trap risk by step.
- Lategame danger: high trap probability with higher reward lure.

## Notes
- Architecture is intentionally simple MVP: in-memory state, no auth/wallet/leaderboard/multiplayer/admin.
- See `/docs` for API/state/rules scope documents.
