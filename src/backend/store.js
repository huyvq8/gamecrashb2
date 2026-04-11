export class InMemoryRoundStore {
  constructor() {
    this.rounds = new Map();
  }

  key(sessionId, roundId) {
    return `${sessionId}:${roundId}`;
  }

  save(state) {
    this.rounds.set(this.key(state.session_id, state.round_id), state);
  }

  get(sessionId, roundId) {
    return this.rounds.get(this.key(sessionId, roundId));
  }
}
