# API_CONTRACT

Base path (MVP suggestion): `/api/v1/game`
Content-Type: `application/json`

## Identifiers
- `session_id`: stable per client session.
- `round_id`: unique per round.
- `request_id` (optional): client-provided idempotency/correlation key.

## Common response fields
- `session_id`
- `round_id`
- `state` (`IDLE|PLAYING|CASHOUT|TRAP`)
- `step`
- `safe_steps`
- `can_cashout`
- `current_multiplier`
- `final_payout` (nullable until terminal)
- `last_outcome` (`SAFE|TRAP|null`)
- `available_actions` (array)
- `current_step` (number)
- `next_reward` (number|null)
- `potential_reward` (number)
- `risk_level` (`low|medium|high`)
- `near_miss` (boolean)

---

## 1) start_round
### Request
`POST /start_round`

```json
{
  "session_id": "string",
  "request_id": "string-optional"
}
```

### Success response (200)
```json
{
  "session_id": "s_123",
  "round_id": "r_001",
  "state": "PLAYING",
  "step": 0,
  "safe_steps": 0,
  "can_cashout": false,
  "current_multiplier": 1.0,
  "final_payout": null,
  "last_outcome": null,
  "available_actions": ["choose_door"]
}
```

---

## 2) choose_door
### Request
`POST /choose_door`

```json
{
  "session_id": "string",
  "round_id": "string",
  "door_index": 0,
  "request_id": "string-optional"
}
```

### Success response (200) safe example
```json
{
  "session_id": "s_123",
  "round_id": "r_001",
  "state": "PLAYING",
  "step": 1,
  "safe_steps": 1,
  "can_cashout": false,
  "current_multiplier": 1.15,
  "final_payout": null,
  "last_outcome": "SAFE",
  "available_actions": ["choose_door"]
}
```

### Success response (200) trap example
```json
{
  "session_id": "s_123",
  "round_id": "r_001",
  "state": "TRAP",
  "step": 1,
  "safe_steps": 0,
  "can_cashout": false,
  "current_multiplier": 1.0,
  "final_payout": 0,
  "last_outcome": "TRAP",
  "available_actions": ["start_round"]
}
```

---

## 3) cashout
### Request
`POST /cashout`

```json
{
  "session_id": "string",
  "round_id": "string",
  "request_id": "string-optional"
}
```

### Success response (200)
```json
{
  "session_id": "s_123",
  "round_id": "r_001",
  "state": "CASHOUT",
  "step": 3,
  "safe_steps": 3,
  "can_cashout": false,
  "current_multiplier": 1.58,
  "final_payout": 1.58,
  "last_outcome": "SAFE",
  "available_actions": ["start_round"]
}
```

---

## Error responses

### 400 Bad Request
```json
{
  "error_code": "INVALID_INPUT",
  "message": "door_index must be within range",
  "details": {"door_index": 9}
}
```

### 404 Not Found
```json
{
  "error_code": "ROUND_NOT_FOUND",
  "message": "round_id not found for session"
}
```

### 409 Conflict
```json
{
  "error_code": "INVALID_STATE",
  "message": "cashout not allowed in current state"
}
```

## Deterministic frontend-reliable fields
Frontend can always rely on these fields existing in success responses:
- `state`, `step`, `safe_steps`, `can_cashout`, `current_multiplier`, `final_payout`, `last_outcome`, `available_actions`, `current_step`, `next_reward`, `potential_reward`, `risk_level`, `near_miss`.

## Assumptions
- **Assumption A7:** HTTP transport is used for MVP API.
  - **Reason:** Simplest interoperability and testing path.
  - **Easy to change later by:** adding WebSocket/event stream while preserving payload shapes.
