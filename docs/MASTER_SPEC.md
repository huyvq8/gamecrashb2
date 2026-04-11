# MASTER_SPEC

## Core fantasy
A fast, repeatable door-choice loop that creates tension between pressing luck and securing gains.

## Player loop
1. Start a round.
2. Choose one door per step.
3. Resolve result as either SAFE or TRAP.
4. If SAFE, player can either:
   - continue to next step, or
   - cash out current reward.
5. If TRAP, round ends immediately with trap outcome.

## Session loop
A session is a sequence of independent rounds:
- Round starts from `IDLE` via `start_round`.
- Round ends at `CASHOUT` or `TRAP`, then returns to `IDLE` for next round.

## Round flow
1. `start_round` creates a new round context with config snapshot.
2. Player uses `choose_door` while in `PLAYING`.
3. Engine resolves door using config-driven risk model and RNG provider.
4. SAFE advances step and updates reward index.
5. TRAP finalizes round as loss.
6. Player may call `cashout` only after at least one SAFE outcome.

## Win / lose / cashout conditions
- Win condition (MVP): player cashes out before trap.
- Lose condition (MVP): trap occurs before cashout.
- Cashout condition: allowed only in `PLAYING` and only if `safe_steps >= min_safe_before_cashout`.

## System components
- Frontend client: renders state, options, reward progression, and actions.
- Backend game service: owns authoritative state transitions and contract responses.
- RNG engine: supplies deterministic or random outcomes as configured.
- Config module: defines tunable gameplay values (risk/reward/theme hooks).

## In MVP
- Single-player round flow.
- `start_round`, `choose_door`, `cashout` API surface.
- Explicit states: `IDLE`, `PLAYING`, `CASHOUT`, `TRAP`.
- Config-driven door count, max steps, trap probability, reward multipliers.
- Basic theme/content variation hooks (theme id + labels).

## Out of scope (MVP)
- Monetization, authentication, wallet/payment flows.
- Leaderboards, multiplayer, tournaments.
- Admin consoles/live-ops dashboards.
- Complex animation pipelines beyond basic feedback.

## Assumptions
- **Assumption A1:** One active round per session.
  - **Reason:** Smallest coherent MVP and easiest state management.
  - **Easy to change later by:** introducing multi-round history + concurrency-safe round IDs.
- **Assumption A2:** Only chosen door result is revealed.
  - **Reason:** Minimal UX and simpler contract payload.
  - **Easy to change later by:** returning full door layout resolution after each pick.
- **Assumption A3:** Trap ends round immediately with zero payout.
  - **Reason:** Conservatively aligns with high-tension risk loop.
  - **Easy to change later by:** adding partial-loss rules in config.
