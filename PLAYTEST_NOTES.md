# PLAYTEST_NOTES

## What to observe during sessions
- Do players understand risk vs reward before each door pick?
- Do players notice and react to the SAFE/TRAP visual feedback intensity?
- Do players cash out intentionally or just click randomly?
- How often do players immediately replay after TRAP or CASHOUT?

## Questions to ask players
1. At what step did you feel most tension before choosing a door?
2. Did cashout value feel clear and tempting enough?
3. Did TRAP feel fair, too punishing, or not impactful enough?
4. Did “SO CLOSE” near-miss moments increase your urge to replay?
5. Was any part of the UI confusing before making a decision?

## Metrics to review after 10-20 sessions
- Round completion outcomes:
  - TRAP rate vs CASHOUT rate
- Replay behavior:
  - count of `replay_started` events after terminal states
- Decision depth:
  - distribution of `door_chosen` and `safe_resolved` by `current_step`
- Emotional moments:
  - frequency of `near_miss=true` in `trap_resolved`
- Reward clarity:
  - compare `cashout_clicked` `reward_shown` vs final `round_finished` cashout value

## Event log source for MVP
- Browser console: `[doorbox-event] ...`
- In-memory sink: `window.__doorboxEventSink`
