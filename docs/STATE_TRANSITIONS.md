# STATE_TRANSITIONS

## States
- `IDLE`
- `PLAYING`
- `CASHOUT`
- `TRAP`

## Transition table

| From | Action | Guard | To | Side effects |
|---|---|---|---|---|
| IDLE | start_round | no active round | PLAYING | create round_id, set step=0, safe_steps=0 |
| PLAYING | choose_door | step < max_steps and round active | PLAYING or TRAP | resolve SAFE/TRAP, update progression |
| PLAYING | cashout | can_cashout=true | CASHOUT | finalize payout and round |
| PLAYING | auto_finalize | safe_steps == max_steps | CASHOUT | finalize max-step payout |
| CASHOUT | start_round | previous round finalized | PLAYING | start new round context |
| TRAP | start_round | previous round finalized | PLAYING | start new round context |

## Allowed actions per state
- `IDLE`: `start_round`
- `PLAYING`: `choose_door`, `cashout`
- `CASHOUT`: `start_round`
- `TRAP`: `start_round`

## Guards
- `choose_door` requires valid door index `0..door_count-1`.
- `choose_door` requires state `PLAYING`.
- `cashout` requires state `PLAYING` and `safe_steps >= min_safe_before_cashout`.
- All actions require known `round_id` except initial `start_round`.

## Side effects
- Every valid action appends an immutable event to round history.
- Terminal states (`CASHOUT`, `TRAP`) freeze round fields except read-only metadata.

## Invalid action behavior
- Return HTTP 409 for invalid state transition.
- Return HTTP 400 for malformed input (e.g., invalid door index).
- Response includes machine-readable `error_code` and `message`.

## Assumptions
- **Assumption A6:** `IDLE` is represented as “no active playing round” at session level.
  - **Reason:** Minimizes storage complexity.
  - **Easy to change later by:** persisting explicit session-state document.
