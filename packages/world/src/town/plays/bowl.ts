import * as T from "three";

/** Something round, from its points: how far out, and how high. */
export const around = (points: readonly (readonly [number, number])[], n = 32) =>
  new T.LatheGeometry(
    points.map(([r, y]) => new T.Vector2(r, y)),
    n,
  );
