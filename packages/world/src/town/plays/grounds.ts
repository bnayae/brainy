import type { Walk } from "../walk";

/** Where each thing stands that one learns from in the street of the fractions, and which way it looks. */
export const GROUNDS = {
  barrels: [6.9, -8.2, 0],
  boards: [11.6, -23.5, -Math.PI / 2],
  boats: [0, -13.1, Math.PI],
  butterfly: [-17.2, 12.2, 0],
  lanterns: [-10.2, 18.3, Math.PI / 2],
  mosaic: [-12.6, -21.6, Math.PI / 2],
  pies: [-10.2, 4.6, 0],
  towers: [16.4, -8.9, 0],
  wall: [-22.9, -21, Math.PI / 2],
} as const;
export type Ground = readonly [x: number, z: number, turn: number];
/** A point of the street, as one of these places sees it: to its right, and towards whoever looks at it. */
export function fromGround([a, b, turn]: Ground, x: number, z: number): [right: number, near: number] {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const [dx, dz] = [x - a, z - b];
  return [dx * c - dz * s, dx * s + dz * c];
}
/** The signs in the street of the countries that made room: where each stood, and where it stands on the same line. */
export const LINES = {
  tropic: { from: [-4.38, 10.17], to: { x: 6.6, y: 0, z: 10.06, turn: -0.2 } },
  polar: { from: [4.58, -9.95], to: { x: -6.6, y: 0, z: -10.06, turn: 0.35 } },
} as const;
/**
 * Something of the street went from one place to another, and what stops one there, or the camera, goes with it. Otherwise
 * one would be stopped by nothing where it stood, and walk through it where it stands.
 */
export function carry({ boxes, solids }: Walk, { from: [x, z], to }: (typeof LINES)[keyof typeof LINES]) {
  for (const box of [...boxes, ...solids])
    if (Math.hypot(box[0] - x, box[1] - z) < 0.4) [box[0], box[1], box[2]] = [to.x, to.z, to.turn];
}
