# GAME_RULES

## Conservative MVP rules

### 1) Doors/options per step
- `door_count` doors are shown each step.
- Player chooses exactly one door index per step.

### 2) Round start
- Round starts with:
  - `state = PLAYING`
  - `step = 0`
  - `safe_steps = 0`
  - `current_multiplier = 1.0`
  - `can_cashout = false`

### 3) Choose resolution
- On `choose_door`:
  1. Validate state/action.
  2. Determine trap outcome using step-specific trap probability.
  3. If SAFE:
     - increment `safe_steps`
     - increment `step`
     - set `current_multiplier` from reward table for `safe_steps`
     - set `can_cashout` if threshold met
  4. If TRAP:
     - state becomes `TRAP`
     - payout becomes 0

### 4) SAFE meaning
- SAFE means the chosen door does not trigger trap.
- SAFE keeps round alive and increases potential payout.

### 5) TRAP meaning
- TRAP means chosen door triggers loss event for the round.

### 6) Trap behavior
- Trap ends round immediately.
- No further `choose_door` or `cashout` allowed.

### 7) Cashout rule
- Cashout allowed only after at least `min_safe_before_cashout` SAFE results.
- Cashout sets state to `CASHOUT` and final payout to current multiplier result.

### 8) Reward progression
- Progression is multiplier-based:
  - base stake * multiplier_for_safe_steps
- Multipliers are config-driven indexed by safe step count.

### 9) Max steps
- Round hard-cap is `max_steps` SAFE opportunities.
- If player reaches `max_steps` SAFE outcomes, round auto-cashouts at max multiplier.

### 10) Visibility rule
- MVP reveals only chosen-door outcome (`SAFE` or `TRAP`), not all doors.

## Config ties
- `door_count`: number of options shown each step.
- `max_steps`: round length cap.
- `min_safe_before_cashout`: earliest cashout point.
- `trap_probabilities_by_step`: risk table.
- `reward_multipliers_by_safe_step`: reward curve.
- `house_edge`: calibration input for math validation.
- `theme`: UI/content variation hooks.

## Assumptions
- **Assumption A4:** Base stake is fixed at 1.0 internal unit in MVP.
  - **Reason:** No wallet/monetization in scope.
  - **Easy to change later by:** adding stake input + payout currency formatting.
- **Assumption A5:** Door index does not alter probability in MVP (uniform per step).
  - **Reason:** Simplest fair core loop under config-driven trap chance.
  - **Easy to change later by:** adding per-door weights in config.
