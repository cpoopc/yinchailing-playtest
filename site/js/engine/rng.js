/** Mulberry32 when seeded; delegates to Math.random() when unseeded so legacy fixtures remain compatible. */
export function createRng(seed = null) {
  const seeded = Number.isInteger(seed);
  let state = seeded ? (seed >>> 0) : 0;

  function next() {
    if (!seeded) return Math.random();
    state = (state + 0x6D2B79F5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 0x100000000;
  }

  function int(min, max) {
    return min + Math.floor(next() * (max - min + 1));
  }

  function pick(items) {
    return items.length ? items[int(0, items.length - 1)] : undefined;
  }

  function shuffle(items) {
    const shuffled = [...items];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = int(0, i);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  return { seed, next, int, pick, shuffle };
}
