class SeededRNG {
  constructor(seed) {
    this.state = seed >>> 0;
  }

  next() {
    this.state = (1664525 * this.state + 1013904223) >>> 0;
    return this.state / 4294967296;
  }
}

class RandomRNG {
  next() {
    return Math.random();
  }
}

export function createRNG(mode, seed) {
  return mode === 'seeded' ? new SeededRNG(seed) : new RandomRNG();
}
