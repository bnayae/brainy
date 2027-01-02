import * as T from "three";
import { joined, toned } from "./inked";

/** Something round, from its points: how far out, and how high. */
export const around = (points: readonly (readonly [number, number])[], n = 32) =>
  new T.LatheGeometry(
    points.map(([r, y]) => new T.Vector2(r, y)),
    n,
  );
/** A small bowl of clay with chocolate in it, as large as it is. Its middle is where a hand holds it. */
export const bowl = () =>
  joined([
    toned(
      around([
        [0, -0.045],
        [0.05, -0.045],
        [0.082, -0.015],
        [0.1, 0.035],
        [0.106, 0.045],
        [0.096, 0.045],
        [0.085, 0.005],
      ]),
      "#d98b5f",
    ),
    toned(new T.TorusGeometry(0.1005, 0.0045, 6, 32).rotateX(Math.PI / 2).translate(0, 0.03, 0), "#fbeedb"),
    toned(new T.CircleGeometry(0.0985, 30).rotateX(-Math.PI / 2).translate(0, 0.04, 0), "#4a2413"),
    // Where it was stirred.
    toned(
      new T.TorusGeometry(0.045, 0.005, 5, 26, 4.6).rotateX(Math.PI / 2).translate(0.01, 0.041, 0.008),
      "#6b3820",
    ),
    // Some of it ran down over the edge.
    ...[0.5, 1.15, 1.5].map((a, i) =>
      toned(
        new T.SphereGeometry(1, 8, 6)
          .scale(0.011, 0.02 + 0.009 * (i % 2), 0.006)
          .translate(0, 0.022 - 0.006 * (i % 2), 0.1005)
          .rotateY(a - 1.05),
        "#4a2413",
      ),
    ),
  ]);
