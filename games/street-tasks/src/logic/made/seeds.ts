/** Chances that are the same every time, for a test. */
export function chance(seed: number): () => number {
  let n = seed * 7919 + 1;
  return () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
}
