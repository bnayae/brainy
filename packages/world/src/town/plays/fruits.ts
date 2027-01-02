import * as T from "three";
import { toned } from "./inked";

// The simple shapes that machines and fruit are put together from, each with one plain colour. What is painted on fruit: solid.ts.

type At = readonly [x: number, y: number, z: number];
const put = (g: T.BufferGeometry, color: string, [x, y, z]: At, [a, b, c]: At = [0, 0, 0]) =>
  toned(g.rotateX(a).rotateY(b).rotateZ(c).translate(x, y, z), color);
export const block = (size: At, color: string, at: At, turn?: At) =>
  put(new T.BoxGeometry(...size), color, at, turn);
export const rod = (
  top: number,
  foot: number,
  high: number,
  color: string,
  at: At,
  turn?: At,
  open = false,
) => put(new T.CylinderGeometry(top, foot, high, 26, 1, open), color, at, turn);
export const ring = (wide: number, thick: number, color: string, at: At, turn?: At) =>
  put(new T.TorusGeometry(wide, thick, 7, 32), color, at, turn);
export const ball = (r: number, color: string, at: At, [n, m] = [20, 14] as readonly [number, number]) =>
  put(new T.SphereGeometry(r, n, m), color, at);
export const hose = (points: readonly At[], r: number, color: string, n = 20) =>
  toned(new T.TubeGeometry(new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))), n, r, 8), color);
const APPLE = [
  [0.02, -0.4],
  [0.13, -0.46],
  [0.3, -0.42],
  [0.43, -0.24],
  [0.5, 0.06],
  [0.47, 0.28],
  [0.34, 0.43],
  [0.18, 0.45],
  [0.06, 0.38],
  [0, 0.33],
] as const;
export const lathe = (points: readonly (readonly [number, number])[], n: number) =>
  new T.LatheGeometry(
    points.map(([r, y]) => new T.Vector2(r, y)),
    n,
  );
/** Half an apple, cut across its middle: with its cut side up, and the rest of it under that. */
export const appleHalf = () =>
  toned(
    lathe(
      APPLE.slice(0, 5).map(([r, y]) => [r, y - 0.06]),
      30,
    ),
    "#ffffff",
  );
/** The side of a strawberry, from its tip up. */
export const BERRY = [
  [0, -0.58],
  [0.09, -0.55],
  [0.22, -0.41],
  [0.37, -0.15],
  [0.48, 0.12],
  [0.47, 0.3],
  [0.34, 0.41],
  [0.14, 0.43],
  [0, 0.42],
] as const;
export const peel = (color: string) =>
  toned(new T.SphereGeometry(0.5, 28, 9, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), color);
export const face = () =>
  toned(new T.CircleGeometry(0.496, 34).rotateX(-Math.PI / 2).translate(0, 0.002, 0), "#ffffff");
