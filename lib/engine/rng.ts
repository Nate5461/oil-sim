/**
 * mulberry32: a small seeded generator with 32 bits of state, as published in
 * bryc's public-domain collection (github.com/bryc/code, jshash/PRNGs.md).
 * The same seed always gives the same sequence, which keeps the episode set
 * reproducible. Returns a function that yields floats in [0, 1).
 */
export function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Shuffles items in place (Fisher-Yates) with a seeded generator, and returns them. */
export function shuffle<T>(items: T[], random: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
