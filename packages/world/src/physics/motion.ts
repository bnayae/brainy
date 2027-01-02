/** What falls and what goes round, worked out as it really is. Nothing here is drawn. */

/** How far something has fallen after `t` of the whole time, as a part of the whole way. In the same time all things do. */
export const fallen = (t: number) => t * t;
/** How far it falls in the n-th of equal moments, when it falls 1 in the first one: 1, 3, 5, 7. */
export const step = (n: number) => 2 * n - 1;

/** The speed, in km a second, that keeps something going round the earth close to its ground, and the one that lets it leave. */
export const ROUND = 7.9;
export const AWAY = ROUND * Math.SQRT2;

export interface Orbit {
  /** Where it is, every `every` of time: to the side and up from the middle of the earth, whose radius is 1. */
  points: [x: number, y: number][];
  every: number;
  ends: "lands" | "round" | "away";
}
/**
 * Something thrown sideways from `high` over the ground. `speed` is in km a second: 1 on the ground of this small earth is
 * what ROUND is on the real one. `far`: from where on nobody looks any more.
 */
export function thrown(speed: number, high = 1.22, far = 4): Orbit {
  const every = 0.004;
  // The speed that goes round is a little less up there. What is chosen is meant as it is near the ground.
  let [vx, vy] = [(speed / ROUND) * Math.sqrt(1 / high), 0];
  let [x, y] = [0, high];
  const points: [number, number][] = [[x, y]];
  let turned = 0;
  for (let i = 0; i < 20000; i++) {
    const r = Math.hypot(x, y);
    const pull = 1 / r ** 3;
    vx -= x * pull * every;
    vy -= y * pull * every;
    const [a, b] = [x + vx * every, y + vy * every];
    turned += Math.atan2(a * y - b * x, a * x + b * y);
    [x, y] = [a, b];
    points.push([x, y]);
    const now = Math.hypot(x, y);
    if (now <= 1) return { points, every, ends: "lands" };
    if (now >= far) return { points, every, ends: "away" };
    if (turned >= 2 * Math.PI) return { points, every, ends: "round" };
  }
  return { points, every, ends: "round" };
}
