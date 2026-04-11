# MVP_SCOPE

## Included in first playable version
1. Start round / choose door / cashout loop.
2. Authoritative state machine with explicit terminal states.
3. Config-driven trap probability and reward multipliers.
4. Basic frontend showing:
   - door choices,
   - current step,
   - current multiplier,
   - can-cashout status,
   - terminal outcome.
5. Basic theme support via `theme_id` and content labels.
6. Deterministic mode for tests/dev via seed config.

## Explicitly excluded
- Auth/accounts.
- Real-money wallet/payment.
- Leaderboards/social/multiplayer.
- Admin and live-ops tooling.
- Advanced telemetry pipeline.
- Complex cinematic animation systems.

## MVP acceptance criteria
- User can start a new round from idle/terminal states.
- User can choose a door and receive deterministic contract response.
- SAFE allows continue, and allows cashout once threshold met.
- TRAP ends round immediately with explicit terminal response.
- Cashout returns explicit terminal response with final payout.
- All tunables come from config, not hardcoded gameplay constants.
- Frontend and backend use shared terminology/state values.

## Assumptions
- **Assumption A8:** A single local environment is enough for MVP verification.
  - **Reason:** Faster iteration before deployment concerns.
  - **Easy to change later by:** adding environment overlays for staging/prod.
