import * as T from "three";

// An arm of two paintings that lie along one line, which is round where the elbow is. So none of them ends in the air,
// however far it is bent.

/** How much of each half of the arm the round part takes. */
const ROUND = 0.42;
const INTO = 10;
/** Its middle, from its shoulder to its wrist, and how far along it each point is. */
export class Line {
  readonly #points: T.Vector3[];
  readonly #far: number[] = [0];
  /** Where on it the elbow is. */
  readonly elbow: number;
  constructor(shoulder: T.Vector3, elbow: T.Vector3, wrist: T.Vector3) {
    const a = elbow.clone().lerp(shoulder, ROUND);
    const b = elbow.clone().lerp(wrist, ROUND);
    const round = new T.QuadraticBezierCurve3(a, elbow.clone(), b).getPoints(INTO);
    this.#points = [shoulder.clone(), ...round, wrist.clone()];
    for (let i = 1; i < this.#points.length; i++)
      this.#far.push(
        (this.#far[i - 1] as number) +
          (this.#points[i] as T.Vector3).distanceTo(this.#points[i - 1] as T.Vector3),
      );
    this.elbow = this.#far[1 + INTO / 2] as number;
  }
  get long() {
    return this.#far.at(-1) as number;
  }
  /** So far along it, and straight on before it begins and after it ends. */
  at(s: number): T.Vector3 {
    const last = this.#points.length - 1;
    let i = 1;
    while (i < last && (this.#far[i] as number) < s) i++;
    const [from, to] = [this.#far[i - 1] as number, this.#far[i] as number];
    const k = (s - from) / Math.max(1e-6, to - from);
    return (this.#points[i - 1] as T.Vector3).clone().lerp(this.#points[i] as T.Vector3, k);
  }
}
/** What of a painting lies on the line: its middle from edge to edge, and where its two joints are on that (0 and 1). */
export function laid(
  { a, b, size }: { a: readonly number[]; b: readonly number[]; size: readonly number[] },
  many: number,
) {
  const [w = 1, h = 1] = size;
  const from = [(a[0] ?? 0) * w, (a[1] ?? 0) * h] as const;
  const way = [(b[0] ?? 0) * w - from[0], (b[1] ?? 0) * h - from[1]] as const;
  const [first, last] = [-from[1] / way[1], (h - from[1]) / way[1]];
  return Array.from({ length: many + 1 }, (_, i) => {
    const k = first + ((last - first) * i) / many;
    return { k, path: [from[0] + way[0] * k, from[1] + way[1] * k, w * 0.52] as const };
  });
}
