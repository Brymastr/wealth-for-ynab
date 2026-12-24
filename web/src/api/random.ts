/**
 * A small seeded random number generator (mulberry32), so made-up data comes out the same every time for the
 * same seed. Returns numbers in [0, 1), like Math.random.
 */
export type Random = () => number;

export function seededRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole number from min to max, both included. */
export function randomInt(random: Random, min: number, max: number) {
  return Math.floor(random() * (max - min + 1)) + min;
}

/** A number from a bell curve around mean (Box-Muller). */
export function randomNormal(random: Random, mean = 0, deviation = 1) {
  const u = 1 - random();
  const v = random();
  return mean + deviation * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** A fresh seed for when the data should change, like the Randomize button. */
export function newSeed() {
  return Math.floor(Math.random() * 4294967296);
}
