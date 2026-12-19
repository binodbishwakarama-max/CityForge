// Small deterministic PRNG helpers. State keeps one integer seed for replayability.
export function nextRand(state) {
  state.rngState = (state.rngState + 0x6d2b79f5) | 0;
  let t = state.rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function rand(state) {
  return nextRand(state);
}

export function randInt(state, lo, hi) {
  return lo + Math.floor(nextRand(state) * (hi - lo + 1));
}

export function randPick(state, arr) {
  return arr[Math.floor(nextRand(state) * arr.length) % arr.length];
}

export function seedFromString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 1;
}
