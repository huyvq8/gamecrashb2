# CONFIG_SCHEMA

## Proposed config structure (MVP)

```json
{
  "house_edge": 0.05,
  "door_count": 3,
  "max_steps": 8,
  "min_safe_before_cashout": 1,
  "trap_probabilities_by_step": [0.25, 0.28, 0.31, 0.34, 0.37, 0.40, 0.43, 0.46],
  "reward_multipliers_by_safe_step": [1.12, 1.27, 1.45, 1.65, 1.90, 2.20, 2.55, 2.95],
  "theme": {
    "theme_id": "classic",
    "door_labels": ["Door A", "Door B", "Door C"]
  },
  "rng": {
    "mode": "random",
    "seed": 12345
  }
}
```

## Field definitions
- `house_edge` (number, 0..1): target edge input for risk/reward calibration checks.
- `door_count` (int >=2): number of selectable options each step.
- `max_steps` (int >=1): maximum SAFE progression depth.
- `min_safe_before_cashout` (int >=1): earliest SAFE count allowing cashout.
- `trap_probabilities_by_step` (array length = `max_steps`): trap chance per attempted step.
- `reward_multipliers_by_safe_step` (array length = `max_steps`): payout multiplier after each SAFE step.
- `theme.theme_id` (string): content theme selector.
- `theme.door_labels` (string array length=`door_count`): display labels.
- `rng.mode` (`random|seeded`): deterministic control.
- `rng.seed` (int): used when seeded mode is enabled.

## Validation rules
1. `trap_probabilities_by_step.length === max_steps`
2. `reward_multipliers_by_safe_step.length === max_steps`
3. each trap probability is in `[0,1]`
4. reward multipliers should be strictly increasing for standard progression
5. `door_labels.length === door_count`

## Assumptions
- **Assumption A9:** Reward and trap tables are explicit arrays (not formulas) in MVP.
  - **Reason:** Most transparent and easily tunable configuration.
  - **Easy to change later by:** supporting generated curves from math parameters.
- **Assumption A10:** Default RNG mode is `random`, with optional seeded mode for QA.
  - **Reason:** Keeps production-like behavior while enabling deterministic tests.
  - **Easy to change later by:** making seeded mode automatic in non-prod environments.
